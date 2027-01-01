/**
 * 桌宠「小虹」组件：挂在 `shell.overlay`（根作用域的浮动层）上。
 *
 * 它同时吃两路信号：
 * - 宿主回合边界流（经 Typert 远端）→ 决定「这轮到底怎么了」；
 * - 客户端会话状态（`useSessionStatus` 标准席位）→ 决定「现在谁在跑」。
 *
 * 互动是这一版的主菜：
 * - **眼睛跟着指针走**（纯 CSS 变量驱动，不触发重渲染）；指针静止久了，
 *   瞳孔还会自己随机扫视——「闲逛的目光」是活着感的大头；
 * - **戳一下**会挤压回弹、冒出台词（五句轮换）、炸开小心心；
 * - **连戳（双击）**转一个圈，转完晕一小会儿（×_×）；
 * - **按住不动**是摸摸：果冻鼓起、腮红拉满；
 * - **拖着走**时它顺着惯性歪，像被吊在指尖；
 * - **右键**弹出小菜单：关注范围 / 大小 / 让它躲起来；
 * - 它也感知环境：窗口被拖大拖小会踉跄一下，睡醒会伸懒腰，
 *   有人滚聊天记录时目光跟着内容走一点。
 * 动画强度三档（全量 / 轻柔 / 关）经 `data-motion` 下发，设置面板可调。
 *
 * 桌宠本体与菜单共用 PetBody / PetPortrait 的角色原画。
 *
 * @module @kenz1117/dsh-ui-rainbowspeak/client/pet
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import styles from './pet.module.css'
import ui from './pet-ui.module.css'
import { PetBody, PetPortrait } from './pet-art.tsx'
import { derivePetState, noticeFromReason, readCurrentSessionId, scopeActivity, SESSION_EVENT, type PetNotice, type PetState } from './pet-state.ts'
import { ENTRANCE_MS, HUM_AFTER_MS, HUM_LINES, humDelay, isRapidPoke, LONG_PRESS_MS, lookVector, PAT_LINES, pickEntrance, pickKey, POKE_LINES, SPIN_LINES, STARTLE_LINES, STATE_LINES, swingAngle, wanderDelay, wanderGaze, type PetEntrance } from './pet-motion.ts'
import { subscribeFrames, subscribeHealth } from './pet-store.ts'
import { getPetLocaleRevision, subscribePetLocale, translatePet } from './pet-locale.ts'
import { PREFS_EVENT, loadPrefs, savePrefs, PET_BASE_SIZE, type PetBall, type RainbowPrefs } from './preferences.ts'
import type { RainbowKey } from './locales.ts'
import type { PetScope } from './pet-state.ts'

/** 瞳孔最大偏移 = 球宽的 5%：随宠物尺寸缩放——固定 px 在小球上会把
 *  瞳珠推出白眼珠（实测 0.7× 档时直接顶到镜片上，像眼睛错位）。 */
const LOOK_MAX_FRACTION = 0.05

/** 各角色的视线增益：眼白越小的角色增益越小——蓝球眼白只占镜片一角，
 *  位移一大就滑出白眼珠，看起来像斗鸡眼错位。 */
const LOOK_GAIN: Record<PetBall, number> = { blue: 0.3, green: 0.5, pink: 1, red: 1, yellow: 1 }

/** 指针静止多久后，瞳孔开始自己闲逛扫视（ms）。 */
const LOOK_IDLE_MS = 3000

/** 一次扫视后的回中时间（ms）：瞟一眼，慢慢把目光溜回来——慢回才是丝滑。 */
const WANDER_RECOVER_MS = 1500

/** 踉跄反应的防抖（ms）：拖动窗口把手会连发 resize，只认停下来的那一下。 */
const STUMBLE_DEBOUNCE_MS = 220

/** 踉跄动画时长（ms），与 CSS pet-stumble 周期一致。 */
const STUMBLE_MS = 720

/** 转圈动画时长（ms），与 CSS pet-spin 周期一致。 */
const SPIN_MS = 800

/** 转圈后晕圈（×_×）的停留时长（ms）。 */
const DIZZY_MS = 1250

/** 摸摸的果冻鼓起动画时长（ms），与 CSS pet-pat 周期一致。 */
const PAT_MS = 900

/** 睡醒伸懒腰时长（ms），与 CSS pet-stretch 周期一致。 */
const STRETCH_MS = 950

/** 滚动目光：两次滚动反应的最小间隔（ms），滚动是高频事件，不能跟着抽动。 */
const SCROLL_GAZE_INTERVAL_MS = 600

/** 滚动目光：多大的滚动位移才值得看一眼（px）。 */
const SCROLL_GAZE_MIN_DELTA = 24

/** 滚动目光：指针最近多久动过才算「闲着」（ms）——指针在动就只跟指针。 */
const SCROLL_GAZE_POINTER_IDLE_MS = 2500

/** 一次性台词的展示时长（ms）。 */
const FLASH_MS = 2200

/** 惊醒（打盹中被戳）动画时长（ms），与 CSS pet-startle 周期一致。 */
const STARTLE_MS = 620

/** 拖拽松手后的落地小弹跳时长（ms），与 CSS pet-land 周期一致。 */
const LAND_MS = 460

/** 哼小曲时长（ms），与 CSS pet-hum 周期一致。 */
const HUM_MS = 1800

/** 挤压回弹的时长（ms，含果冻余振的衰减尾）。 */
const SQUASH_MS = 560

/** 戳击台词的停留时长（ms）。 */
const POKE_MS = 2600

/** 菜单里的三档尺寸倍率。 */
const SIZE_OPTIONS: readonly { readonly value: number; readonly key: RainbowKey }[] = [
  { value: 0.7, key: 'petMenuSizeSmall' },
  { value: 1, key: 'petMenuSizeMedium' },
  { value: 1.4, key: 'petMenuSizeLarge' },
]

const PET_BALLS: readonly { readonly value: PetBall; readonly key: RainbowKey }[] = [
  { value: 'red', key: 'petBallRed' },
  { value: 'yellow', key: 'petBallYellow' },
  { value: 'pink', key: 'petBallPink' },
  { value: 'blue', key: 'petBallBlue' },
  { value: 'green', key: 'petBallGreen' },
]

/** 正在飞的小粒子（心心 / 音符）。 */
interface Heart {
  /** 唯一标识（用于移除）。 */
  readonly id: number
  /** 相对宠物的横向偏移（px）。 */
  readonly dx: number
  /** 相对宠物的纵向偏移（px）。 */
  readonly dy: number
  /** 延迟（ms），让心心错落着冒出来。 */
  readonly delay: number
  /** 显示字符（♥ 或 ♪）。 */
  readonly char: string
}

/** 拖拽进行中的内部状态。 */
interface DragState {
  /** 指针身份。 */
  pointerId: number
  /** 指针相对宠物左上角的偏移。 */
  offsetX: number
  offsetY: number
  /** 按下时的指针坐标。 */
  startX: number
  startY: number
  /** 上一帧的指针坐标（算速度用）。 */
  lastX: number
  lastY: number
  /** 上一帧的时间戳。 */
  lastAt: number
  /** 是否已越过拖拽阈值。 */
  moved: boolean
  /** 当前落位。 */
  x: number
  y: number
}

const EDGE_MARGIN = 8

/** 坐标是元素的左上角，贴右边和底边时也要留出整个元素的空间。 */
function clampCoord(value: number, viewport: number, extent: number): number {
  const max = Math.max(0, viewport - extent)
  const margin = Math.min(EDGE_MARGIN, max / 2)
  return Math.min(Math.max(value, margin), max - margin)
}

function placePopup(popup: HTMLElement, x: number, y: number, size: number): void {
  const w = popup.offsetWidth
  const h = popup.offsetHeight
  const center = x + size / 2
  const gap = 10
  const above = y - gap - h
  const below = y + gap + size
  const flip = above < EDGE_MARGIN && (window.innerHeight - below > y - gap)
  let left = clampCoord(center - w / 2, window.innerWidth, w)
  let top = clampCoord(flip ? below : above, window.innerHeight, h)

  // 窗口较矮时，菜单优先贴在角色侧边，避免挡住脸。
  const isMenu = popup.getAttribute('role') === 'menu'
  if (isMenu && above < EDGE_MARGIN && below + h + EDGE_MARGIN > window.innerHeight) {
    const side = x > window.innerWidth / 2 ? x - gap - w : x + gap + size
    if (side >= EDGE_MARGIN && side + w + EDGE_MARGIN <= window.innerWidth) {
      left = side
      top = clampCoord(y + (size - h) / 2, window.innerHeight, h)
    }
  }
  popup.style.left = `${isMenu ? left : left - x}px`
  popup.style.top = `${isMenu ? top : top - y}px`
  popup.style.setProperty('--rs-tip', `${center - left}px`)
  popup.dataset.below = String(flip)
}

const ICONS = {
  pet: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM8 10V11M16 10V11M9 15Q12 18 15 15',
  scope: 'M3 10V5a2 2 0 0 1 2-2h5m4 0h5a2 2 0 0 1 2 2v5m0 4v5a2 2 0 0 1-2 2h-5m-4 0H5a2 2 0 0 1-2-2v-5m13-2a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  size: 'M14 4h6v6m0-6-7 7m-3 9H4v-6m0 6 6-6',
  hide: 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11ZM18 3v6m-3-3h6',
  check: 'm5 12 5 5 9-10',
  waiting: 'M12 3c-4 0-6 3-6 7 0 5-3 5-3 7h18c0-2-3-2-3-7 0-4-2-7-6-7Zm-2 17a2.4 2.4 0 0 0 4 0',
  error: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-4v5m0 3v.1',
}

function Icon({ name }: { name: keyof typeof ICONS }): React.ReactElement {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'check' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  )
}

/**
 * 桌宠组件。
 * @param props - `shell.overlay` 槽位的运行时 props（含根作用域标准席位）。
 * @returns 桌宠节点；桌宠关闭时返回 `null`。
 */
export function PetRoot(props: PropsRuntime<'shell.overlay'>): React.ReactElement | null {
  const { useSessionStatus } = props
  const rootRef = useRef<HTMLDivElement>(null)
  const motionRef = useRef<HTMLSpanElement>(null)
  const swingRef = useRef<HTMLSpanElement>(null)
  const squashRef = useRef<HTMLSpanElement>(null)
  const hitRef = useRef<HTMLButtonElement>(null)
  const bubbleRef = useRef<HTMLSpanElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const lastActivityRef = useRef<number>(Date.now())
  /** 心心/音符的存活计数与爆发的节流戳：连戳时收敛数量，别糊一脸。 */
  const aliveHeartsRef = useRef(0)
  const lastBurstAtRef = useRef(0)
  const heartIdRef = useRef(0)
  const impulseRef = useRef<{ animation: Animation | null }>({ animation: null })
  const timersRef = useRef(new Set<number>())
  const lastPokeAtRef = useRef<number | null>(null)
  const pressTimerRef = useRef(0)
  const bubbleTimerRef = useRef(0)
  const flashTimerRef = useRef(0)
  const patFiredRef = useRef(false)
  const spinSeqRef = useRef(0)
  const patSeqRef = useRef(0)
  const startleSeqRef = useRef(0)
  const humSeqRef = useRef(0)
  const humNextAtRef = useRef(0)
  const lastInteractionAtRef = useRef(Date.now())
  const prevStateRef = useRef<PetState>('resting')
  const pointerLastMoveRef = useRef(0)
  /** 跟随指针的六个元素（两眼各三件）：瞳孔与两处高光。 */
  const lookRefs = useRef<Array<HTMLElement | null>>([])
  /** 当前目光偏移（滚动目光只改 y，得知道 x 是多少）。 */
  const lookStateRef = useRef({ x: 0, y: 0 })

  const [prefs, setPrefs] = useState<RainbowPrefs>(loadPrefs)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  const [notice, setNotice] = useState<PetNotice | null>(null)
  const [petState, setPetState] = useState<PetState>('resting')
  const [dragging, setDragging] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [bubbleOn, setBubbleOn] = useState(false)
  const size = Math.round(PET_BASE_SIZE * prefs.petScale)
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  const x = clampCoord(prefs.petX ?? viewport.width - size - 24, viewport.width, size)
  const y = clampCoord(prefs.petY ?? viewport.height - size - 24, viewport.height, size)
  const [currentSessionId, setCurrentSessionId] = useState<string | undefined>(() => readCurrentSessionId())
  const [remoteHealthy, setRemoteHealthy] = useState(false)
  const [stateSeq, setStateSeq] = useState(0)
  const [pokeSeq, setPokeSeq] = useState(0)
  const [poking, setPoking] = useState(false)
  const [hearts, setHearts] = useState<readonly Heart[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [flash, setFlash] = useState<RainbowKey | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [dizzy, setDizzy] = useState(false)
  const [patting, setPatting] = useState(false)
  const [stumbling, setStumbling] = useState(false)
  const [stretching, setStretching] = useState(false)
  const [startling, setStartling] = useState(false)
  const [landing, setLanding] = useState(false)
  const [humming, setHumming] = useState(false)
  const [entrance, setEntrance] = useState<PetEntrance | null>(null)
  const enteredRef = useRef(false)

  /** 延迟任务：登记进 timersRef，组件卸载时统一清掉（反应动画不会拖着僵尸定时器）。 */
  const later = useCallback((fn: () => void, ms: number): void => {
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer)
      fn()
    }, ms)
    timersRef.current.add(timer)
  }, [])

  // 系统级「减弱动态效果」：CSS 侧能停 animation/transition，但停不了 JS 写的
  // transform（挤压回弹、拖拽摆动、瞳孔跟随）——这些要在 JS 侧一起停。
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = (): void => { setReducedMotion(query.matches) }
    sync()
    query.addEventListener('change', sync)
    return () => { query.removeEventListener('change', sync) }
  }, [])

  /** 动效是否整体关闭：用户档位「关」或系统减弱动效。 */
  const motionOff = !prefs.petEnabled || prefs.petMotion === 'off' || reducedMotion

  /** 跟随指针的六个元素的引用回调（稳定身份，避免每次渲染重新挂载）。 */
  const lookRefCallbacks = useMemo(
    () => Array.from({ length: 6 }, (_, index) => (el: HTMLElement | null) => {
      lookRefs.current[index] = el
    }),
    [],
  )

  /**
   * 把目光偏移写到六个跟随元素上。
   *
   * 直接写 transform，而不是写继承型 CSS 变量：变量挂在根上会让整棵桌宠
   * 子树每帧失效重算（实测 240 次指针移动的纯重算：129ms → 66ms），只写这
   * 六个元素，失效范围从「整棵树」缩到「六个元素」。
   */
  const applyLook = useCallback((x: number, y: number): void => {
    lookStateRef.current = { x, y }
    const t = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`
    for (const el of lookRefs.current) {
      if (el !== null) el.style.transform = t
    }
    // 视线方向带一点身体倾斜（≤1.2°）：像被自己的目光牵着微微侧身——
    // 「灵动」的一大来源（Kimi 果冻球的 head-tilt 同款思路，幅度收敛）。
    // 拖拽中 .swing 归拖拽摆动管，这里不抢。
    const swing = swingRef.current
    if (swing !== null && dragRef.current === null) {
      swing.style.transform = `rotate(${(x * 0.22).toFixed(3)}deg)`
    }
  }, [])

  useEffect(() => () => {
    for (const id of timersRef.current) window.clearTimeout(id)
    window.clearTimeout(flashTimerRef.current)
    if (pressTimerRef.current !== 0) window.clearTimeout(pressTimerRef.current)
    if (bubbleTimerRef.current !== 0) window.clearTimeout(bubbleTimerRef.current)
  }, [])

  /** 新台词替换旧台词时，取消上一条的收起计时。 */
  const showFlash = useCallback((key: RainbowKey, ms: number = FLASH_MS): void => {
    window.clearTimeout(flashTimerRef.current)
    setFlash(key)
    flashTimerRef.current = window.setTimeout(() => { setFlash(null) }, ms)
  }, [])

  /**
   * 气泡亮起 ms 毫秒后自动收起。
   *
   * 显隐必须由状态驱动：render 里读 `Date.now()` 拿不到「到期」这个信号——
   * 定时器到点后没有重渲染源，气泡的显隐会滞留在上一次渲染的判断上。
   */
  const showBubbleFor = useCallback((ms: number): void => {
    setBubbleOn(true)
    if (bubbleTimerRef.current !== 0) window.clearTimeout(bubbleTimerRef.current)
    bubbleTimerRef.current = window.setTimeout(() => {
      bubbleTimerRef.current = 0
      setBubbleOn(false)
    }, ms)
  }, [])

  // 入场动画：每次「出现」（首次挂载 / 从躲藏中叫回）随机挑一个登场方式。
  // 关掉动画（petMotion=off）就安静出现；躲藏期间重置标记，下次回来再演。
  useEffect(() => {
    if (!prefs.petEnabled) {
      enteredRef.current = false
      return
    }
    if (enteredRef.current) return
    enteredRef.current = true
    if (motionOff) return
    const kind = pickEntrance()
    setEntrance(kind)
    later(() => { setEntrance(null) }, ENTRANCE_MS[kind])
  }, [prefs.petEnabled, motionOff, later])

  // 语言切换：订阅宿主 locale 的版本号，变了就重渲染。
  const localeRevision = useSyncExternalStore(subscribePetLocale, getPetLocaleRevision, getPetLocaleRevision)

  // 偏好变更：设置面板写完偏好会广播，桌宠据此更新位置与尺寸。
  useEffect(() => {
    const onPrefs = (event: Event) => {
      const detail = (event as CustomEvent<RainbowPrefs>).detail
      if (!detail) return
      setPrefs(detail)
      if (!detail.petEnabled) {
        window.clearTimeout(pressTimerRef.current)
        dragRef.current = null
        setDragging(false)
        setMenuOpen(false)
        setHovered(false)
      }
    }
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => { window.removeEventListener(PREFS_EVENT, onPrefs) }
  }, [])

  // 当前会话身份：会话作用域的状态桥发布，桌宠据此支持「只看当前会话」。
  useEffect(() => {
    const onSession = (event: Event) => {
      const detail = (event as CustomEvent<string | undefined>).detail
      setCurrentSessionId(detail)
    }
    window.addEventListener(SESSION_EVENT, onSession)
    return () => { window.removeEventListener(SESSION_EVENT, onSession) }
  }, [])

  // 权威回合边界 → 一次性提示。
  useEffect(() => subscribeFrames((frame) => {
    if (frame.type !== 'turn/end') return
    const kind = noticeFromReason(frame.reason)
    if (kind === null) return
    setNotice({ kind, at: Date.now() })
  }), [])

  // 远端断开时，权威事件就不作数了——宁可少报喜，不报假喜。
  useEffect(() => subscribeHealth((healthy) => {
    setRemoteHealthy(healthy)
    if (!healthy) setNotice(null)
  }), [])

  // 视线分两路：
  // - 指针在动 → 瞳孔跟着指针走（rAF 节流 + 直接写 CSS 变量，不触发重渲染）；
  // - 指针静止超过 LOOK_IDLE_MS → 瞳孔开始「闲逛扫视」：随机瞟一眼、
  //   停一会儿、目光回中。看似自主的小动作是「活着感」的最大来源，
  //   比任何循环动画都管用。指针一动立即交还控制权。
  useEffect(() => {
    // 「关」档与系统级减弱动效：瞳孔不该动（CSS 只管得到 transition，
    // 变量/transform 的写入得在 JS 侧一起停掉）。
    if (motionOff) {
      impulseRef.current.animation?.cancel()
      applyLook(0, 0)
      return
    }
    let frame = 0
    let pending: { x: number; y: number } | null = null
    let lastMoveAt = performance.now()
    let wanderTimer = 0
    let recoverTimer = 0

    const writeLook = applyLook
    const clearWander = (): void => {
      if (wanderTimer !== 0) {
        window.clearTimeout(wanderTimer)
        wanderTimer = 0
      }
      if (recoverTimer !== 0) {
        window.clearTimeout(recoverTimer)
        recoverTimer = 0
      }
    }
    const apply = (): void => {
      frame = 0
      const element = rootRef.current
      if (!element || pending === null) return
      const rect = element.getBoundingClientRect()
      const gain = LOOK_GAIN[element.dataset.ball as PetBall] ?? 1
      const look = lookVector(
        pending.x - (rect.left + rect.width / 2),
        pending.y - (rect.top + rect.height / 2),
        rect.width * LOOK_MAX_FRACTION,
      )
      writeLook(look.x * gain, look.y * gain)
    }
    const wander = (): void => {
      wanderTimer = 0
      const target = wanderGaze()
      writeLook(target.x, target.y)
      recoverTimer = window.setTimeout(() => {
        recoverTimer = 0
        writeLook(0, 0)
      }, WANDER_RECOVER_MS)
    }
    const onMove = (event: PointerEvent): void => {
      lastMoveAt = performance.now()
      pointerLastMoveRef.current = performance.now()
      clearWander()
      pending = { x: event.clientX, y: event.clientY }
      if (frame === 0) frame = requestAnimationFrame(apply)
    }
    // 低频巡检：指针闲置（或从未动过）就安排一次随机延迟的扫视；
    // 延迟本身随机化——固定周期扫视像钟表，随机才像自己的主意。
    const idleCheck = window.setInterval(() => {
      if (performance.now() - lastMoveAt < LOOK_IDLE_MS) return
      if (wanderTimer !== 0 || recoverTimer !== 0) return
      wanderTimer = window.setTimeout(wander, wanderDelay())
    }, 800)
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.clearInterval(idleCheck)
      clearWander()
      if (frame !== 0) cancelAnimationFrame(frame)
    }
  }, [applyLook, motionOff])

  const statuses = useSessionStatus((map) => map)

  const activity = useMemo(
    () => scopeActivity(statuses, currentSessionId, prefs.petScope),
    [statuses, currentSessionId, prefs.petScope],
  )

  /**
   * 炸开几颗小粒子（默认心心；哼小曲时传音符）。
   *
   * 从**头顶**冒出、往上飘走（以前从脸中间出生，3-5 颗一起糊在脸上，
   * 实测反馈很不自然）。三重收敛：每次 2-3 颗、爆发间隔 ≥220ms、
   * 同场存活 ≤4 颗——连戳也不会堆积。
   */
  const spawnHearts = useCallback((char: string = '♥') => {
    const now = performance.now()
    if (now - lastBurstAtRef.current < 220 || aliveHeartsRef.current >= 4) return
    lastBurstAtRef.current = now
    const count = Math.min(2 + Math.floor(Math.random() * 2), 4 - aliveHeartsRef.current)
    if (count <= 0) return
    aliveHeartsRef.current += count
    const items: Heart[] = Array.from({ length: count }, () => ({
      id: heartIdRef.current++,
      dx: (Math.random() - 0.5) * 40,
      dy: -36 - Math.random() * 14,
      delay: Math.random() * 120,
      char,
    }))
    setHearts((current) => [...current, ...items])
    later(() => {
      aliveHeartsRef.current -= items.length
      setHearts((current) => current.filter((heart) => !items.some((item) => item.id === heart.id)))
    }, 1500)
  }, [later])

  /** 记一次用户互动：哼小曲只在真正闲下来时才发生。 */
  const touchInteraction = useCallback((): void => {
    lastInteractionAtRef.current = Date.now()
  }, [])

  // 状态推导：定时重算，让一次性提示自然过期、让空闲自然进入打盹。
  // 从打盹醒来时补一个伸懒腰——睡与醒之间要有过渡，不能「啪」地切换。
  useEffect(() => {
    const tick = (): void => {
      const now = Date.now()
      if (activity.running || activity.waiting) lastActivityRef.current = now
      const next = derivePetState({
        running: activity.running,
        waiting: activity.waiting,
        notice,
        lastActivityAt: lastActivityRef.current,
      }, now)
      const prev = prevStateRef.current
      prevStateRef.current = next
      if (prev === 'sleeping' && next !== 'sleeping') {
        setStretching(true)
        showFlash('petWake')
        later(() => { setStretching(false) }, STRETCH_MS)
      }
      // 闲得自在时哼支小曲：比打盹更早发生、冷却随机——情致不是报时。
      if (
        next === 'resting'
        && !motionOff
        && now - lastInteractionAtRef.current >= HUM_AFTER_MS
        && now >= humNextAtRef.current
      ) {
        humNextAtRef.current = now + humDelay()
        humSeqRef.current += 1
        setHumming(true)
        showFlash(pickKey(HUM_LINES, humSeqRef.current), 2400)
        spawnHearts('♪')
        later(() => { setHumming(false) }, HUM_MS)
      }
      setPetState((current) => (current === next ? current : next))
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => { window.clearInterval(timer) }
  }, [activity.running, activity.waiting, notice, later, motionOff, showFlash, spawnHearts])

  // 环境感知：窗口被拖拽/分屏改变大小 → 地板在动，踉跄一下。
  // 拖动窗口把手会连发 resize，防抖只认停稳的那一下；拖拽宠物中不触发。
  useEffect(() => {
    if (motionOff) return
    let debounce = 0
    const onResize = (): void => {
      if (debounce !== 0) window.clearTimeout(debounce)
      debounce = window.setTimeout(() => {
        debounce = 0
        if (dragRef.current !== null) return
        setStumbling(true)
        showFlash('petStumble')
        later(() => { setStumbling(false) }, STUMBLE_MS)
      }, STUMBLE_DEBOUNCE_MS)
    }
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      if (debounce !== 0) window.clearTimeout(debounce)
    }
  }, [motionOff, later, showFlash])

  // 环境感知：有人在滚聊天记录 → 目光跟着内容走一点。
  // 只在指针闲着时才多管闲事（指针在动就只跟指针）；高频滚动要节流，
  // 小步滚动不值得看一眼。这是「住在窗口里」而不是「贴在窗口上」的分野。
  useEffect(() => {
    if (motionOff) return
    const lastY = new WeakMap<Element, number>()
    let lastAt = 0
    let recover = 0
    const onScroll = (event: Event): void => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (performance.now() - pointerLastMoveRef.current < SCROLL_GAZE_POINTER_IDLE_MS) return
      if (dragRef.current !== null) return
      const now = performance.now()
      const prev = lastY.get(target)
      lastY.set(target, target.scrollTop)
      if (prev === undefined || Math.abs(target.scrollTop - prev) < SCROLL_GAZE_MIN_DELTA) return
      if (now - lastAt < SCROLL_GAZE_INTERVAL_MS) return
      lastAt = now
      // 向下滚 = 新内容从下面来，目光向下瞟一点；向上滚反之。
      const { x } = lookStateRef.current
      applyLook(x, target.scrollTop > prev ? 1.8 : -1.8)
      if (recover !== 0) window.clearTimeout(recover)
      recover = window.setTimeout(() => {
        recover = 0
        applyLook(lookStateRef.current.x, 0)
      }, WANDER_RECOVER_MS)
    }
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true })
      if (recover !== 0) window.clearTimeout(recover)
    }
  }, [applyLook, motionOff])

  // 状态变了就换一句台词（同一状态内不换，免得闪）。
  useEffect(() => { setStateSeq((n) => n + 1) }, [petState])

  // 记录的是拖动后的位置。窗口变化时临时收回可见区域，扩大后恢复原位。
  useEffect(() => {
    const resize = (): void => setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', resize)
    return () => { window.removeEventListener('resize', resize) }
  }, [])

  /**
   * 播放一次挤压回弹。
   *
   * 用 Web Animations API 而不是 rAF 逐帧写 transform：动画由浏览器托管，
   * 可取消、可查询、不占主线程；而且它写在独立的挤压层上，
   * 不会再和 CSS 的入场/转圈动画抢同一个 transform（以前 JS 写的内联
   * transform 会被 CSS 动画直接盖掉，回弹被吞）。
   *
   * 曲线是「果冻余振」：主弹之后带两级衰减的小回摆（各级面积分≈1，
   * 体积守恒），像软球落桌后 quiver 一下才停——借鉴 Kimi 果冻球的
   * squash/spread 手感，只加余振不改主弹。
   */
  const runSquash = useCallback(() => {
    const element = squashRef.current
    if (!element) return
    // 关档与系统减弱动效下不该有任何形变（CSS 的 animation:none 管不到 JS 形变）。
    if (motionOff) return
    const state = impulseRef.current
    state.animation?.cancel()
    const animation = element.animate(
      [
        { transform: 'scale(1.16, 0.86)' },
        { transform: 'scale(0.95, 1.06)', offset: 0.38 },
        { transform: 'scale(1.03, 0.975)', offset: 0.58 },
        { transform: 'scale(0.988, 1.01)', offset: 0.74 },
        { transform: 'scale(1.008, 0.995)', offset: 0.87 },
        { transform: 'scale(1, 1)' },
      ],
      { duration: SQUASH_MS, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)', fill: 'none' },
    )
    state.animation = animation
  }, [motionOff])

  /** 连戳转圈：转完还晕一小会儿（×_×）。 */
  const startSpin = useCallback((): void => {
    touchInteraction()
    spinSeqRef.current += 1
    setSpinning(true)
    showFlash(pickKey(SPIN_LINES, spinSeqRef.current), SPIN_MS + DIZZY_MS + 400)
    if (!motionOff) spawnHearts()
    later(() => {
      setSpinning(false)
      setDizzy(true)
    }, SPIN_MS)
    later(() => { setDizzy(false) }, SPIN_MS + DIZZY_MS)
  }, [later, motionOff, showFlash, spawnHearts, touchInteraction])

  /** 长按摸摸：果冻鼓起 + 大腮红 + 心心。 */
  const firePat = useCallback((): void => {
    touchInteraction()
    patSeqRef.current += 1
    setPatting(true)
    showBubbleFor(PAT_MS + 200)
    showFlash(pickKey(PAT_LINES, patSeqRef.current))
    if (!motionOff) spawnHearts()
    later(() => { setPatting(false) }, PAT_MS)
  }, [later, motionOff, showBubbleFor, showFlash, spawnHearts, touchInteraction])

  /** 戳一下：挤压 + 换台词 + 冒心心；连戳（双击）升级成转圈；
      打盹中被戳则是惊醒——小跳一吓，并把这一下当成活动（真的醒了）。 */
  const onPoke = useCallback(() => {
    const now = Date.now()
    touchInteraction()
    const rapid = isRapidPoke(lastPokeAtRef.current, now)
    lastPokeAtRef.current = now
    if (rapid) {
      startSpin()
      return
    }
    if (petState === 'sleeping') {
      lastActivityRef.current = now
      startleSeqRef.current += 1
      setStartling(true)
      showBubbleFor(POKE_MS)
      showFlash(pickKey(STARTLE_LINES, startleSeqRef.current))
      later(() => { setStartling(false) }, STARTLE_MS)
      return
    }
    setPokeSeq((n) => n + 1)
    setPoking(true)
    showBubbleFor(POKE_MS)
    runSquash()
    if (!motionOff) spawnHearts()
  }, [later, motionOff, petState, runSquash, showBubbleFor, showFlash, spawnHearts, startSpin, touchInteraction])

  useEffect(() => {
    if (!poking) return
    const timer = window.setTimeout(() => { setPoking(false) }, POKE_MS)
    return () => { window.clearTimeout(timer) }
  }, [poking, pokeSeq])

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || dragRef.current) return
    const element = rootRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastAt: performance.now(),
      moved: false,
      x: rect.left,
      y: rect.top,
    }
    element.setPointerCapture(event.pointerId)
    // 开始拖拽 = 收起菜单（菜单和拖拽不能同时在场）。
    setMenuOpen(false)
    // 长按计时：按住不动满 LONG_PRESS_MS 就是「摸摸」；中途拖动立即取消，
    // 抬起时也不再把这次按住当成戳（摸已经发生过了）。
    patFiredRef.current = false
    if (pressTimerRef.current !== 0) window.clearTimeout(pressTimerRef.current)
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = 0
      if (dragRef.current?.moved) return
      patFiredRef.current = true
      firePat()
    }, LONG_PRESS_MS)
  }, [firePat])

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const element = rootRef.current
    const swing = swingRef.current
    if (!drag || !element || drag.pointerId !== event.pointerId) return
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <= 4) return
      window.clearTimeout(pressTimerRef.current)
      pressTimerRef.current = 0
      drag.moved = true
      setDragging(true)
    }
    const x = clampCoord(event.clientX - drag.offsetX, window.innerWidth, size)
    const y = clampCoord(event.clientY - drag.offsetY, window.innerHeight, size)
    if (bubbleRef.current) placePopup(bubbleRef.current, x, y, size)
    drag.x = x
    drag.y = y
    // 拖拽中直接改样式，避免每帧重渲染整棵树。
    element.style.left = `${x}px`
    element.style.top = `${y}px`
    if (swing !== null && !motionOff) {
      // 顺着惯性歪一下：角度由水平速度算出，像被吊在指尖。
      const now = performance.now()
      const dt = Math.max(1, now - drag.lastAt)
      const velocity = (event.clientX - drag.lastX) / dt
      drag.lastX = event.clientX
      drag.lastY = event.clientY
      drag.lastAt = now
      const angle = swingAngle(velocity, 14)
      swing.style.transform = `rotate(${angle.toFixed(2)}deg) translateY(3px)`
    }
  }, [motionOff, size])

  const endDrag = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const element = rootRef.current
    const swing = swingRef.current
    if (!drag || !element || drag.pointerId !== event.pointerId) return
    if (pressTimerRef.current !== 0) {
      window.clearTimeout(pressTimerRef.current)
      pressTimerRef.current = 0
    }
    dragRef.current = null
    setDragging(false)
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId)
    if (swing !== null) swing.style.transform = ''
    if (event.type === 'pointercancel') {
      element.style.left = `${x}px`
      element.style.top = `${y}px`
      return
    }
    if (!drag.moved) {
      // 长按已经把这次按住消费成「摸摸」，抬起不再补一刀戳。
      if (patFiredRef.current) {
        patFiredRef.current = false
        return
      }
      onPoke()
      return
    }
    touchInteraction()
    savePrefs({ ...prefs, petX: drag.x, petY: drag.y })
    // 松手落地：一记小弹跳——被「放下来」而不是「传送」。
    setLanding(true)
    later(() => { setLanding(false) }, LAND_MS)
  }, [later, onPoke, prefs, touchInteraction, x, y])

  // 打开时聚焦当前角色，退出时把焦点还给桌宠。
  useLayoutEffect(() => {
    if (!menuOpen) return
    menuRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true })
  }, [menuOpen])

  useEffect(() => {
    if (!menuOpen) return
    const closeOutside = (event: Event): void => {
      if (event.target instanceof Node && (rootRef.current?.contains(event.target) || menuRef.current?.contains(event.target))) return
      setMenuOpen(false)
    }
    window.addEventListener('pointerdown', closeOutside, true)
    window.addEventListener('focusin', closeOutside)
    return () => {
      window.removeEventListener('pointerdown', closeOutside, true)
      window.removeEventListener('focusin', closeOutside)
    }
  }, [menuOpen])

  function closeMenu(): void {
    setMenuOpen(false)
    hitRef.current?.focus({ preventScroll: true })
  }

  function handleMenuKey(event: React.KeyboardEvent<HTMLDivElement>): void {
    const { key, currentTarget } = event
    if (key === 'Escape' || key === 'Tab') {
      if (key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
      }
      closeMenu()
      return
    }
    const buttons = Array.from(currentTarget.querySelectorAll<HTMLButtonElement>('button'))
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    let next: number
    switch (key) {
      case 'Home': next = 0; break
      case 'End': next = buttons.length - 1; break
      case 'ArrowLeft':
      case 'ArrowUp': next = (index - 1 + buttons.length) % buttons.length; break
      case 'ArrowRight':
      case 'ArrowDown': next = (index + 1) % buttons.length; break
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
    buttons[next]?.focus()
  }

  function patchPrefs(patch: Partial<RainbowPrefs>): void {
    savePrefs({ ...prefs, ...patch })
    closeMenu()
  }

  // 台词优先级：拖拽 > 一次性反应（转圈/摸摸/踉跄/伸懒腰）> 戳 > 常驻状态。
  const bubbleKey: RainbowKey = dragging
    ? 'petDrag'
    : flash !== null
      ? flash
      : poking
        ? pickKey(POKE_LINES, pokeSeq)
        : pickKey(STATE_LINES[petState], stateSeq)
  const alert = !dragging && !flash && !poking && (petState === 'waiting' || petState === 'error')
  const showBubble = !menuOpen && (dragging || flash !== null || hovered || bubbleOn || alert)

  // 气泡宽高随台词和语言变化。首帧即按实际尺寸落位，字体加载后再校正。
  useLayoutEffect(() => {
    const popup = menuRef.current ?? bubbleRef.current
    if (!popup || (!menuOpen && !showBubble)) return
    const place = (): void => {
      const drag = dragRef.current
      placePopup(popup, drag?.x ?? x, drag?.y ?? y, size)
    }
    place()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(place)
    observer.observe(popup)
    return () => { observer.disconnect() }
  }, [menuOpen, showBubble, bubbleKey, localeRevision, viewport, x, y, size, prefs.petEnabled])

  if (!prefs.petEnabled) return null

  return (
    <>
      <div
        ref={rootRef}
        className={styles.pet}
        data-state={petState}
        data-ball={prefs.petBall}
        data-dragging={dragging ? 'true' : 'false'}
        data-remote={remoteHealthy ? 'connected' : 'offline'}
        data-motion={prefs.petMotion}
        data-spin={spinning ? 'true' : undefined}
        data-dizzy={dizzy ? 'true' : undefined}
        data-pat={patting ? 'true' : undefined}
        data-stumble={stumbling ? 'true' : undefined}
        data-stretch={stretching ? 'true' : undefined}
        data-startle={startling ? 'true' : undefined}
        data-land={landing ? 'true' : undefined}
        data-hum={humming ? 'true' : undefined}
        data-entrance={entrance ?? undefined}
        style={{
          left: x,
          top: y,
          width: size,
          height: size,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onMouseEnter={() => { setHovered(true) }}
        onMouseLeave={() => { setHovered(false) }}
        onContextMenu={(event) => { event.preventDefault(); setMenuOpen(true) }}
      >
        {/* 读屏播报只在「等你 / 出错」这两种需要用户行动的状态开启——
            闲聊台词播出来只会是噪声。 */}
        <span
          ref={bubbleRef}
          className={ui.bubble}
          role="status"
          aria-live={alert ? 'polite' : 'off'}
          data-tone={alert ? petState : undefined}
          data-visible={showBubble ? 'true' : 'false'}
        >
          {alert && <Icon name={petState === 'waiting' ? 'waiting' : 'error'} />}
          {translatePet(bubbleKey)}
        </span>

        <button
          type="button"
          ref={hitRef}
          className={styles.hit}
          onClick={(event) => { if (event.detail === 0) onPoke() }}
          aria-label={translatePet('petName')}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onKeyDown={(event) => {
            // 菜单也要能纯键盘打开（ContextMenu 键 / Shift+F10）——
            // 右键可达的功能，键盘也该可达。
            if (event.key === 'ArrowDown' || event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
              event.preventDefault()
              setMenuOpen(true)
            }
          }}
        >
          <span className={styles.motion} ref={motionRef}>
            <span className={styles.swing} ref={swingRef}>
              <span className={styles.squash} ref={squashRef}>
                <PetBody ball={prefs.petBall} look={lookRefCallbacks} />
              </span>
            </span>
          </span>
          <span className={styles.shock} key={pokeSeq} aria-hidden="true" />
          <span className={styles.sparkles} aria-hidden="true">
            <span className={styles.sparkle}>✦</span>
            <span className={styles.sparkle}>✧</span>
            <span className={styles.sparkle}>✦</span>
          </span>
          <span className={styles.zzz} aria-hidden="true">z z</span>
          {hearts.map((heart) => (
            <span
              key={heart.id}
              className={styles.heart}
              style={{ left: `${50 + heart.dx / 2}%`, top: `${52 + heart.dy}%`, animationDelay: `${heart.delay}ms` }}
              aria-hidden="true"
            >
              {heart.char === '♪'
                ? <span className={styles.note}>{heart.char}</span>
                : <span className={styles.heartShape} />}
            </span>
          ))}
        </button>
        <span className={styles.shadow} aria-hidden="true" />
      </div>
      {menuOpen && (
        <div
          ref={menuRef}
          className={ui.menu}
          data-motion={prefs.petMotion}
          role="menu"
          onKeyDown={handleMenuKey}
          onContextMenu={(event) => { event.preventDefault() }}
          aria-label={translatePet('petMenu')}
        >
          <div role="group" aria-label={translatePet('petBall')}>
            <span className={ui.label}><Icon name="pet" />{translatePet('petBall')}</span>
            <div className={ui.characters}>
              {PET_BALLS.map((ball) => (
                <button
                  key={ball.value}
                  type="button"
                  tabIndex={-1}
                  role="menuitemradio"
                  aria-label={translatePet(ball.key)}
                  aria-checked={prefs.petBall === ball.value}
                  className={ui.character}
                  onClick={() => { patchPrefs({ petBall: ball.value }) }}
                >
                  <span className={ui.portrait} aria-hidden="true"><PetPortrait ball={ball.value} /></span>
                  {translatePet(ball.key)}
                  {prefs.petBall === ball.value && <span className={ui.check}><Icon name="check" /></span>}
                </button>
              ))}
            </div>
          </div>
          <div className={ui.row} role="group" aria-label={translatePet('petMenuScope')}>
            <span className={ui.label}><Icon name="scope" />{translatePet('petMenuScope')}</span>
            <div className={ui.segment}>
              {(['all', 'current'] as PetScope[]).map((scope) => (
                <button
                  key={scope}
                  type="button"
                  tabIndex={-1}
                  role="menuitemradio"
                  aria-checked={prefs.petScope === scope}
                  className={ui.choice}
                  onClick={() => { patchPrefs({ petScope: scope }) }}
                >
                  {translatePet(scope === 'all' ? 'petMenuScopeAll' : 'petMenuScopeCurrent')}
                </button>
              ))}
            </div>
          </div>
          <div className={ui.row} role="group" aria-label={translatePet('petMenuSize')}>
            <span className={ui.label}><Icon name="size" />{translatePet('petMenuSize')}</span>
            <div className={ui.segment}>
              {SIZE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  tabIndex={-1}
                  role="menuitemradio"
                  aria-checked={prefs.petScale === option.value}
                  className={ui.choice}
                  onClick={() => { patchPrefs({ petScale: option.value }) }}
                >
                  {translatePet(option.key)}
                </button>
              ))}
            </div>
          </div>
          <div className={ui.footer}>
            <button
              type="button"
              tabIndex={-1}
              role="menuitem"
              className={ui.hide}
              onClick={() => { patchPrefs({ petEnabled: false }) }}
            >
              <Icon name="hide" />
              {translatePet('petMenuHide')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
