/**
 * 「彩虹边框」设置面板：总开关、流速/宽度滑杆、配色与位置选择、反向/呼吸/柔光开关。
 * 偏好读写经 preferences（localStorage 持久化 + `<html>` 实时下发），
 * 文案经宿主 locale 词典（zh/en），语言切换自动重渲染。
 * @module @kenz1117/dsh-ui-rainbowspeak/client/settings
 */

import { useEffect, useState } from 'react'
import { Switch } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import styles from './settings.module.css'
import { NS, type RainbowKey } from './locales.ts'
import { PetPortrait } from './pet-art.tsx'
import { DEFAULT_PREFS, PREFS_EVENT, loadPrefs, savePrefs, type PetBall, type PetFinish, type PetMotion, type RainbowPalette, type RainbowPrefs, type RainbowSide } from './preferences.ts'
import { PALETTE_STOPS } from './palettes.ts'
import type { PetScope, PetState } from './pet-state.ts'

/** 配色方案的选项表（值 → 词典键；跟随主题殿后）。 */
const PALETTE_OPTIONS: readonly { readonly value: RainbowPalette; readonly key: RainbowKey }[] = [
  { value: 'rainbow', key: 'paletteRainbow' },
  { value: 'aurora', key: 'paletteAurora' },
  { value: 'sunset', key: 'paletteSunset' },
  { value: 'peach', key: 'palettePeach' },
  { value: 'ocean', key: 'paletteOcean' },
  { value: 'cyberpunk', key: 'paletteCyberpunk' },
  { value: 'theme', key: 'paletteTheme' },
]

/** 显示位置的选项表（值 → 词典键）。 */
const SIDE_OPTIONS: readonly { readonly value: RainbowSide; readonly key: RainbowKey }[] = [
  { value: 'all', key: 'sideAll' },
  { value: 'top', key: 'sideTop' },
  { value: 'bottom', key: 'sideBottom' },
]

/** 桌宠关注范围的选项表（值 → 词典键）。 */
const PET_SCOPE_OPTIONS: readonly { readonly value: PetScope; readonly key: RainbowKey }[] = [
  { value: 'all', key: 'petScopeAll' },
  { value: 'current', key: 'petScopeCurrent' },
]

/** 桌宠动画强度的选项表（值 → 词典键）。 */
const PET_MOTION_OPTIONS: readonly { readonly value: PetMotion; readonly key: RainbowKey }[] = [
  { value: 'full', key: 'petMotionFull' },
  { value: 'subtle', key: 'petMotionSubtle' },
  { value: 'off', key: 'petMotionOff' },
]

const FINISHES: readonly { value: PetFinish; key: RainbowKey }[] = [
  { value: 'flat', key: 'flat' },
  { value: 'soft', key: 'soft' },
  { value: 'luminous', key: 'luminous' },
]

const BALLS: readonly { value: PetBall; key: RainbowKey }[] = [
  { value: 'red', key: 'petBallRed' },
  { value: 'yellow', key: 'petBallYellow' },
  { value: 'pink', key: 'petBallPink' },
  { value: 'blue', key: 'petBallBlue' },
  { value: 'green', key: 'petBallGreen' },
]

type Locale = PropsLocale<typeof NS>
const scenes: Record<PetState, { label: RainbowKey; line: RainbowKey; ring: string }> = {
  resting: { label: 'idle', line: 'petResting2', ring: 'idle' },
  working: { label: 'running', line: 'petWorking2', ring: 'running' },
  waiting: { label: 'confirm', line: 'petWaiting', ring: 'attention' },
  celebrating: { label: 'done', line: 'petCelebrate2', ring: 'celebrate' },
  error: { label: 'failed', line: 'petError', ring: 'error' },
  sleeping: { label: 'nap', line: 'petSleeping', ring: 'idle' },
}

const paths = {
  border: 'M6 4H18A3 3 0 0 1 21 7V15A3 3 0 0 1 18 18H9L4 21V17Q3 16 3 15V7A3 3 0 0 1 6 4ZM7 9H17M7 13H13',
  ball: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM8 10V11M16 10V11M9 15Q12 18 15 15',
  reset: 'M3 5V11H9M3 11A9 9 0 1 1 6 19',
  check: 'M5 12L10 17L19 7',
  down: 'M6 9L12 15L18 9',
  plus: 'M12 4V20M4 12H20',
  arrow: 'M12 20V4M5 11L12 4L19 11',
  wave: 'M3 10V14M8 6V18M13 3V21M18 7V17M22 10V14',
  glow: 'M12 2C13 10 14 11 22 12C14 13 13 14 12 22C11 14 10 13 2 12C10 11 11 10 12 2Z',
  reverse: 'M8 4L3 9H21M16 20L21 15H3',
  breathe: 'M2 12H7L10 4L14 20L17 12H22',
}
function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

/** 独立模拟会话状态，偏好与真实输入框同步。 */
function Preview({ t, prefs }: Locale & { prefs: RainbowPrefs }) {
  const [state, setState] = useState<PetState>('resting')
  const { line, ring } = scenes[state]
  return <div className={styles.scene}>
    <svg className={styles.sky} viewBox="0 0 600 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" strokeWidth="10" opacity=".55">
        {['#ff92af', '#ffbe8e', '#ffe39a', '#9ae5ce', '#88c9ff', '#ad9efa'].map((color, i) =>
          <circle key={color} cx="500" cy="165" r={126 - i * 10} stroke={color} />)}
      </g>
      <path fill="currentColor" opacity=".55" d="M-10 84Q18 48 60 79C90 47 148 71 147 108Q182 91 199 126H379Q398 97 421 102C443 65 489 78 497 102Q535 63 565 97Q584 89 610 101V230H-10Z"/>
      <path fill="currentColor" d="M-10 112Q18 97 33 108C40 71 91 75 103 101Q122 92 138 115Q153 106 172 143H415Q454 103 487 125C489 88 538 73 562 106Q588 87 611 115V230H-10Z" />
      {[[144,49,7],[337,24,5],[407,85,7],[90,67,4],[221,89,4]].map(([x,y,r]) =>
        <path key={x} transform={'translate(' + x + ' ' + y + ') scale(0.' + r + ')'} fill="#fff" d="M0 -12Q1 -1 11 0Q1 1 0 12Q-1 1 -11 0Q-1 -1 0 -12" />)}
    </svg>
    <div className={styles.previewBar}>
      <span className={styles.logo}>
        <svg width="27" height="24" viewBox="0 0 38 30" fill="none" strokeWidth="4" strokeLinecap="round" aria-hidden="true">
          <path d="M3 23a16 16 0 0 1 32 0" stroke="#8972ff"/>
          <path d="M9 23a10 10 0 0 1 20 0" stroke="#ff8093"/>
          <path d="M15 23a4 4 0 0 1 8 0" stroke="#ffb447"/>
        </svg>
        RainbowSpeak
      </span>
      <label className={styles.selector}>
        <select value={state} aria-label={t('preview')} onChange={event => setState(event.currentTarget.value as PetState)}>
          {Object.entries(scenes).map(([value, scene]) => <option key={value} value={value}>{t(scene.label)}</option>)}
        </select>
        <Icon name="down" />
      </label>
    </div>
    <div className={styles.perch}>
      {prefs.petEnabled && <>
        <span className={styles.caption} aria-live="polite">{t(line)}</span>
        <div style={{ width: Math.round(80 * prefs.petScale) }} className={styles.actor}>
          <PetPortrait ball={prefs.petBall} state={state} motion={prefs.petMotion} />
        </div>
      </>}
    </div>
    <div className={styles.composer} data-rainbow-preview={ring} aria-hidden="true">
      <Icon name="plus" /><span>{t('prompt')}</span><Icon name="wave" />
      <span className={styles.send}><Icon name="arrow" /></span>
    </div>
  </div>
}

function Range({ label, value, min, max, step = 1, display, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; display: string; onChange: (n: number) => void
}) {
  return <label className={styles.slider}>
    <span>{label}</span>
    <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
      aria-valuetext={display} onChange={event => onChange(event.currentTarget.valueAsNumber)}
      style={{ '--progress': ((value - min) * 100 / (max - min)) + '%' } as React.CSSProperties} />
    <span className={styles.value}>{display}</span>
  </label>
}

function Segment<T extends string>({ label, options, active, change, t }: Locale & {
  label: string
  options: readonly { value: T; key: RainbowKey }[]
  active: T
  change: (value: T) => void
}) {
  return <div className={styles.row}>
    <span>{label}</span>
    <div className={styles.segment} role="group" aria-label={label}>
      {options.map(({ value, key }) =>
        <button type="button" key={value} aria-pressed={active === value} onClick={() => change(value)}>{t(key)}</button>)}
    </div>
  </div>
}

export function RainbowSettingsSection({ t }: Locale): React.ReactElement {
  const [prefs, setPrefs] = useState<RainbowPrefs>(loadPrefs)
  const [pet, setPet] = useState(false)
  // 桌宠菜单和拖动也能改偏好，不能在下一次调整滑块时覆盖它们。
  useEffect(() => {
    const sync = (event: Event) => setPrefs((event as CustomEvent<RainbowPrefs>).detail)
    window.addEventListener(PREFS_EVENT, sync)
    return () => window.removeEventListener(PREFS_EVENT, sync)
  }, [])
  const update = (patch: Partial<RainbowPrefs>) => savePrefs({ ...prefs, ...patch })
  const reset = () => {
    const { petEnabled, petScope, petScale, petMotion, petBall, petFinish, petX, petY, ...border } = DEFAULT_PREFS
    update(pet ? { petEnabled, petScope, petScale, petMotion, petBall, petFinish, petX, petY } : border)
  }
  return <div className={styles.section}>
    <Preview prefs={prefs} t={t} />
    <div className={styles.tabs}>
      <button type="button" aria-pressed={!pet} onClick={() => setPet(false)}><Icon name="border" />{t('nav')}</button>
      <button type="button" aria-pressed={pet} onClick={() => setPet(true)}><Icon name="ball" />{t('petNav')}</button>
      <button type="button" className={styles.reset} onClick={reset}><Icon name="reset" />{t(pet ? 'resetPet' : 'resetBorder')}</button>
    </div>
    {pet ? <>
      <div className={styles.row}>
        <div><strong>{t('petTitle')}</strong><div className={styles.hint}>{t('petEnableDesc')}</div></div>
        <Switch label={t('petEnable')} checked={prefs.petEnabled} onChange={petEnabled => update({ petEnabled })} />
      </div>
      <div className={styles.balls} role="group" aria-label={t('petBall')}>
        {BALLS.map(({ value, key }) =>
          <button type="button" key={value} aria-label={t(key)} aria-pressed={value === prefs.petBall} onClick={() => update({ petBall: value })}>
            <span className={styles.avatar}><PetPortrait ball={value} /></span>
            {t(key)}
            {value === prefs.petBall && <span className={styles.check}><Icon name="check" /></span>}
          </button>)}
      </div>
      <Segment label={t('petFinish')} options={FINISHES} active={prefs.petFinish} t={t} change={petFinish => update({ petFinish })} />
      <Range label={t('petScale')} min={0.6} max={1.6} step={0.1} value={prefs.petScale}
        display={prefs.petScale.toFixed(1) + '×'} onChange={petScale => update({ petScale })} />
      <Segment label={t('petMotion')} options={PET_MOTION_OPTIONS} active={prefs.petMotion} t={t} change={petMotion => update({ petMotion })} />
      <Segment label={t('petScope')} options={PET_SCOPE_OPTIONS} active={prefs.petScope} t={t} change={petScope => update({ petScope })} />
      <div className={styles.extra}>
        <span className={styles.hint}>{t('petMotionNote')}</span>
        {(prefs.petX !== null || prefs.petY !== null) &&
          <button type="button" onClick={() => update({ petX: null, petY: null })}>{t('resetPosition')}</button>}
      </div>
    </> : <>
      <div className={styles.row}>
        <strong>{t('enable')}</strong>
        <Switch checked={prefs.enabled} label={t('enable')} onChange={enabled => update({ enabled })} />
      </div>
      <div className={styles.palettes} role="group" aria-label={t('palette')}>
        {PALETTE_OPTIONS.map(({ value, key }) =>
          <button type="button" key={value} aria-label={t(key)} aria-pressed={value === prefs.palette} onClick={() => update({ palette: value })}>
            <span className={styles.swatch} style={{ background: 'conic-gradient(from -55deg, ' + PALETTE_STOPS[value] + ')' }}>
              {value === prefs.palette && <Icon name="check" />}
            </span>
            {t(key)}
          </button>)}
      </div>
      <Range label={t('period')} min={1} max={10} value={prefs.periodSec} display={prefs.periodSec + ' ' + t('unitPerLoop')} onChange={periodSec => update({ periodSec })} />
      <Range label={t('width')} min={1} max={6} value={prefs.widthPx} display={prefs.widthPx + ' ' + t('unitPx')} onChange={widthPx => update({ widthPx })} />
      <Segment label={t('side')} options={SIDE_OPTIONS} active={prefs.side} t={t} change={side => update({ side })} />
      <div className={styles.effects}>
        {(['glow', 'reverse', 'breathe'] as const).map(key =>
          <div key={key}><span><Icon name={key} />{t(key)}</span>
            <Switch checked={prefs[key]} label={t(key)} onChange={next => update({ [key]: next })} />
          </div>)}
      </div>
    </>}
  </div>
}
