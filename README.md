<div align="center">

# 虹语 RainbowSpeak

为 DeepSeek Harness 的聊天输入框加一圈彩虹，再选一颗五月天吧唧球陪你工作。

[![npm](https://img.shields.io/npm/v/@kenz1117/dsh-ui-rainbowspeak?logo=npm)](https://www.npmjs.com/package/@kenz1117/dsh-ui-rainbowspeak)
[![GitHub stars](https://img.shields.io/github/stars/kenz1117/dsh-ui-rainbowspeak?logo=github)](https://github.com/kenz1117/dsh-ui-rainbowspeak/stargazers)
[![MIT](https://img.shields.io/github/license/kenz1117/dsh-ui-rainbowspeak)](LICENSE)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

**中文** · [English](README.en.md) · [v0.7.0 更新说明](https://github.com/kenz1117/dsh-ui-rainbowspeak/releases/tag/v0.7.0)

![浅色预览里红红陪你待机，深色预览里蓝蓝和琥珀色边框提醒你确认](assets/preview-zh.png)

</div>

输入框的彩虹转得更快时，当前会话正在工作。边框变成琥珀色、小虹头上冒出问号时，轮到你确认或回答问题了。

**v0.7.0** 修复了部分 DSH 主题下球外出现圆角方框的问题。五颗球保留了原来的配色和五官，新版可以调节球面光晕，也能在设置里直接预览六种表情。

## 安装与升级

**桌面版**可以在应用的「插件」页用包名 `@kenz1117/dsh-ui-rainbowspeak` 安装或更新。升级后重启 DSH，再打开 **设置 → 彩虹边框**。

**命令行**需要安装 pnpm。下面以 `web` 为例，请换成你启动 DSH 时用的 profile 名称，按需选择一条命令。

```sh
# 首次安装
dsh plugin --profile web add @kenz1117/dsh-ui-rainbowspeak

# 升级已有插件
dsh plugin --profile web update @kenz1117/dsh-ui-rainbowspeak --latest
```

启用热重载时，首次安装可即时生效。升级已有插件后请重启对应的 DSH 进程。

## 选一颗五月天吧唧球

在 **设置 → 彩虹边框 → 桌面宠物** 里换角色。红红一脸严肃，黄黄总是半垂着眼，粉粉眨着蓝色大眼睛，蓝蓝打盹也戴着黄框眼镜，绿绿则会斗眼。会话状态改变时，每颗球都用自己的表情回应。

<p align="center">
  <img src="assets/09-pet-glow.png" width="640" alt="红红、黄黄、粉粉、蓝蓝和绿绿在浅色与深色背景下的晶亮效果">
</p>

| 球面光晕 | 效果 |
| --- | --- |
| 原色 | 纯色平涂，保留原画的色彩 |
| 柔光 | 球面有轻微明暗，边缘带一点白光 |
| 晶亮（默认） | 反光更明显，贴着球边的白光在 3 像素内淡出 |

偏好会自动保存在本机。**重置桌宠**会恢复默认角色、光晕、大小、动画、关注范围和位置。拖动过小虹后，点 **回到右下角** 可以只恢复位置。

<details>
<summary>查看桌宠设置和六种状态的预览入口</summary>

在设置页顶部的下拉菜单切换「待机」「工作中」「等你确认」「已完成」「出错」「打盹」。预览只改变示例画面，不会触发真实会话。

<img src="assets/02-settings-rainbow.png" width="680" alt="桌面宠物设置页，已选黄黄和晶亮光晕">

</details>

### 和小虹互动

| 操作 | 反应 |
| --- | --- |
| 移动指针 | 小虹的目光跟着你，身体也会微微侧倾 |
| 轻点、连点、长按 | 轻点会回弹，连点会转晕，长按能摸摸它 |
| 拖动后松手 | 小虹轻轻落地，记住新位置 |
| 右键点小虹 | 快速换角色、调整大小和关注范围，或暂时隐藏它 |

键盘操作时，先让小虹获得焦点，再按 `Shift+F10` 或 `↓` 打开菜单。用方向键移动，按 `Enter` 选择，按 `Esc` 关闭。隐藏后可在「桌面宠物」页重新打开「五月天吧唧球」旁的开关。

桌宠大小可调到 **0.6–1.6 倍**。动画强度可选「活泼」「轻柔」「关」。关闭动画后表情仍会变化，系统的「减少动态效果」设置优先。

<details>
<summary>展开五颗球的 30 个表情与尺寸对比</summary>

![五个角色各自的待机、工作、等待、庆祝、出错和打盹表情](assets/07-pet-states.png)

![模拟宿主样式下的指针跟随与蓝蓝的三档尺寸对比](assets/08-pet-live.png)

</details>

## 看懂彩虹边框

边框只跟随**当前会话**。小虹默认关注**全部会话**，所以即便当前输入框还在显示彩虹，它也可能在提醒你处理另一个会话。希望两者只关注同一处时，把 **桌面宠物 → 关注范围** 改成「当前会话」。

| 当前会话 | 输入框边框 |
| --- | --- |
| 待机 | 按设定的速度流动，聚焦时变亮 |
| 工作中 | 加快流动 |
| 等待审批或回答 | 琥珀色缓慢闪动 |
| 发送失败或运行出错 | 红色快速闪动 |
| 从运行回到空闲 | 短暂闪亮一次 |

在「彩虹边框」页，流动周期可设为 **1–10 秒/圈**，宽度可设为 **1–6 像素**。可显示四边、仅顶边或仅底边，也可开启反向流动和呼吸效果。**柔光**开关控制输入框外沿的光晕，默认关闭。调整它或点击 **重置边框** 都不会改变桌宠。

七种配色包括彩虹、极光、日落、蜜桃、海洋、霓虹和随主题。选择「随主题」时，边框颜色会跟着 DSH 的品牌色变化。

<details>
<summary>查看配色示例</summary>

| 霓虹 | 极光 | 日落 |
| --- | --- | --- |
| ![霓虹](assets/03-cyberpunk-dark.png) | ![极光](assets/04-aurora-dark.png) | ![日落](assets/05-sunset-dark.png) |

![浅色模式下随主题变化的输入框边框](assets/06-theme-follow-light.png)

</details>

## 会话数据与兼容性

小虹通过宿主的只读事件流判断回合结果。事件流只包含会话标识、回合序号、结束原因等元数据，不包含聊天正文、历史记录或审批内容。回合被取消时，小虹不会庆祝。宿主缺少 Typert 或客户端 Remote 支持时，小虹仍能显示工作和等待状态。

插件要求 DSH `>=0.1.2-alpha.1`，界面随宿主切换中英文。边框和桌宠可分别关闭。

## 本地预览与开发

下载或克隆仓库后，直接在浏览器打开以下文件即可离线预览。设置页模拟宿主环境，不连接真实会话。

| 文件 | 可以试什么 |
| --- | --- |
| [preview/settings.html](preview/settings.html) | 切换语言、主题、状态和两组设置 |
| [preview/pet-states.html](preview/pet-states.html) | 点开任意表情，放大查看动作 |
| [preview/pet-client-sim.html](preview/pet-client-sim.html) | 在模拟宿主样式下检查球形、指针跟随和缩放 |
| [preview/glow.html](preview/glow.html) | 对照输入框的配色、宽度与柔光 |

<details>
<summary>构建、测试与本地联调</summary>

使用 Node.js `^22.19.0 || >=24.0.0` 和 pnpm。先在同级目录 `../deepseek-harness` 完成依赖安装，插件的 [link-peers.mjs](scripts/link-peers.mjs) 会从那里链接宿主包。

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm bundle
```

运行 `pnpm preview` 重新生成桌宠图鉴与互动页。`pnpm preview:settings` 和 `pnpm preview:glow` 会先构建插件，再生成对应预览。

本地联调时，在插件仓库运行 `dsh plugin --profile web add .`，把 `web` 换成开发用的 profile。使用 `link:` 依赖时，修改后运行 `pnpm bundle` 并重启宿主。

安装 Chrome 后，可用 `pnpm bench:anim` 测量渲染性能，用 `pnpm bench:pet-visual` 对比桌宠六种状态的截图。

[角色与绘图细节](docs/character-design.md) · [动画测量记录](docs/animation-audit.md) · [性能与视觉回归工具](tools/anim-bench/README.md)

</details>

[MIT 许可证](LICENSE) © 2026 KenZ (kenz1117)
