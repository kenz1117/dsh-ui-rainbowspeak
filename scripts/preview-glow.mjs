#!/usr/bin/env node
/**
 * 生成柔光预览页：preview/glow.html
 *
 * 柔光是纯 CSS 效果，真实渲染要连整个宿主跑起来；预览页取**构建产物**
 * lib/client.js 里的 rainbowCss 真身（不是重新拼一份），保证预览与宿主
 * 渲染一字不差。产物是 window.__ModuleLoader__.load 包裹的闭包工厂，
 * 这里给宿主 loader 打最小 shim 取出导出。
 *
 * 页面两部分：
 * - 控制台（大卡片，暗色 + 浅色两个舞台）：开关/配色/位置/状态/呼吸/反向/
 *   宽度滑杆 + 柔光三常量（extent/blur/opacity）实时调参——截图调参用；
 * - 矩阵（iframe 小格，各带独立 html 属性）：开关前后对比 / 七配色 /
 *   四状态 / 三位置 / 四档宽度。
 *
 * mock 卡片的注入层结构与 rainbow-ring.ts 的 attach 保持一致
 * （先 .rs-glow > .rs-glow-band，后 .rs-ring > .rs-conic；改注入结构时同步改这里）。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PALETTE_STOPS } from '../src/client/palettes.ts'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const bundlePath = join(repoRoot, 'lib/client.js')
const outDir = join(repoRoot, 'preview')
const outPath = join(outDir, 'glow.html')

/**
 * 执行闭包工厂产物，取回 client 导出。
 * 产物顶层是一个表达式语句（window.__ModuleLoader__.load({...})），
 * 平台模块经工厂入参 require，模块成员要到渲染期才解引用——嵌套 Proxy 桩即可。
 * @returns client 导出（apply / inject / rainbowCss）。
 */
function loadClientExports() {
  const captured = []
  const previousWindow = globalThis.window
  globalThis.window = { __ModuleLoader__: { load: (def) => { captured.push(def) } } }
  try {
    new Function(readFileSync(bundlePath, 'utf8'))()
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
  const def = captured.at(-1)
  if (def === undefined) throw new Error(`no module registered from ${bundlePath}`)
  const stub = new Proxy(function stub() {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 'stub' : stub),
    apply: () => stub,
  })
  return def.factory(() => stub)
}

const { rainbowCss } = loadClientExports()
if (typeof rainbowCss !== 'function') {
  throw new Error('lib/client.js does not export rainbowCss — run pnpm bundle first')
}
const css = rainbowCss()

const logo = `<svg viewBox="0 0 38 30" width="36" height="30" fill="none" stroke-width="4" stroke-linecap="round" aria-hidden="true">
  <path d="M3 23a16 16 0 0 1 32 0" stroke="#8972ff"/>
  <path d="M9 23a10 10 0 0 1 20 0" stroke="#ff8093"/>
  <path d="M15 23a4 4 0 0 1 8 0" stroke="#ffbe45"/>
</svg>`
const icon = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const moon = icon('M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z')
const sun = icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4')
const names = { rainbow:'经典彩虹', aurora:'极光', sunset:'日落', peach:'蜜桃', ocean:'海洋', cyberpunk:'赛博霓虹', theme:'跟随主题' }
const states = { idle:'待机', running:'运行中', attention:'等待确认', error:'出错' }
const sides = { all:'四边', top:'仅顶边', bottom:'仅底边' }
const options = (id, label, entries) => `<fieldset class="${id}"><legend>${label}</legend><div class="options">
  ${Object.entries(entries).map(([value, name], i) => `<label>
    <input type="radio" name="${id}" value="${value}"${i === 0 ? ' checked' : ''}>
    ${id === 'palette' ? `<i style="background:linear-gradient(90deg,${PALETTE_STOPS[value]})"></i>` : ''}${name}
  </label>`).join('')}
</div></fieldset>`
const toggle = (id, label, checked = false) => `<label class="switch"><input type="checkbox" id="${id}"${checked ? ' checked' : ''}>${label}</label>`
const slider = (id, label, min, max, step, key, unit) => {
  // 参数取构建产物声明，避免预览默认值和插件分离。
  const prop = '--dsh-rainbow-' + key
  const numeric = css.split(prop + ':')[1]?.split(';')[0]?.trim().replace(unit, '')
  if (!numeric || !Number.isFinite(Number(numeric))) throw new Error('Unknown CSS default: ' + prop)
  return `<label class="slider"><span>${label}</span><output for="${id}"></output>
    <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${numeric}" data-prop="${prop}" data-unit="${unit}">
  </label>`
}

// 与生产挂载顺序一致，保证柔光始终在描边下方。
const layers = '<div class="rs-glow" aria-hidden="true"><div class="rs-glow-band"></div></div><div class="rs-ring" aria-hidden="true"><div class="rs-conic"></div></div>'
const stage = (mode, label) => `<section class="stage ${mode}">
  <h2>${mode === 'dark' ? moon : sun}${label}</h2>
  <div class="card rs-has-ring" data-composer-card>
    <textarea rows="2" aria-label="${label}输入框" placeholder="输入文字，看看聚焦时的边框…" maxlength="200" spellcheck="false"></textarea>
    <div class="status"><span>待机</span><small>0 / 200</small></div>${layers}
  </div>
</section>`

// 各比较项在独立文档中使用同一份 rainbowCss，控制台的调节不影响基准。
const groups = [
  ['柔光', [['关闭', {}], ['开启', { glow: 1 }]]],
  ['配色', Object.entries(names).map(([palette, title]) => [title, { glow: 1, palette }])],
  ['会话状态', Object.entries(states).map(([state, title]) => [title, { glow: 1, state }])],
  ['位置', Object.entries(sides).map(([side, title]) => [title, { glow: 1, side }])],
  ['宽度', [1, 2, 4, 6].map((width) => [width + ' px', { glow: 1, width }])],
]
const comparison = groups.map(([heading, tiles]) => `
  <div class="group">
    <h3>${heading}</h3>
    <div class="tiles">${tiles.map(([title, attrs]) => `<iframe loading="lazy" tabindex="-1" title="${heading} · ${title}" data-config='${JSON.stringify(attrs)}'></iframe>`).join('')}</div>
  </div>`).join('')

const layout = `
:root { color-scheme:light; --bg:#f5f7fc; --paper:#fff; --ink:#21273d; --muted:#626b85; --line:#e8eaf3; --wash:#f1f3fa; --active:#594cce; --hover:#f5f4ff; --dsw-alias-button-info-fill:#4d6bfe; }
:root[data-theme="dark"] { color-scheme:dark; --bg:#131623; --paper:#1e2333; --ink:#f2f4ff; --muted:#aeb7d0; --line:#30364a; --wash:#161b2a; --active:#b6adff; --hover:#2b304b; }
* { box-sizing:border-box; }
body { margin:0; font:14px/1.5 system-ui,-apple-system,"PingFang SC",sans-serif; background:var(--bg); color:var(--ink); }
main { width:min(1072px,92%); margin:0 auto 36px; }
header, .brand, button, nav, .heading, .switch, .playback, .status, .stage h2, .toggles { display:flex; align-items:center; gap:8px; }
header { min-height:72px; gap:16px; }
.brand { margin-right:auto; font-size:18px; gap:9px; font-weight:710; letter-spacing:-.6px; }
button, nav a { padding:7px 16px; cursor:pointer; border:0; color:var(--muted); background:transparent; font:inherit; font-size:13px; font-weight:550; border-radius:10px; text-decoration:none; }
button { padding:9px 12px; background:var(--paper); box-shadow:inset 0 0 0 1px var(--line); }
#theme { padding:10px; }
button:hover, nav a:hover { color:var(--active); }
nav { gap:3px; background:var(--line); padding:4px; border-radius:13px; }
nav [aria-current], .options label:has(:checked) { color:var(--active); background:var(--paper); box-shadow:0 1px 5px #1c294f17; }
:focus-visible, .options label:has(:focus-visible) { outline:3px solid var(--active); outline-offset:3px; }
h1, h2, h3, p { margin:0; }
h1 { font-size:clamp(22px,4vw,30px); letter-spacing:-.6px; }
h2 { font-size:18px; }
p { color:var(--muted); margin:5px 0 21px; }
.heading, .status { justify-content:space-between; }
.stages { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
.stage, form, .matrix { background:var(--paper); border-radius:24px; box-shadow:0 10px 35px #1c294f08; border:1px solid var(--line); }
.stage { padding:22px clamp(18px, 3vw, 36px) 34px; overflow:hidden; }
.stage h2 { font-size:14px; font-weight:600; margin-bottom:20px; }
.dark { background:#151926; color:#c6cbda; border-color:#282e45; --fill:#292e40; --dsw-alias-button-info-fill:#829aff; }
.light { background:#eceff8; color:#646d87; border-color:#e3e7f1; --fill:#fff; }
.card { --rs-radius:22px; border-radius:var(--rs-radius); background:var(--fill); padding:19px 20px 15px; box-shadow:0 5px 16px #0f173512; }
textarea { display:block; color:inherit; font:inherit; font-size:15px; resize:none; padding:0; width:100%; background:none; border:none; }
textarea:focus-visible { outline:none; }
.card:focus-within .status { font-weight:650; }
textarea::placeholder { color:inherit; }
.status { font-size:12px; margin-top:10px; }
.status span { display:flex; align-items:center; gap:7px; }
.status span::before { content:''; width:7px; height:7px; border-radius:50%; background:var(--signal, #5bc6a3); }
[data-rainbow-state="running"] .status { --signal:#7f89ff; }
[data-rainbow-state="attention"] .status { --signal:#f49f26; }
[data-rainbow-state="error"] .status { --signal:#fc7379; }
small { font-size:12px; font-variant-numeric:tabular-nums; }
form { margin:16px 0 28px; padding:22px clamp(16px, 3vw, 28px); display:grid; gap:18px; }
fieldset, legend { border:none; margin:0; padding:0; min-width:0; }
legend, h3 { font-size:14px; font-weight:600; }
legend { margin-bottom:9px; }
.options { display:flex; padding:4px; background:var(--wash); gap:3px; border-radius:12px; }
.options label { position:relative; flex:auto; cursor:pointer; display:grid; text-align:center; align-items:center; padding:7px 10px; border-radius:9px; color:var(--muted); font-size:13px; font-weight:550; }
.options label:hover { color:var(--active); }
.options input { position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; cursor:pointer; }
.palette .options { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); background:none; padding:0; gap:10px; }
.palette label { background:var(--wash); padding:10px; gap:6px; }
.palette label:has(:checked) { background:var(--hover); box-shadow:inset 0 0 0 1.5px var(--active); }
.palette i { display:block; height:9px; border-radius:8px; }
.playback { align-items:end; gap:16px; }
.playback fieldset { flex:1 0 auto; }
#celebrate { color:var(--active); background:var(--hover); height:41px; }
.toggles { flex-wrap:wrap; gap:12px 24px; }
.switch { font-size:13px; cursor:pointer; }
input[type="checkbox"] { margin:0; appearance:none; cursor:pointer; position:relative; width:33px; height:20px; background:#9aa3bc; border-radius:16px; }
input[type="checkbox"]::after { content:''; position:absolute; left:3px; top:3px; width:14px; height:14px; border-radius:50%; background:#fff; }
input[type="checkbox"]:checked { background:#6b5de6; }
input[type="checkbox"]:checked::after { left:16px; }
.sliders { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:24px; padding-top:17px; border-top:1px solid var(--line); }
.slider { font-size:13px; display:grid; grid-template-columns:1fr auto; gap:8px; }
.slider:has(:disabled) { opacity:.52; }
output { color:var(--active); font-variant-numeric:tabular-nums; }
input[type="range"] { grid-column:1 / -1; width:100%; margin:0; cursor:pointer; accent-color:#7566ef; }
.matrix { padding:0 clamp(14px,3vw,28px); }
.group { display:grid; grid-template-columns:96px 1fr; align-items:center; padding:14px 0; }
.group + .group { border-top:1px solid var(--line); }
.tiles { display:flex; min-width:0; flex-wrap:wrap; gap:8px; }
iframe { flex:1 1 calc(25% - 8px); min-width:0; height:86px; border:none; border-radius:14px; }
@media(max-width:860px) {
  .playback { flex-wrap:wrap; }
  .palette .options, .sliders { grid-template-columns:repeat(4,minmax(0,1fr)); }
  .sliders { grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; }
  .group { grid-template-columns:1fr; gap:10px; }
  iframe { flex-basis:calc(33.33% - 8px); }
}
@media(max-width:650px) {
  header { gap:8px; min-height:64px; }
  nav a { padding:7px 9px; }
  .brand { font-size:0; gap:0; }
  .stages { grid-template-columns:1fr; gap:10px; }
  .stage { padding:13px 20px 21px; }
  .stage h2 { margin-bottom:11px; }
  .card { padding:14px 18px; }
  .palette .options { gap:6px; }
  .palette label { padding:8px 4px; font-size:12px; }
  .sliders { grid-template-columns:repeat(2,minmax(0,1fr)); }
  iframe { flex-basis:calc(50% - 8px); }
  .playback fieldset { flex:1 0 100%; }
  .options label { padding-inline:4px; }
  .toggles { gap:12px; }
  .switch { gap:5px; }
  #celebrate { justify-content:center; width:100%; }
}
@media(max-width:370px) {
  .palette .options { grid-template-columns:repeat(3,minmax(0,1fr)); }
  nav a { padding:6px 4px; font-size:12px; }
  iframe { flex-basis:100%; }
}
`

const page = `<!doctype html>
<html lang="zh-CN" data-rainbow-glow="1">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>边框柔光 · 虹语 RainbowSpeak</title>
<style id="rainbow">${css}</style>
<style>${layout}</style>
</head>
<body>
<main>
  <header>
    <div class="brand">${logo}RainbowSpeak</div>
    <nav aria-label="预览">
      <a href="pet-states.html">表情图鉴</a>
      <a href="pet-client-sim.html">互动体验</a>
      <a href="glow.html" aria-current="page">边框柔光</a>
    </nav>
    <button id="theme" type="button" aria-label="切换深色">${moon}</button>
  </header>
  <div class="heading">
    <h1>边框柔光</h1>
    <button type="reset" form="controls">${icon('M3 4v6h6M3 10a9 9 0 1 1 2 8')}重置</button>
  </div>
  <p>对比深浅背景下的虹彩边框。两边的文字同步显示，仅供本地预览。</p>
  <div class="stages">${stage('light','浅色')}${stage('dark','深色')}</div>
  <form id="controls">
    ${options('palette','配色', names)}
    <div class="playback">
      ${options('side','位置', sides)}
      ${options('state','会话状态', states)}
      <button type="button" id="celebrate">${icon('m10 3 2.3 6.7L19 12l-6.7 2.3L10 21l-2.3-6.7L1 12l6.7-2.3zM19 2v6m-3-3h6')}预览庆祝</button>
    </div>
    <div class="toggles">${toggle('glow','柔光外溢',true)}${toggle('breathe','呼吸明暗')}${toggle('reverse','反向流动')}</div>
    <div class="sliders">
      ${slider('width', '线宽', 1, 6, 1, 'width', 'px')}
      ${slider('period', '每圈用时', 1, 10, 1, 'period', 's')}
      ${slider('extent', '外扩距离', 4, 40, 1, 'glow-extent', 'px')}
      ${slider('blur', '模糊半径', 0, 20, 0.5, 'glow-blur', 'px')}
      ${slider('opacity', '柔光强度', 0.05, 1, 0.05, 'glow-opacity', '')}
    </div>
  </form>
  <h2>效果对照</h2>
  <p>每组只改变一项参数，方便比较细微差别。</p>
  <section class="matrix" aria-label="独立对照组">${comparison}</section>
</main>

<script>
const root = document.documentElement
const form = document.getElementById('controls')
const fields = form.elements
const theme = document.getElementById('theme')
theme.onclick = () => {
  const dark = root.dataset.theme !== 'dark'
  root.dataset.theme = dark ? 'dark' : 'light'
  theme.setAttribute('aria-label', dark ? '切换浅色' : '切换深色')
  theme.innerHTML = dark ? '${sun}' : '${moon}'
}
const editors = document.querySelectorAll('textarea')
editors.forEach(editor => editor.oninput = () => {
  for (const target of editors) {
    if (target !== editor) target.value = editor.value
    target.parentElement.querySelector('small').textContent = editor.value.length + ' / 200'
  }
})

let celebration
function render() {
  clearTimeout(celebration)
  delete root.dataset.rainbowCelebrate
  const state = fields.state.value
  root.dataset.rainbowPalette = fields.palette.value
  root.dataset.rainbowSide = fields.side.value
  root.dataset.rainbowState = state
  root.toggleAttribute('data-rainbow-breathe', fields.breathe.checked)
  root.toggleAttribute('data-rainbow-glow', fields.glow.checked)
  root.style.setProperty('--dsh-rainbow-direction', fields.reverse.checked ? 'reverse' : 'normal')
  document.querySelectorAll('.status span').forEach(label => label.textContent = ${JSON.stringify(states)}[state])
  for (const input of form.querySelectorAll('[type=range]')) {
    const {prop, unit} = input.dataset
    root.style.setProperty(prop, input.value + unit)
    const activeSpeed = input.id === 'period' && state !== 'idle'
    input.disabled = activeSpeed || (prop.includes('glow') && !fields.glow.checked)
    const value = activeSpeed
      ? getComputedStyle(document.querySelector('.card')).getPropertyValue('--rs-period')
      : unit ? input.value + unit : Math.round(input.value * 100) + '%'
    input.parentElement.querySelector('output').value = value
  }
}
form.oninput = render
form.onreset = () => queueMicrotask(render)
fields.celebrate.onclick = () => {
  render()
  void document.querySelector('.rs-ring').offsetWidth
  root.dataset.rainbowState = 'idle'
  root.dataset.rainbowCelebrate = '1'
  document.querySelectorAll('.status span').forEach(label => label.textContent = '已完成')
  celebration = setTimeout(render, 900)
}
render()

// 复用同一份样式，基准卡片用独立文档隔离 html 偏好。
const sheet = document.getElementById('rainbow').textContent
for (const tile of document.querySelectorAll('iframe')) {
  const {width, ...prefs} = JSON.parse(tile.dataset.config)
  const attrs = Object.entries(prefs).map(([k,v]) => 'data-rainbow-' + k + '="' + v + '"').join(' ')
  tile.srcdoc = '<!doctype html><html lang="zh-CN" ' + attrs + '><head><style>' + sheet +
    'body{margin:0;background:#151926;display:grid;place-items:center;min-height:100vh;color:#dee2f1;font:13px system-ui,sans-serif}' +
    '.sample{--rs-radius:14px;border-radius:var(--rs-radius);width:calc(100% - 36px);text-align:center;line-height:48px;background:#292e40;' +
    (width ? '--dsh-rainbow-width:' + width + 'px;' : '') +
    '}</style></head><body><div data-composer-card class="sample rs-has-ring">' + tile.title.split(' · ')[1] +
    '${layers}</div></body></html>'
}
</script>
</body>
</html>
`

mkdirSync(outDir, { recursive:true })
writeFileSync(outPath, page)
console.log(`wrote ${outPath} (${(page.length / 1024).toFixed(1)} KiB)`)
