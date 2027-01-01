<div align="center">

# RainbowSpeak 虹语

Add a rainbow border to the DeepSeek Harness composer and pick one of five Mayday Ba-Ji Balls to keep you company.

[![npm](https://img.shields.io/npm/v/@kenz1117/dsh-ui-rainbowspeak?logo=npm)](https://www.npmjs.com/package/@kenz1117/dsh-ui-rainbowspeak)
[![GitHub stars](https://img.shields.io/github/stars/kenz1117/dsh-ui-rainbowspeak?logo=github)](https://github.com/kenz1117/dsh-ui-rainbowspeak/stargazers)
[![MIT](https://img.shields.io/github/license/kenz1117/dsh-ui-rainbowspeak)](LICENSE)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

[中文](README.md) · **English** · [v0.7.0 release notes](https://github.com/kenz1117/dsh-ui-rainbowspeak/releases/tag/v0.7.0)

![Red at rest in light mode and Blue asking for confirmation above an amber border in dark mode](assets/preview-en.png)

</div>

When the rainbow speeds up, your current session is working. An amber border and a question mark above Prism mean it’s your turn to approve an action or answer a question.

**v0.7.0** fixes a rounded square that appeared around the pet in some DSH themes. The five characters keep their original colors and faces. You can now adjust the glow and preview all six expressions in settings.

## Install or upgrade

**Desktop app** — Open **Plugins** and use the package name `@kenz1117/dsh-ui-rainbowspeak` to install or update the plugin. After upgrading, restart DSH and open **Settings → Rainbow border**.

**Command line** — Make sure pnpm is on your PATH. Replace `web` with the profile you use to start DSH and choose the command that fits your setup.

```sh
# First install
dsh plugin --profile web add @kenz1117/dsh-ui-rainbowspeak

# Upgrade an existing install
dsh plugin --profile web update @kenz1117/dsh-ui-rainbowspeak --latest
```

With hot reload enabled, DSH can pick up a first install immediately. Restart the DSH process for that profile after an upgrade.

## Pick a Mayday Ba-Ji Ball

Open **Settings → Rainbow border → Desktop pet**. Red has a deadpan stare, Yellow has sleepy eyelids, and Pink has big blue eyes. Blue keeps those yellow glasses on even during a nap. Green goes cross-eyed. Each character reacts to the same session events with a different expression.

<p align="center">
  <img src="assets/09-pet-glow.png" width="640" alt="Red, Yellow, Pink, Blue and Green in Luminous mode on light and dark backgrounds">
</p>

| Ball glow | Appearance |
| --- | --- |
| Flat | Solid colors from the original artwork |
| Soft | Gentle shading and a faint white glow |
| Luminous (default) | Brighter highlights with a white rim that fades within 3 pixels of the ball |

Preferences save automatically on your device. **Reset pet** restores the default character, glow, size, animation, watch scope and position. To move Prism back without changing any other settings, choose **Return to corner** after dragging the pet.

<details>
<summary>See the pet controls and state selector</summary>

Use the dropdown above the controls to try Idle, Working, Waiting, Done, Error and Asleep. Changing the preview state leaves your live sessions alone.

<img src="assets/settings-en.png" width="560" alt="Desktop pet settings with Blue selected, Luminous glow and the Waiting preview">

</details>

### Interact with Prism

| Action | Response |
| --- | --- |
| Move the pointer | Prism follows it with a glance and a slight lean |
| Click, double-click or hold | Click for a bounce, double-click for a dizzy spin or hold to give Prism a pat |
| Drag and release | Prism lands with a small bounce and remembers the new position |
| Right-click | Switch characters, adjust size or watch scope, or hide the pet |

With Prism focused, press `Shift+F10` or `↓` to open the menu. Navigate with the arrow keys, select with `Enter` and close with `Esc`. To bring Prism back after hiding it, turn on the switch next to **Mayday Ba-Ji Balls** under **Desktop pet**.

Pet size ranges from **0.6× to 1.6×**. Choose **Full**, **Subtle** or **Off** for animation. Expressions still change when animation is off. Your system’s reduced motion preference takes priority.

<details>
<summary>See all 30 expressions and compare sizes</summary>

![Five characters in six states, from left to right, Idle, Working, Waiting, Done, Error and Asleep](assets/07-pet-states.png)

![Pointer tracking with simulated host styles and a comparison of Blue at three sizes](assets/08-pet-live.png)

</details>

## Read the border

The border follows the **current session**. Prism watches **all sessions** by default, so a question mark can refer to another session even if the border is still rainbow colored. To keep both indicators focused on the same chat, choose **Desktop pet → Watch scope → Current session**.

| Current session | Composer border |
| --- | --- |
| Idle | Moves at the configured speed and brightens on focus |
| Working | Speeds up |
| Waiting for approval or an answer | Pulses slowly in amber |
| Message or agent error | Pulses quickly in red |
| Returns to idle after running | Flashes briefly |

Under **Rainbow border**, set the loop duration to **1–10 seconds** and the width to **1–6 pixels**. Show all sides or just the top or bottom edge. You can also reverse the flow or enable breathing. **Soft glow** adds light around the composer and defaults to off. Changing it or choosing **Reset border** leaves the pet settings intact.

Choose from Rainbow, Aurora, Sunset, Peach, Ocean, Neon and Theme. The Theme palette follows the DSH brand color.

<details>
<summary>See palette examples</summary>

| Neon | Aurora | Sunset |
| --- | --- | --- |
| ![Neon](assets/03-cyberpunk-dark.png) | ![Aurora](assets/04-aurora-dark.png) | ![Sunset](assets/05-sunset-dark.png) |

![Theme palette in light mode](assets/06-theme-follow-light.png)

</details>

## Session data and compatibility

Prism uses a read-only stream from DSH to tell how a turn ended. The stream carries metadata such as session IDs, turn numbers and end reasons. It excludes message text, history and approval details. Prism skips the celebration for cancelled turns. Without Typert or client Remote support, Prism can still indicate work in progress and pending interactions.

The plugin requires DSH `>=0.1.2-alpha.1`. The interface follows the host language in English or Chinese. You can turn the pet and the border on or off independently.

## Local previews and development

Download or clone the repository and open these files in a browser. They work offline. The settings demo simulates the host without connecting to live sessions.

| File | What to try |
| --- | --- |
| [preview/settings.html](preview/settings.html) | Switch languages, themes and states and try both settings tabs |
| [preview/pet-states.html](preview/pet-states.html) | Click any expression to see the animation up close |
| [preview/pet-client-sim.html](preview/pet-client-sim.html) | Check the ball shape, gaze and scaling with simulated host styles |
| [preview/glow.html](preview/glow.html) | Compare border palettes, widths and glow |

<details>
<summary>Build, test and run a local checkout</summary>

Use Node.js `^22.19.0 || >=24.0.0` and pnpm. Install dependencies in a sibling checkout at `../deepseek-harness` first. The plugin’s [link-peers.mjs](scripts/link-peers.mjs) links the host packages from there.

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm bundle
```

Run `pnpm preview` to regenerate the expression gallery and interactive demo. Both `pnpm preview:settings` and `pnpm preview:glow` rebuild the plugin before generating their respective previews.

To try the checkout, run `dsh plugin --profile web add .` from the plugin directory, replacing `web` with your development profile. When using a `link:` dependency, run `pnpm bundle` and restart DSH after making changes.

With Chrome installed, use `pnpm bench:anim` to measure rendering performance and `pnpm bench:pet-visual` to compare screenshots across the six pet states.

[Character design](docs/character-design.md) · [Animation measurements](docs/animation-audit.md) · [Performance and visual checks](tools/anim-bench/README.md)

</details>

[MIT License](LICENSE) © 2026 KenZ (kenz1117)
