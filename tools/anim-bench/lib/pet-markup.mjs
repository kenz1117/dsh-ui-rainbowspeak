/**
 * 预览页与实测台共用真实的角色组件。使用已链接宿主的 React 和渲染器，
 * 保证 hooks 与 react-dom 来自同一份依赖。CSS 按原文内联，类名保持原样。
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

const host = createRequire(import.meta.resolve('@deepseek-ai/dsh-client-ui-primitives/package.json'))
const { createElement } = host('react')
const { renderToStaticMarkup } = host('react-dom/server')
const classes = new Proxy({}, { get: (_, name) => name })

function loadPetBody() {
  const source = readFileSync(new URL('../../../src/client/pet-art.tsx', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    fileName: 'pet-art.tsx',
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
    },
  })
  const exports = {}
  const require = (name) => name.endsWith('.module.css') ? { default: classes } : host(name)
  new Function('exports', 'require', outputText)(exports, require)
  return exports.PetBody
}

const PetBody = loadPetBody()

export function petMarkup({ ball = 'red', state = 'resting', label = '小虹', reference = false } = {}) {
  const art = renderToStaticMarkup(createElement(PetBody, { ball }))
  // 冻结版本没有 swing / squash 两层。
  const body = reference ? art : `<span class="swing"><span class="squash">${art}</span></span>`
  return `<div class="pet" data-state="${state}" data-ball="${ball}" data-dragging="false" data-remote="connected" data-motion="full">
  <button type="button" class="hit" aria-label="${label}">
    <span class="motion">${body}</span>
    <span class="shock"></span>
    <span class="sparkles" aria-hidden="true"><span class="sparkle">✦</span><span class="sparkle">✧</span><span class="sparkle">✦</span></span>
    <span class="zzz" aria-hidden="true">z z</span>
  </button>
  <span class="shadow"></span>
</div>`
}
