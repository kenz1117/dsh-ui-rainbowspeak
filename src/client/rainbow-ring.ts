/**
 * 跑马灯的「旋转图层」接线：往宿主的输入框卡片里注入两层 DOM。
 *
 * 为什么不用 `@property` 角度插值：那样每帧都要重新光栅化整张卡片的锥形渐变
 * （实测 3 秒 362 次 Paint，裁剪区是整个视口），抢的是宿主自己的主线程。
 * 旋转图层把「流动」交给合成器——渐变只画一次，之后靠 `transform` 搬运。
 *
 * 分工：
 * - `.rs-ring`（载体层）—— 只负责遮罩：把渐变挖成卡片边缘的一圈色带，
 *   形状永远不动；
 * - `.rs-conic`（色彩层）—— 一张正方形的锥形渐变，绕卡片中心自转。
 *
 * 另有一组**柔光层**（`.rs-glow > .rs-glow-band`，随开关显示/隐藏）：静态
 * 光晕，不参与自转——旋转内容上的 blur 必须逐帧重跑，违反「渐变只画一次」
 * 的性能底线；静态光晕模糊一次后缓存，稳态零逐帧成本。blur 与 mask 的顺序
 * 约束与几何推导见 index.ts 的样式表模板。
 *
 * 先旋转正方形图层，再按卡片尺寸校正色轮的长宽比；几何见 rainbowCss。
 *
 * 注入时机：宿主卡片可能晚于插件挂载出现，也可能被 React 重绘换掉，
 * 所以用 MutationObserver 盯着，出现就补、换掉就重挂。
 *
 * @module @kenz1117/dsh-ui-rainbowspeak/client/rainbow-ring
 */

/** 设置预览使用独立锚点，避免被其他插件当作可编辑的输入框。 */
const CARD_SELECTOR = '[data-composer-card], [data-rainbow-preview]'

/** 载体层类名：遮罩在这一层。 */
const RING_CLASS = 'rs-ring'

/** 色彩层类名：锥形渐变在这一层，自转。 */
const CONIC_CLASS = 'rs-conic'

/** 柔光层类名：blur 与挖洞 mask 在这一层，静态光晕（不随细线自转）。 */
const GLOW_CLASS = 'rs-glow'

/** 柔光带类名：环带遮罩与锥形渐变背景在这一层，被父层模糊成光晕。 */
const GLOW_BAND_CLASS = 'rs-glow-band'

/** 挂在「已有旋转图层」的卡片上：让静态兜底的 ::before 退场，避免两层色带叠加。 */
const HAS_RING_CLASS = 'rs-has-ring'

/** 宿主注入元素的归属标记（与样式表标签同一 id，便于排查与清理）。 */
const PLUGIN_ID = '@kenz1117/dsh-ui-rainbowspeak'

/**
 * 挂上旋转图层与柔光层。
 *
 * 幂等：卡片已有图层就不重复注入；卡片被换掉则重挂到新卡片上。
 * @returns 卸载函数（移除注入的 DOM、断开观察）。
 */
export function mountRainbowRing(): () => void {
  const layers = new WeakMap<Element, { ring: HTMLElement; glow: HTMLElement }>()

  /** 给一张卡片装上旋转图层与柔光层。 */
  const attach = (card: Element): void => {
    const previous = layers.get(card)
    if (previous) {
      if (previous.ring.parentElement === card && previous.glow.parentElement === card) {
        if (!card.classList.contains(HAS_RING_CLASS)) card.classList.add(HAS_RING_CLASS)
        return
      }
      previous.ring.remove()
      previous.glow.remove()
    }
    if (card.querySelector(`:scope > .${RING_CLASS}`) !== null) return
    const glow = document.createElement('div')
    glow.className = GLOW_CLASS
    glow.dataset.plugin = PLUGIN_ID
    glow.setAttribute('aria-hidden', 'true')
    const band = document.createElement('div')
    band.className = GLOW_BAND_CLASS
    glow.appendChild(band)
    const ring = document.createElement('div')
    ring.className = RING_CLASS
    ring.dataset.plugin = PLUGIN_ID
    ring.setAttribute('aria-hidden', 'true')
    const conic = document.createElement('div')
    conic.className = CONIC_CLASS
    ring.appendChild(conic)
    card.append(glow, ring)
    layers.set(card, { ring, glow })
    card.classList.add(HAS_RING_CLASS)
  }

  /** 扫一遍当前所有输入框卡片。 */
  const scan = (): void => {
    for (const card of document.querySelectorAll(CARD_SELECTOR)) attach(card)
  }

  // DOM 变动很频繁（宿主一帧能改几十处），用 rAF 把扫描合并成一帧一次。
  let pending = 0
  const schedule = (): void => {
    if (pending !== 0) return
    pending = requestAnimationFrame(() => {
      pending = 0
      scan()
    })
  }
  const observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, { childList: true, subtree: true })

  scan()

  return () => {
    observer.disconnect()
    if (pending !== 0) {
      cancelAnimationFrame(pending)
      pending = 0
    }
    for (const card of document.querySelectorAll(CARD_SELECTOR)) {
      const owned = layers.get(card)
      if (!owned) continue
      owned.ring.remove()
      owned.glow.remove()
      card.classList.remove(HAS_RING_CLASS)
    }
  }
}
