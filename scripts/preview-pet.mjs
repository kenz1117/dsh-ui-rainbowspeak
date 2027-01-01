#!/usr/bin/env node
/** 离线桌宠图鉴与互动预览。形象直接从生产组件渲染，复用动画实测台的标记。 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { petMarkup } from '../tools/anim-bench/lib/pet-markup.mjs'
import { PET_BASE_SIZE } from '../src/client/preferences.ts'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const cssPath = args[0] ?? join(repoRoot, 'src/client/pet.module.css')
const outPath = args[1] ?? join(repoRoot, 'preview/pet-states.html')
const reference = process.argv.includes('--reference')
const css = readFileSync(cssPath, 'utf8')

const balls = [
  ['red', '红红', '傲娇', '#ff7962'],
  ['yellow', '黄黄', '慵懒', '#ffbf37'],
  ['pink', '粉粉', '憨萌', '#fc90b9'],
  ['blue', '蓝蓝', '理性', '#6da4f7'],
  ['green', '绿绿', '急性子', '#51c391'],
]
const states = [
  ['resting', '待机', 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 14q4 5 8 0M9 9v1m6-1v1'],
  ['working', '工作', 'M13 2 4 14h7l-1 8 10-13h-8z'],
  ['waiting', '等你', 'M6 3h12M6 21h12M7 3v2c0 4 3 5 5 7-2 2-5 3-5 7v2m10 0v-2c0-4-3-5-5-7 2-2 5-3 5-7V3'],
  ['celebrating', '庆祝', 'm10 3 2.3 6.7L19 12l-6.7 2.3L10 21l-2.3-6.7L1 12l6.7-2.3zM19 2v6m-3-3h6'],
  ['error', '出错', 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7.5v6m0 3v.2'],
  ['sleeping', '打盹', 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM17 3v6m-3-3h6'],
]

const icon = (path) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
const logo = `<svg viewBox="0 0 38 30" width="36" height="30" fill="none" stroke-width="4" stroke-linecap="round" aria-hidden="true">
  <path d="M3 23a16 16 0 0 1 32 0" stroke="#8972ff"/>
  <path d="M9 23a10 10 0 0 1 20 0" stroke="#ff8093"/>
  <path d="M15 23a4 4 0 0 1 8 0" stroke="#ffbe45"/>
</svg>`
const tabs = states.map(([value, label]) => `<button type="button" data-mood="${value}" aria-pressed="${value === 'resting'}">${label}</button>`).join('')
const reactions = [['pat', '摸摸'], ['dizzy', '转晕'], ['startle', '惊醒'], ['hum', '哼歌']]
const matrix = `<div class="matrix panel">
  <div class="head line" aria-hidden="true"><span>角色</span>${states.map(([, label, path]) => `<span>${icon(path)}${label}</span>`).join('')}</div>
  ${balls.map(([ball, name, kind, color]) => `
  <section class="line">
    <h2 style="--coat:${color}">${name}<small>${kind}</small></h2>
    ${states.map(([state, label]) => `<figure>
      <div class="stage">${petMarkup({ state, ball, label: name + ' · ' + label, reference })}</div>
      <figcaption>${label}</figcaption></figure>`).join('\n')}
  </section>`).join('\n')}
</div>
<dialog aria-labelledby="name">
  <div class="title"><h2 id="name"></h2><button class="tool" id="close" aria-label="关闭">${icon('M6 6l12 12M6 18 18 6')}</button></div>
  <div class="stage zoom"></div>
  <div class="tabs" role="group" aria-label="会话状态">${tabs}</div>
  <div class="reactions" role="group" aria-label="互动动作">
    ${reactions.map(([value, label]) => `<button type="button" data-action="${value}">${label}</button>`).join('')}
  </div>
</dialog>`

function sample(ball, label, scale = 1) {
  return `<figure><div class="stage" style="--size:${Math.round(PET_BASE_SIZE * scale)}px">${petMarkup({ ball, label })}</div><figcaption>${label}</figcaption></figure>`
}
const simulation = `
<section class="panel playground">
  <div class="title"><h2>指针跟随</h2><div class="tabs" role="group" aria-label="会话状态">${tabs}</div></div>
  <div class="samples sim-host">${balls.map(([ball, name]) => sample(ball, name)).join('\n')}</div>
</section>
<section class="panel playground">
  <div class="title"><h2>尺寸对比</h2><span>蓝蓝 · 理性</span></div>
  <div class="samples sim-host sizes">${[0.7, 1, 1.4].map((scale) => sample('blue', scale + '×', scale)).join('\n')}</div>
</section>`

const layout = `
:root { color-scheme: light; --bg:#f5f7fc; --paper:#fff; --ink:#21273d; --muted:#626b85; --line:#e8eaf3; --wash:#f1f3fa; --active:#594cce; --hover:#f5f4ff; }
:root[data-theme="dark"] { color-scheme:dark; --bg:#131623; --paper:#1e2333; --ink:#f2f4ff; --muted:#aeb7d0; --line:#30364a; --wash:#161b2a; --active:#b6adff; --hover:#2b304b; }
body { margin:0; font:14px/1.5 system-ui, -apple-system, "PingFang SC", sans-serif; background:var(--bg); color:var(--ink); }
main { width:min(1072px,92%); margin:0 auto 36px; }
header, .brand, .title, .tool, .head span, .tabs { display:flex; align-items:center; }
header { min-height:72px; gap:16px; }
.brand { margin-right:auto; font-size:18px; gap:9px; font-weight:710; letter-spacing:-.6px; }
.tool, .tabs button, .tabs a { padding:7px 16px; cursor:pointer; border:0; color:var(--muted); background:transparent; font:inherit; font-size:13px; font-weight:550; border-radius:10px; text-decoration:none; }
.tool { justify-content:center; padding:10px; background:var(--paper); box-shadow:inset 0 0 0 1px var(--line); }
.tool:hover, .tabs :is(a,button):hover { color:var(--active); }
.tabs { gap:3px; background:var(--wash); padding:4px; border-radius:13px; }
header .tabs { background:var(--line); }
.tabs [aria-current], .tabs [aria-pressed="true"] { color:var(--active); background:var(--paper); box-shadow:0 1px 5px #1c294f17; }
:focus-visible { outline:3px solid var(--active); outline-offset:3px; }
h1, h2, p, figure { margin:0; }
h1 { font-size:clamp(22px,4vw,30px); letter-spacing:-.6px; }
p { color:var(--muted); margin:5px 0 21px; }
h2 { font-size:17px; }
.title { justify-content:space-between; gap:14px; flex-wrap:wrap; }
.panel, dialog { background:var(--paper); border-radius:24px; box-shadow:0 10px 35px #1c294f08; border:1px solid var(--line); }
.line { display:grid; grid-template-columns:1fr repeat(6,1.1fr); align-items:center; padding:6px 14px; }
.line + .line { border-top:1px solid var(--line); }
.line h2, .head span:first-child { padding-left:clamp(12px,3vw,34px); }
.line h2 { position:relative; font-size:16px; }
.line h2::before { content:''; position:absolute; width:4px; height:38px; top:5px; left:calc(clamp(12px,3vw,34px) - 14px); background:var(--coat); border-radius:4px; }
small { display:block; font-weight:400; color:var(--muted); margin-top:3px; font-size:12px; }
.head { padding-block:14px; font-weight:560; font-size:14px; color:var(--muted); }
.head span { justify-content:center; gap:7px; }
.head span:first-child { justify-content:flex-start; }
.head svg { color:var(--active); }
figure { text-align:center; border-radius:16px; }
.matrix figure { padding:3px 0; }
.matrix figure:has(.hit:is(:hover,:focus-visible)) { background:var(--hover); }
.matrix .hit { cursor:zoom-in !important; }
.stage { --size:clamp(78px,10vw,100px); width:var(--size); aspect-ratio:1; position:relative; margin:auto; }
.stage .pet { position:absolute; inset:0; width:100% !important; height:100% !important; }
figcaption { font-size:13px; color:var(--muted); margin-top:12px; }
.matrix figcaption { display:none; }
dialog { color:var(--ink); width:min(430px,80%); padding:22px; }
dialog::backdrop { background:#11182f66; backdrop-filter:blur(5px); }
.zoom { --size:min(234px,58vw,38vh); margin:20px auto 38px; }
.reactions { display:flex; gap:6px; margin-top:14px; }
.reactions button { flex:1; border-radius:10px; color:var(--active); font:inherit; font-size:13px; background:var(--paper); border:1px solid var(--line); padding:7px 4px; cursor:pointer; }
.reactions button:hover { background:var(--hover); }
.tabs button { padding-inline:12px; flex:1; white-space:nowrap; }
.playground { padding:26px 32px; margin-bottom:20px; }
.playground .title span { color:var(--muted); font-size:13px; }
.samples { margin:32px auto 14px; display:flex; justify-content:space-around; align-items:end; gap:20px; flex-wrap:wrap; }
.samples figure { width:130px; }
.sizes figure { width:158px; }
.sim-host button { background:#fff; border:1px solid #e5e7eb; border-radius:16px; box-shadow:0 2px 10px #0002; }
.sim-host button span { border-radius:10px; }
:where(.sim-host) *, :where(.sim-host) *::before, :where(.sim-host) *::after { corner-shape:superellipse(1.5); }
.sim-host .hit, .zoom .hit { cursor:pointer !important; }
@media(max-width:740px) {
  header { min-height:64px; gap:8px; }
  .brand { gap:6px; font-size:15px; }
  .brand svg { width:28px; }
  .tabs a { padding:6px 10px; font-size:13px; }
  .line { grid-template-columns:repeat(3,1fr); gap:10px 0; padding:18px 10px; }
  .head { display:none; }
  .line h2 { grid-column:1/-1; padding-left:21px; }
  .line h2::before { height:18px; left:11px; top:3px; }
  small { display:inline; margin-left:7px; }
  .stage { --size:min(23vw,108px); }
  .zoom { --size:min(226px,60vw,38vh); }
  .matrix figcaption { display:block; margin-top:4px; font-size:12px; }
  .playground { padding:20px 14px; }
  .samples { gap:18px 8px; margin-block:20px 6px; }
  .samples figure { width:112px; }
  .sizes figure { width:auto; }
}
@media(max-width:545px) {
  .playground .tabs, dialog .tabs { display:grid; grid-template-columns:repeat(3,1fr); width:100%; box-sizing:border-box; }
}
@media(max-width:420px) {
  .brand { font-size:0; }
  .brand svg { width:34px; }
}
`

/** 两页共享行为。图鉴与放大预览相互独立。 */
const interactions = `
const finishes = document.querySelectorAll('#finish button')
for (const button of finishes) button.onclick = () => {
  document.documentElement.dataset.petFinish = button.dataset.finish
  for (const option of finishes) option.setAttribute('aria-pressed', String(button === option))
}
const theme = document.getElementById('theme')
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  theme.innerHTML = dark ? '${icon('M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z')}' : '${icon(states.at(-1)[2])}'
  theme.setAttribute('aria-label', dark ? '切换浅色' : '切换深色')
  document.querySelectorAll('nav a').forEach(link => { link.search = dark ? 'dark' : 'light' })
}
const query = new URLSearchParams(location.search)
setTheme(query.has('dark') || (!query.has('light') && matchMedia('(prefers-color-scheme: dark)').matches))
theme.onclick = () => setTheme(document.documentElement.dataset.theme !== 'dark')

const modal = document.querySelector('dialog')
const zoom = document.querySelector('.zoom')
const moodButtons = document.querySelectorAll('[data-mood]')
const actionButtons = document.querySelectorAll('[data-action]')
function clearReaction(pet) {
  for (const button of actionButtons) delete pet.dataset[button.dataset.action]
}
function changeMood(value) {
  for (const el of moodButtons) el.setAttribute('aria-pressed', String(el.dataset.mood === value))
  for (const pet of document.querySelectorAll('.samples .pet, .zoom .pet')) {
    clearReaction(pet)
    pet.dataset.state = value
  }
}
for (const el of moodButtons) el.onclick = () => changeMood(el.dataset.mood)
if (modal) {
  let reactionTimer
  for (const button of actionButtons) button.onclick = () => {
    const pet = zoom.querySelector('.pet')
    clearTimeout(reactionTimer)
    changeMood('resting')
    // 同一按钮连点也要从动画起点重播。
    void pet.offsetWidth
    pet.dataset[button.dataset.action] = 'true'
    reactionTimer = setTimeout(() => clearReaction(pet), 1850)
  }
  document.querySelector('.matrix').addEventListener('click', event => {
    const pet = event.target.closest('.pet')
    if (!pet) return
    document.getElementById('name').textContent = pet.closest('section').querySelector('h2').firstChild.textContent
    zoom.replaceChildren(document.getElementById('portrait-' + pet.dataset.ball).content.cloneNode(true))
    changeMood(pet.dataset.state)
    modal.showModal()
  })
  document.getElementById('close').onclick = () => modal.close()
  modal.addEventListener('click', e => {
    if (e.target !== modal) return
    const bounds = modal.getBoundingClientRect()
    if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) modal.close()
  })
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const gain = { blue: 0.3, green: 0.5 }
let frame = 0
let pointer = null
function track() {
  frame = 0
  if (reduced.matches || (modal && !modal.open)) return
  for (const pet of document.querySelectorAll('.samples .pet, .zoom .pet')) {
    const rect = pet.getBoundingClientRect()
    const dx = pointer.clientX - rect.left - rect.width / 2
    const dy = pointer.clientY - rect.top - rect.height / 2
    const factor = (gain[pet.dataset.ball] ?? 1) * Math.min(1, rect.width * .05 / (Math.hypot(dx,dy) || 1))
    const x = dx * factor, y = dy * factor
    for (const pupil of pet.querySelectorAll('.pupil, .glint, .glintDot')) {
      pupil.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)'
    }
    const swing = pet.querySelector('.swing')
    if (swing) swing.style.transform = 'rotate(' + x * .22 + 'deg)'
  }
}
window.addEventListener('pointermove', e => {
  if (modal && !modal.open) return
  pointer = e
  if (!frame) frame = requestAnimationFrame(track)
})
document.addEventListener('click', e => {
  const pet = e.target.closest('.samples .pet, .zoom .pet')
  if (!pet || reduced.matches) return
  const squash = pet.querySelector('.squash')
  if (!squash) return
  squash.animate([
    { transform: 'scale(1.16, 0.86)' },
    { transform: 'scale(0.95, 1.06)', offset: 0.38 },
    { transform: 'scale(1.03, 0.975)', offset: 0.58 },
    { transform: 'scale(0.988, 1.01)', offset: 0.74 },
    { transform: 'scale(1.008, 0.995)', offset: 0.87 },
    { transform: 'scale(1, 1)' }
  ], { duration: 560, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' })
})
`

function writePage(file, sim) {
  const title = sim ? '和吧唧球互动' : '小虹的吧唧球图鉴'
  const intro = sim ? '移动指针，让它们看向你。轻点一下，试试弹跳手感。' : '点开任意表情，近距离看看它的动作。'
  const portraits = sim ? '' : balls.map(([ball, name]) =>
    `<template id="portrait-${ball}">${petMarkup({ ball, label: name, reference })}</template>`,
  ).join('\n')
  const page = `<!doctype html>
<html lang="zh-CN" data-pet-finish="luminous">
<head>
<link rel="icon" href="data:,">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · 虹语 RainbowSpeak</title>
<style>
${css}
${layout}
</style>
</head>
<body>
<main>
  <header>
    <div class="brand">${logo}RainbowSpeak</div>
    <nav class="tabs" aria-label="桌宠预览">
      <a href="pet-states.html"${sim ? '' : ' aria-current="page"'}>表情图鉴</a>
      <a href="pet-client-sim.html"${sim ? ' aria-current="page"' : ''}>互动体验</a>
    </nav>
    <button class="tool" id="theme" type="button" aria-label="切换深色"></button>
  </header>
  <div class="title">
    <h1>${title}</h1>
    <div class="tabs" id="finish" role="group" aria-label="球面光晕">
      <button data-finish="flat" aria-pressed="false">原色</button>
      <button data-finish="soft" aria-pressed="false">柔光</button>
      <button data-finish="luminous" aria-pressed="true">晶亮</button>
    </div>
  </div>
  <p>${intro}</p>
  ${sim ? simulation : matrix}
  ${portraits}
</main>
<script>
${interactions}
</script>
</body>
</html>
`
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, page.replace(/[ \t]+$/gm, ''))
  console.log(`preview written: ${file}`)
}

writePage(outPath, false)
if (!process.argv.includes('--no-sim')) writePage(join(dirname(outPath), 'pet-client-sim.html'), true)
