/**
 * Composer rainbow 装饰插件，浏览器半。
 *
 * 给聊天输入框卡片（宿主稳定锚点 `[data-composer-card]`，由 ui-conversation
 * InputBar 在卡片元素上打点）注入一条沿边界持续流动的彩虹跑马灯边框，
 * 并提供设置页「彩虹边框」section 与会话状态桥。
 *
 * 样式表（一个 `<style data-plugin>` 标签）只承载静态结构；用户偏好与会话状态
 * 经 `<html>` 的 `data-rainbow-*` 标记与 `--dsh-rainbow-*` 变量实时下发
 * （preferences/state-bridge），变更即时生效、无需重建样式表。
 *
 * - 旋转图层（`rainbow-ring.ts` 注入）：载体层 `.rs-ring` 用 `mask` 把渐变挖成
 *   边缘环带，色彩层 `.rs-conic` 是一张正方形锥形渐变，绕卡片中心自转——
 *   渐变只画一次，流动交给合成器，不再每帧重绘整张卡片；
 * - `::before` 保留为静态兜底：图层还没注入时（宿主卡片晚出现）至少有一圈
 *   彩虹描边，卡片挂上 `rs-has-ring` 后兜底退场；
 * - 柔光层（`rs-glow > rs-glow-band`，默认隐藏）：细线外一圈静态软光晕，
 *   暗色主题下让硬边过渡更自然；几何与性能推导见 rainbowCss 模板注释；
 * - 会话状态桥把 running/promptError/lastAgentError 与审批等待投影为
 *   `data-rainbow-state`（error > attention > running 优先级），运行中自动
 *   加速、审批等待琥珀脉冲、出错切红色警示；回合完成瞬间打
 *   `data-rainbow-celebrate` 快转一圈庆祝；
 * - 输入框聚焦时环提亮增饱和（`:focus-within`）；
 * - `prefers-reduced-motion` 下停用全部动画（保留静态描边）。
 *
 * style 标签随插件 effect 生命周期挂载/卸载，重复 apply 幂等由 effect 一次性保证。
 * @module @kenz1117/dsh-ui-rainbowspeak/client
 */

import type { Context } from '@deepseek-ai/cordis'
// Type-only: ctx.locale 服务声明（宿主 locale 插件的 Context merge）。
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: ctx.slots（renderer 的 SlotMap 渲染接线）。
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// Type-only: settings.section 槽位的 SlotMap merge（ui-settings 契约）。
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
// Type-only: conversation.composer.dock 槽位的 SlotMap merge（ui-conversation 契约）。
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
// Type-only: shell.overlay 槽位的 SlotMap merge（ui-layout 契约）——桌宠的落座处。
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
// Type-only: SessionStandardProps merge（useSession 席位类型）。
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
// Type-only: LocaleNamespaceMap 声明合并目标（t 席位的键类型检查）。
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import { RainbowStateBridge } from './state-bridge.tsx'
import { RainbowSettingsSection } from './settings.tsx'
import { NS, en, zh, type RainbowKey } from './locales.ts'
import { applyPrefs, loadPrefs } from './preferences.ts'
import { PALETTE_STOPS } from './palettes.ts'
import { mountRainbowRing } from './rainbow-ring.ts'
import { PetRoot } from './pet.tsx'
import { startPetRemote } from './pet-remote.ts'
import { bindPetLocale } from './pet-locale.ts'

/** 词典键合并进宿主 LocaleNamespaceMap：t 席位按本插件命名空间做键类型检查。 */
declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    [NS]: RainbowKey
  }
}

/**
 * 实际输入框与设置预览共用样式和挂载逻辑。偏好从 <html> 继承，
 * 会话状态只影响真实卡片，预览使用 data-rainbow-preview 的值。
 * scripts/preview-glow.mjs 直接从构建产物读取这份样式。
 */
export function rainbowCss(): string {
  const paletteBlocks = Object.entries(PALETTE_STOPS)
    .map(([name, stops]) => `
html[data-rainbow-palette="${name}"] :is([data-composer-card], [data-rainbow-preview]) {
  --rs-palette: ${stops};
}`)
    .join('\n')
  return `
:root {
  --dsh-rainbow-width: 2px;
  --dsh-rainbow-period: 4s;
  --dsh-rainbow-direction: normal;
  --dsh-rainbow-glow-extent: 14px;
  --dsh-rainbow-glow-blur: 5px;
  --dsh-rainbow-glow-opacity: 0.6;
}

:is([data-composer-card], [data-rainbow-preview]) {
  position: relative;
  --rs-palette: ${PALETTE_STOPS.rainbow};
  --rs-edge: var(--dsh-rainbow-width);
  --rs-gradient: conic-gradient(from 0deg, var(--rs-state-colors, var(--rs-palette)));
}

${paletteBlocks}

/* 宿主卡片出现后到图层注入前，先显示一圈静态描边。 */
:is([data-composer-card], [data-rainbow-preview])::before {
  content: '';
  background: var(--rs-gradient);
}

:is([data-composer-card], [data-rainbow-preview]).rs-has-ring::before {
  display: none;
}

/* 镂空的条带只接收颜色，所有指针事件透过它传给宿主。 */
:is([data-composer-card], [data-rainbow-preview])::before,
:is([data-composer-card], [data-rainbow-preview]) > :is(.rs-ring, .rs-glow),
:is([data-composer-card], [data-rainbow-preview]) > .rs-glow > .rs-glow-band {
  position: absolute;
  box-sizing: border-box;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  padding: var(--rs-edge);
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask-composite: exclude;
}

:is([data-composer-card], [data-rainbow-preview]) > .rs-ring,
:is([data-composer-card], [data-rainbow-preview]) > .rs-glow > .rs-glow-band {
  overflow: hidden;
  container-type: size;
}

/* 宽扁输入框上，圆形色轮的大部分色相挤在中间。先旋转正方形图层，再
   按卡片的宽高比压缩短轴，让长边分到约 120° 的颜色，两个端头各约 60°。
   tan(atan2(a,b)) 求 a/b，兼容不支持 CSS 长度相除的引擎。容器为遮罩层，
   cqw/cqh 仅计内容盒，计算时加回两侧 padding，不干扰宿主尺寸和布局。
   边长取长边的 1.45 倍（> √2），任意角度下内切圆仍能盖住四个角。 */
:is([data-composer-card], [data-rainbow-preview]) > .rs-ring > .rs-conic,
:is([data-composer-card], [data-rainbow-preview]) > .rs-glow > .rs-glow-band::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
  width: 200%;
  aspect-ratio: 1;
  background: var(--rs-gradient);
  --rs-w: calc(100cqw + 2 * var(--rs-edge));
  --rs-h: calc(100cqh + 2 * var(--rs-edge));
  width: calc(1.45 * max(var(--rs-w), var(--rs-h)));
  scale: min(1, tan(atan2(1.73 * var(--rs-w), var(--rs-h))))
         min(1, tan(atan2(1.73 * var(--rs-h), var(--rs-w))));
}

:is([data-composer-card], [data-rainbow-preview]) > .rs-ring > .rs-conic {
  animation: dsh-rainbow-spin var(--rs-period, var(--dsh-rainbow-period)) linear infinite;
  animation-direction: var(--dsh-rainbow-direction);
  will-change: transform;
}

@keyframes dsh-rainbow-spin {
  to { transform: rotate(360deg); }
}

/* 柔光用静态同色条带，避免每帧重做模糊。外层先模糊，再挖掉输入区。
   内层加宽 2px，补偿模糊扩散带来的亮度损失。 */
:is([data-composer-card], [data-rainbow-preview]) > .rs-glow {
  display: none;
  inset: calc(-1 * var(--dsh-rainbow-glow-extent));
  padding: var(--dsh-rainbow-glow-extent);
  /* 外扩盒的内容区会扣除 padding。把半径补回来，挖出的孔就和
     InputBar 的 22px 圆角一致。预览可用 --rs-radius 指定自己的圆角。 */
  border-radius: calc(var(--rs-radius, 22px) + var(--dsh-rainbow-glow-extent));
  filter: blur(var(--dsh-rainbow-glow-blur));
}

html[data-rainbow-glow] :is([data-composer-card], [data-rainbow-preview]) > .rs-glow {
  display: block;
}

:is([data-composer-card], [data-rainbow-preview]) > .rs-glow > .rs-glow-band {
  inset: var(--dsh-rainbow-glow-extent);
  border-radius: var(--rs-radius, 22px);
  --rs-edge: calc(var(--dsh-rainbow-width) + 2px);
  opacity: var(--dsh-rainbow-glow-opacity);
}

/* 单边从圆角处渐入，避免在两侧生硬截断。 */
html[data-rainbow-side="top"] :is([data-composer-card], [data-rainbow-preview]) {
  --rs-side: top;
}
html[data-rainbow-side="bottom"] :is([data-composer-card], [data-rainbow-preview]) {
  --rs-side: bottom;
}
html:is([data-rainbow-side="top"], [data-rainbow-side="bottom"]) :is([data-composer-card], [data-rainbow-preview])::before,
html:is([data-rainbow-side="top"], [data-rainbow-side="bottom"]) :is([data-composer-card], [data-rainbow-preview]) > .rs-ring,
html:is([data-rainbow-side="top"], [data-rainbow-side="bottom"]) :is([data-composer-card], [data-rainbow-preview]) > .rs-glow > .rs-glow-band {
  --rs-fade: linear-gradient(90deg, transparent, #fff 9%, #fff 91%, transparent);
  -webkit-mask: var(--rs-fade) center var(--rs-side) / 100% var(--rs-edge) no-repeat;
  mask: var(--rs-fade) center var(--rs-side) / 100% var(--rs-edge) no-repeat;
}

/* 柔光、描边与静态兜底一起呼吸。动画只改变 transform 或 opacity。 */
:is([data-composer-card], [data-rainbow-preview])::before,
:is([data-composer-card], [data-rainbow-preview]) > :is(.rs-ring, .rs-glow) {
  animation: var(--rs-pulse, none);
}

@keyframes dsh-rainbow-breathe {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.62; }
}

html[data-rainbow-breathe] :is([data-composer-card], [data-rainbow-preview]) {
  --rs-pulse: dsh-rainbow-breathe calc(var(--dsh-rainbow-period) * 2) ease-in-out infinite;
}

@keyframes dsh-rainbow-celebrate {
  0%, 100% { opacity: 1; }
  25% { opacity: 0.5; }
  48% { opacity: 1; }
}

html[data-rainbow-celebrate] [data-composer-card],
html [data-rainbow-preview="celebrate"] {
  --rs-period: 0.9s;
  --rs-pulse: dsh-rainbow-celebrate 0.9s ease-out 1;
}

html[data-rainbow-state="running"] [data-composer-card],
html [data-rainbow-preview="running"] {
  --rs-period: 1.2s;
}

@keyframes dsh-rainbow-error-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.56; }
}

html[data-rainbow-state="attention"] [data-composer-card],
html [data-rainbow-preview="attention"] {
  --rs-period: 3s;
  --rs-state-colors: #eb8c25, #ffb441, #ffda78, #ffb441, #eb8c25, #ffc75b, #eb8c25;
  --rs-pulse: dsh-rainbow-error-pulse 2s ease-in-out infinite;
}

html[data-rainbow-state="error"] [data-composer-card],
html [data-rainbow-preview="error"] {
  --rs-period: 1s;
  --rs-state-colors: #eb414d, #ff736b, #ff9f8d, #ff665c, #df3747, #ff6d71, #eb414d;
  --rs-pulse: dsh-rainbow-error-pulse 1.2s ease-in-out infinite;
}

/* 聚焦提亮，柔光保留外层的 blur。 */
:is([data-composer-card], [data-rainbow-preview])::before,
:is([data-composer-card], [data-rainbow-preview]) > .rs-ring,
:is([data-composer-card], [data-rainbow-preview]) > .rs-glow > .rs-glow-band {
  transition: filter 220ms ease;
}

:is([data-composer-card], [data-rainbow-preview]):focus-within::before,
:is([data-composer-card], [data-rainbow-preview]):focus-within > .rs-ring,
:is([data-composer-card], [data-rainbow-preview]):focus-within > .rs-glow > .rs-glow-band {
  filter: brightness(1.06) saturate(1.12);
}

html[data-rainbow-off] :is([data-composer-card], [data-rainbow-preview])::before,
html[data-rainbow-off] :is([data-composer-card], [data-rainbow-preview]) > :is(.rs-ring, .rs-glow) {
  display: none;
}

@media (prefers-reduced-motion: reduce) {
  :is([data-composer-card], [data-rainbow-preview])::before,
  :is([data-composer-card], [data-rainbow-preview]) > :is(.rs-ring, .rs-glow),
  :is([data-composer-card], [data-rainbow-preview]) > .rs-ring > .rs-conic,
  :is([data-composer-card], [data-rainbow-preview]) > .rs-glow > .rs-glow-band {
    animation: none !important;
    transition: none !important;
    will-change: auto;
  }
}
`
}

/** style 标签的 data-plugin 标识（宿主按此归属插件样式，卸载时清理）。 */
const PLUGIN_ID = '@kenz1117/dsh-ui-rainbowspeak'

/** 构建标识：排查「宿主跑的是旧包」时，在宿主控制台按这行确认加载的是哪一版。 */
const CLIENT_BUILD = '0.7.0'

/** 必需服务：slots 渲染接线 + locale 词典注册。 */
export const inject = ['slots', 'locale']

/**
 * Client plugin body: 挂载样式表、下发初始偏好，并注册 locale 词典、
 * 设置页「彩虹边框」section（order 90，排在既有 section 之后）与会话状态桥。
 * @param ctx - client root context.
 */
export function apply(ctx: Context): void {
  try {
    applyInner(ctx)
  } catch (error) {
    // 宿主只在启动汇总里报「entry failed」，不给原因——这里补一条可读的现场。
    console.error('[dsh-ui-rainbowspeak] client apply failed', error)
    throw error
  }
}

function applyInner(ctx: Context): void {
  console.info(`[dsh-ui-rainbowspeak] client build ${CLIENT_BUILD}`)
  // 旋转图层：往宿主的输入框卡片里注入载体层与色彩层（见 rainbow-ring.ts）。
  ctx.effect(() => {
    const dispose = mountRainbowRing()
    return () => { dispose() }
  }, 'ui-rainbowspeak: rainbow ring layer')
  ctx.effect(() => {
    const tag = document.createElement('style')
    tag.dataset.plugin = PLUGIN_ID
    tag.textContent = rainbowCss()
    document.head.appendChild(tag)
    return () => {
      tag.remove()
    }
  }, 'ui-rainbowspeak: rainbow border stylesheet')
  // 初始偏好下发（localStorage 已有值时恢复上次的开关/速度/配色等）。
  ctx.effect(() => {
    applyPrefs(loadPrefs())
    return () => {
      // 插件卸载时清掉自己写入的标记与变量，宿主不留残留属性。
      const root = document.documentElement
      delete root.dataset.rainbowOff
      delete root.dataset.rainbowPalette
      delete root.dataset.rainbowSide
      delete root.dataset.rainbowBreathe
      delete root.dataset.rainbowGlow
      delete root.dataset.petFinish
      delete root.dataset.petOff
      delete root.dataset.petScope
      root.style.removeProperty('--dsh-pet-size')
      root.style.removeProperty('--dsh-rainbow-period')
      root.style.removeProperty('--dsh-rainbow-width')
      root.style.removeProperty('--dsh-rainbow-direction')
    }
  }, 'ui-rainbowspeak: initial preference application')
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-rainbowspeak: dictionaries')
  const t = ctx.locale.bind(NS)
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'rainbowspeak',
    order: 90,
    label: () => t('nav'),
    locale: NS,
  }, RainbowSettingsSection))
  ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
    name: 'conversation.composer.dock',
    id: 'rainbowspeak-state',
    order: 90,
  }, RainbowStateBridge))
  // 桌宠：接上宿主的权威回合边界流（Typert 远端），再落座到窗口浮动层。
  //
  // 远端运行时（API Gateway）是**可选**依赖：Cordis 只允许在声明过的 inject 里
  // 取服务，直接摸 `ctx.remote` 会抛 "cannot get property"。所以这里用子 fiber
  // 声明 'remote'——网关缺席时子 fiber 静静等着，父插件照常激活，桌宠退回
  // 「只看客户端会话状态」，只是不报喜（没有权威事件就不该报喜）。
  ctx.inject(['remote'], (remoteScope) => {
    remoteScope.effect(() => {
      const handle = startPetRemote(remoteScope)
      return () => { handle.dispose() }
    }, 'ui-rainbowspeak: pet remote')
  })
  // 桌宠住在根作用域，拿不到 settings 注入的 t 席位，故单独接一条文案桥。
  ctx.effect(() => {
    const bound = t as unknown as (key: RainbowKey) => string
    bindPetLocale(bound)
    const off = ctx.locale.subscribe(() => { bindPetLocale(bound) })
    return () => { off() }
  }, 'ui-rainbowspeak: pet locale')
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'rainbowspeak-pet',
    order: 90,
  }, PetRoot))
}
