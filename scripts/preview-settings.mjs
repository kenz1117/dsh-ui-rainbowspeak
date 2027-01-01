#!/usr/bin/env node
/** 离线预览真实的设置页和悬浮桌宠。只模拟宿主注入，不连接会话服务。 */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { transform } from 'lightningcss'
import ts from 'typescript'

const project = fileURLToPath(new URL('..', import.meta.url))
const primitives = import.meta.resolve('@deepseek-ai/dsh-client-ui-primitives/package.json')
const host = createRequire(primitives)
const source = join(dirname(fileURLToPath(primitives)), 'src')
const read = path => readFileSync(path, 'utf8')
const umd = name => read(join(dirname(host.resolve(name + '/package.json')), 'umd', name + '.production.min.js'))
const filename = join(source, 'Switch.module.css')
const css = transform({ filename, code: readFileSync(filename), cssModules: true })
const classes = Object.fromEntries(Object.entries(css.exports).map(([k, v]) => [k, v.name]))
const component = ts.transpileModule(read(join(source, 'Switch.tsx')), {
  fileName: 'Switch.tsx', compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS },
}).outputText
const output = join(project, 'preview/settings.html')
writeFileSync(output, `<!doctype html><html lang="zh-CN">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>虹语 · RainbowSpeak</title><link rel="icon" href="data:,">
<style>
${css.code}
:root{color-scheme:light dark}
*, *::before, *::after {corner-shape:superellipse(1.5)}
body{min-height:100vh;box-sizing:border-box;font:14px system-ui,-apple-system,"PingFang SC",sans-serif;margin:0;padding:24px;color:light-dark(#21253d,#f5f6ff);background:light-dark(#f3f5fb,#11121b)}
main{max-width:560px;margin:auto}
header{display:flex;align-items:center;gap:10px;margin-bottom:16px}
b{font-size:18px;flex:1}
header button{cursor:pointer;background:transparent;color:inherit;border:1px solid light-dark(#d9dbe6,#49495d);border-radius:10px;padding:7px 12px}
#settings{padding:22px;border-radius:24px;box-shadow:0 9px 36px #26285d0c;background:light-dark(white,#222330)}
@media(max-width:540px){body{padding:10px 10px 158px}#settings{padding:12px}b{font-size:15px}}
</style>
<main><header><b id="title"></b><button id="lang">English</button><button id="theme"></button></header>
<div id="settings"></div></main><div id="overlay"></div>
<script>${umd('react')}</script><script>${umd('react-dom')}</script>
<script>
const primitives={}
;(function(exports,require){${component}
})(primitives, key => ({default:key==='clsx'?(...args)=>args.filter(Boolean).join(' '):${JSON.stringify(classes)}}))
const jsx = (type, props, key) => React.createElement(type, key === undefined ? props : {...props,key})
const modules = {react:React, 'react/jsx-runtime':{jsx, jsxs:jsx, Fragment:React.Fragment}, '@deepseek-ai/dsh-client-ui-primitives':primitives}
let client, dictionary
window.__ModuleLoader__ = { load: plugin => {client=plugin.factory(name=>modules[name])} }
</script>
<script>${read(join(project,'lib/client.js')).replaceAll('</script', '<\\/script')}</script>
<script>
const get = id=>document.getElementById(id)
const language = new Set(), slots={}
const lang=get('lang'), theme=get('theme')
let en=false, dark=matchMedia('(prefers-color-scheme:dark)').matches
const t=key=>dictionary[en?'en':'zh'][key]
client.apply({
  effect:fn=>fn(), inject:()=>{},
  locale:{register:(name,d)=>{dictionary=d},bind:()=>t,subscribe:fn=>language.add(fn)},
  slots:{inject:(key,fn)=>fn(),register:({name},component)=>{slots[name]=component}}
})
const settings=ReactDOM.createRoot(get('settings')), overlay=ReactDOM.createRoot(get('overlay'))
const statuses=new Map(), useSessionStatus=fn=>fn(statuses)
function render(){
  document.documentElement.lang=en?'en':'zh-CN'
  document.documentElement.style.colorScheme=dark?'dark':'light'
  lang.textContent=en?'中文':'English'
  theme.textContent=dark?(en?'Light':'浅色'):(en?'Dark':'深色')
  get('title').textContent=en?'Settings preview':'虹语设置预览'
  settings.render(jsx(slots['settings.section'],{t}))
  overlay.render(jsx(slots['shell.overlay'],{useSessionStatus}))
}
lang.onclick=()=>{en=!en;language.forEach(fn=>fn());render()}
theme.onclick=()=>{dark=!dark;render()}
render()
</script></html>`)
console.log(output)
