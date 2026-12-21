<div align="right">
  <strong><a href="README.md">English</a></strong> | <a href="README_zh.md">简体中文</a>
</div>

# HoldTranslate

> 🎉 **Now officially available on the Chrome Web Store! (已上架 Chrome 插件商店)**

Immersive long-press instant web translation & smooth restoration for Google Chrome!

> **A super quick reminder:**  
> HoldTranslate is designed for **pure reading flow and zero visual clutter**. No giant popup cards, no intrusive Google logos, and no clunky toolbars. The translation seamlessly renders as native-like bilingual subtitles right below the original text, inheriting 100% of the surrounding typography.

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Available-4285F4?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/)
[![Version](https://img.shields.io/badge/version-1.7.10-blue.svg)](manifest.json)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-success.svg)](manifest.json)
[![Releases](https://img.shields.io/badge/Release-v1.7.10-green.svg)](https://github.com/egggggod/HoldTranslate-plugin-for-chrome/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Demo

> Works smoothly across all modern web pages, including complex responsive sites, dynamic feeds (YouTube, X/Twitter), and classic academic/news layouts (BBC, Economist, ArXiv).

Here is a demo of the [HoldTranslate Chrome extension](https://github.com/egggggod/HoldTranslate-plugin-for-chrome/releases) installed in Chrome:

### 1. Immersive Reading in Light Mode (e.g. News & Articles)
![Light Mode Demo](assets/demo-light.png)

### 2. Dark Mode & Nested Video Titles (e.g. YouTube Video Titles)
![Dark Mode Demo](assets/demo-dark.png)

### 3. YouTube Native Video Subtitle Translation (Synchronized Bilingual Display)
![YouTube Subtitles Demo](assets/demo-subtitles.png)

## Overview

This project consists of three core pillars:

1. **Precision Typography Synchronizer**: A DOM inspection engine that automatically extracts and mirrors the original font-size, font-weight (with Windows medium-weight compensation), font-style (italic), text-decorations (underline/strikethrough), and font-family (serif vs. sans-serif).
2. **Multi-Engine Intelligence & Translation Dispatcher**: Seamlessly connects to **Google Translate** (zero-config default), **Microsoft Translator** (Bing with automated session auth), **DeepSeek Official API** (`deepseek-chat`), and any **Custom OpenAI-Compatible Endpoint** (GPT-4o, Claude, SiliconFlow, Ollama, Kimi).
3. **Interactive Long-Press Engine & Visual Customizer**: A visual-first streamlined settings hierarchy featuring zero-clipping circular palette picker, dynamic theme synchronization across all UI components, configurable trigger duration (100ms~800ms), and pure zero-distraction silent skip on Chinese content.

## Project Structure

```bash
HoldTranslate-plugin-for-chrome/
├── assets/             # Demo screenshots and previews
│   ├── demo-light.png
│   ├── demo-dark.png
│   └── demo-subtitles.png
├── icons/              # Extension icons (16x16, 48x48, 128x128)
├── manifest.json       # Chrome Manifest V3 configuration
├── background.js       # Multi-service worker (Google, Microsoft, DeepSeek, Custom LLM)
├── yt-bridge.js        # Main World bridge script (intercepts timedtext & caption tracks)
├── content.js          # Startup, shared settings and module lifecycle
├── page-translator.js  # Long-press translation, typography and restoration
├── subtitle-service.js # Selected translation service, cache and shared requests
├── youtube-subtitles.js # YouTube snapshots, timing and caption lifecycle
├── video-subtitles.js  # HTML5 TextTrack and X caption adapters
├── content.css         # Minimal inline translation animations and styles
├── popup.html          # Adaptive dual-view popup UI
├── popup.css           # Modern popup styling, palette halo spacing & cards
├── popup.js            # Dual-view navigation, engine switcher, color & API bindings
├── test.html           # Comprehensive test suite (YouTube title, rich text, dark mode)
├── tests/subtitles.cjs # Browser regression checks without third-party dependencies
├── GLOSSARY.md         # Subtitle terminology
├── LICENSE             # MIT License
├── README.md           # English documentation
└── README_zh.md        # Chinese documentation (简体中文)
```

The project is organized cleanly without bundlers or heavy build steps—pure modern web technologies that run directly in Chrome.

Video subtitles use the translation service selected in settings. Each translation corresponds to a visible source snapshot; the extension does not assemble sentences across caption fragments or fetch YouTube machine-translated tracks. See [GLOSSARY.md](GLOSSARY.md) and [the subtitle decision](docs/adr/0001-visible-caption-translations.md) for terminology and scope.

Drag YouTube source or translated captions directly to move the whole group to the top or elsewhere in the player. There is no handle or special cursor, and the position is saved when released. Movement must exceed 6 pixels to start dragging; ordinary clicks and double-clicks bubble to the player, while clicks following a drag are suppressed. Use the YouTube subtitle position setting to restore bottom-center placement. Saved positions scale with the player and stay within its bounds when resizing or switching fullscreen.

Run `node tests/subtitles.cjs` for browser regression checks. The runner uses installed Chrome or Chromium and mocked translation responses, without accessing translation services. Set `HOLDTRANSLATE_CHROME` to the browser executable if it is installed elsewhere.

## Browser Extension

The browser extension embeds bilingual translations directly beneath web text without disturbing the original DOM hierarchy.

### Features

- 🎬 **Comprehensive Video Player & Scrubbing Exemption**: Intelligent media container detector (`isMediaOrInteractiveControl`) automatically exempts `<video>`, `<audio>`, and progress bars across Douyin (XGPlayer), Bilibili, YouTube, and HTML5 video sites, fully preserving native timeline scrubbing, progress bar dragging, and swipe gestures.
- 🤫 **Silent Zero-Distraction Skip on Chinese Content**: When target language is Chinese or Auto, long-pressing Chinese content silently skips translation without creating DOM nodes, loading placeholders, or prompt bubbles, while seamlessly preserving native link and button click events.
- ⚡ **Synchronized Subtitles & Centered Layout**: Read source caption tracks through the MAIN world bridge (`yt-bridge.js`) and translate visible snapshots with the selected service. Prefetch independent manual-caption fragments and batch automatic-caption updates. Video and track changes invalidate stale results. The bottom-anchored layout retains 88% player adaptive width, shared horizontal centering, smart line balancing, and direct dragging of captions.
- 🎯 **1:1 Dynamic Subtitle Typography Mirroring**: Dynamically extracts computed font attributes (`font-family`, `font-size`, `font-weight`, `line-height`, `letter-spacing`) from YouTube native caption segments and applies them directly to translated subtitles, naturally resizing across fullscreen and mini-player modes.
- 🪟 **Edge-to-Edge Native Integration (Zero Cutout Frame)**: Adopted native edge-to-edge popup architecture matching top-tier Chrome extensions. `html, body` seamlessly fill the window, letting Chrome render native OS rounded corners and drop shadows without any triangular corner artifacts, while internal components retain full Apple VisionOS liquid glass aesthetics.
- 📱 **Apple iOS Sliding Subpage Architecture (Zero Height Lengthening)**: Implemented an Apple iOS Settings-grade sliding subpage architecture for language and translation service selection. The popup window height **strictly remains locked at 225px** without any downward stretching, jitter, or overflow issues.
- ⚡ **Tactile 120ms Auto-Return Flow**: Selecting an option immediately displays an energetic green checkmark (`✓`) with instant tactile confirmation, then smoothly auto-slides back to the Quick View after 120ms. Manual navigation via the `← 返回` button and Escape key is always available.
- 🍏 **Apple 2025 Floating Island Bar & Specular Sheen**: Reconstructed the bottom bar into an Apple WWDC25 June 2025 unified floating crystal island (`.floating-island-bar`) combining `[⚙️ Settings]`, `[● 就绪 · v1.7.10]`, and `[↗ Test Page]`. Features 115° specular sheen sweeps on hover and `scale(0.97)` tactile press indentation physics.
- 🌐 **Minimalist Multi-Engine Architecture**: Clean English naming across all services (**Google Translate**, **Microsoft Translator**, **DeepSeek API**, and **Custom API**) while preserving localized Chinese for intuitive language selection.
- 🎛️ **Clean & Decluttered Settings Hierarchy**: Dedicated "🎬 视频字幕" configuration card with master switch and Apple-style segmented control (`[双语对照]` / `[仅译文]`), completely eliminating redundant intention delay sliders and keeping Quick View locked at 225px.
- 🎯 **1:1 Typography & Rich-Text Mirroring**: Matches exact computed font sizes (including YouTube `#video-title` nested structures), automatically mirrors `bold`, `italic`, `underline`, and detects Serif vs. Sans-serif.
- 🎨 **Zero-Clipping Palette & Full-Theme Sync**: Circular 🎨 palette button with generous container breathing room ensuring the active halo indicator on the leftmost chip is perfectly rounded without clipping. Chosen color dynamically synchronizes across all colored plugin UI elements and fluid orbs.
- 🖱️ **Seamless Drag & Gesture Compatibility**: Full support for sliding/dragging hyperlinks (native drag-to-tab, Super Drag, and mouse gesture extensions like CrxMouse and smartUp) without interfering with long-press translation.
- 📋 **Dual Translation Modes**: Long-press any block for full paragraph translation, or select text first to translate specific excerpts.
- 🛡️ **Adaptive Light/Dark Theming**: Auto-detects system theme with 7 eye-care presets, custom Hex input, and live dark/light preview.

### 🚀 Quick Install Guide

The latest version is **v1.7.10**, officially available on the Chrome Web Store and via pre-packaged archives on the Releases page.

1. **Manual Installation (Published Archives)**
   - Download the pre-packaged zip from our **[Releases Page](https://github.com/egggggod/HoldTranslate-plugin-for-chrome/releases)** (or direct download: [holdtranslate-chrome-extension-v1.7.10.zip](https://github.com/egggggod/HoldTranslate-plugin-for-chrome/releases/download/v1.7.10/holdtranslate-chrome-extension-v1.7.10.zip))
   - Unzip the archive
   - Open Chrome and navigate to `chrome://extensions/`
   - Turn on **"Developer mode"** (top right corner)
   - Click **"Load unpacked"** and select the unzipped directory

2. **Git Clone Installation (For Developers)**
   ```bash
   git clone https://github.com/egggggod/HoldTranslate-plugin-for-chrome.git
   ```
   - Load the cloned folder directly via `chrome://extensions/`.

### 🎉 Getting Started

Once installed, just:

1. Click on the **HoldTranslate** icon in the Chrome toolbar to select your preferred translation engine or configure LLM API keys.
2. Visit any website (or open the included [`test.html`](test.html) in Chrome).
3. **Press and hold the left mouse button** on any text or paragraph for ~500ms.
4. The translated subtitles will smoothly slide in directly below the source text.
5. Long-press again whenever you want to restore the original view!

## Why Use HoldTranslate?

- **Zero Distraction**: No banner ads, no watermark cards, and no floating widgets cluttering your screen.
- **Visual Harmony**: The translation blends seamlessly into the webpage typography as if it was authored natively.
- **Multi-Engine Power**: Choose fast free web translation (Google/Microsoft) or cutting-edge LLM reasoning translation (DeepSeek/GPT-4o).
- **Privacy & Lightweight**: Pure vanilla JavaScript without tracking, external dependencies, or telemetry.

## Changelog

For the complete release history and detailed changelog, please refer to **[CHANGELOG.md](CHANGELOG.md)** or visit our **[GitHub Releases](https://github.com/egggggod/HoldTranslate-plugin-for-chrome/releases)** page.

## Contributing

Contributions are warmly welcome! Feel free to:

- Submit bug reports and suggestions via [GitHub Issues](https://github.com/egggggod/HoldTranslate-plugin-for-chrome/issues)
- Propose new features or website-specific adaptations
- Create pull requests

## License

MIT License - feel free to use and modify as needed.

## Acknowledgments

Special thanks to Gemini 3.8 Flash.

