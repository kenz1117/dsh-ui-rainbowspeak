/**
 * 配色方案色标：设置面板预览色块与注入样式表共用的单一来源。
 * 首尾同色闭合，保证锥形渐变环无缝。相邻颜色之间留出足够的过渡，
 * 确保在 1px 的浅色描边和深色背景上都能分辨。
 * @module @kenz1117/dsh-ui-rainbowspeak/client/palettes
 */

/** 每种配色方案的 conic-gradient 色标串（直接拼进 background）。 */
export const PALETTE_STOPS: Readonly<Record<string, string>> = {
  rainbow: '#618bff, #9876ff, #df79ee, #ff779f, #ff925d, #ffc35c, #9fd96b, #43d6a4, #33c9df, #618bff',
  aurora: '#607bf6, #44afef, #22cdbc, #70e7b4, #39cfbc, #419ddf, #987bed, #607bf6',
  sunset: '#8c68ee, #d36bc5, #fa6f91, #ff8a61, #ffbe68, #ff9067, #ef689a, #8c68ee',
  peach: '#fb8f9a, #ffb387, #ffcd99, #ffa49a, #f67fa9, #de8bd1, #fb8f9a',
  ocean: '#486bea, #348fec, #19bde0, #53d9d6, #37b2f7, #6787fc, #486bea',
  // 青色高光两侧用蓝紫衔接，避免青色和品红直接插值时出现灰带。
  cyberpunk: '#29e5f6, #4d99ff 14%, #9257ff 29%, #ed4ddb 44%, #ff527e 54%, #cf58ff 66%, #647aff 77%, #29e5f6 89%, #abfaff 94%, #29e5f6',
  // 独立预览没有宿主令牌时，使用同一套品牌蓝。
  theme: 'var(--dsw-alias-button-info-fill, #4d6bfe), color-mix(in srgb, var(--dsw-alias-button-info-fill, #4d6bfe) 58%, #31c9ff), color-mix(in srgb, var(--dsw-alias-button-info-fill, #4d6bfe) 66%, white), color-mix(in srgb, var(--dsw-alias-button-info-fill, #4d6bfe) 72%, #9864ff), var(--dsw-alias-button-info-fill, #4d6bfe)',
}
