# Vladimir Lobas — Macintosh System 7.5 Portfolio

Personal portfolio built with **Astro**, vanilla **TypeScript**, and **CSS**, styled after **Macintosh System 7.5** (~37 kB gzipped client bundle, zero UI frameworks, zero external audio files).

Live at [justanorange.github.io](https://justanorange.github.io).

---

## Features & Engineering Details

### Desktop & Window Manager
- **Authentic System 7.5 chrome:** fixed menu bar with blinking menu items, classic 6-stripe active titlebars (blank when inactive), Close/Zoom boxes aligned flush with the stripes, Finder double-ruled info bars, and 4 rounded Macintosh screen corners.
- **Window lifecycle:** `ZoomRects` open/close animations, dragging, corner grow-box resizing, **WindowShade** (double-click any titlebar to collapse it into a strip), custom dithered System 7 scrollbars with hold-to-scroll arrows, and right-click contextual menus on desktop, icons, titlebars, and Trash.
- **Keyboard & accessibility:** arrow-key navigation (`↑ ↓ ← →`) across desktop icons by screen coordinates, `Enter`/`Space` to open, `Esc` to close active windows/menus/alerts, focus handling, and `prefers-reduced-motion` support.
- **Deep linking & Full Screen:** URL hash routing (`#about`, `#kranz`, `#browser/floven`, `#sound`, etc.) and Fullscreen API toggle in `View` and the `🍊` system menu (visible on mobile browsers that support it).
- **Boot sequence & Easter eggs:** Happy Mac → System 7.5 startup card with marching extension icons (click or press any key to skip), interactive Trash with un-openable legacy files and classic stop alerts.

### Procedural Sound Engine (Web Audio API)
Every sound is synthesized in real time via Web Audio API with zero audio files (`src/scripts/sound.ts`):
- **Per-key mechanical keyboard synthesizer:**
  - Every physical key (`KeyboardEvent.code`) gets a deterministic acoustic fingerprint via an `FNV-1a` seeded PRNG so each key keeps its own pitch, damping, and subtle level across visits and keyboard layouts.
  - Five physical keycap classes — `letter`, `control`, `shift`, `enter`, and `space` — model size and stabilizer mechanics: wide keys add hollow cavity resonance and stabilizer wire shimmer, while `Space` adds a deeper body and staggered two-end return on key release.
  - Each press synthesizes 12–48 inharmonic resonance modes with fresh randomized phases and micro-jitter, so repeated presses of the same key never sound like cloned samples.
  - Separate `keydown` and `keyup` strokes with dynamic headroom mixing (`mixKeys`) when multiple keys overlap.
- **Vintage 3-button mouse synthesizer:**
  - Distinct acoustic profiles for **left**, **wheel (middle)**, and **right** buttons with subtle stereo panning, individual travel/shell/snap/rebound/friction weights, and a short procedurally generated stereo desk-reflection impulse (`ConvolverNode` + low-pass filter).
  - Separate `pointerdown` (press) and `pointerup` (lighter spring-back) strokes, including simultaneous multi-button transitions.
  - Four damping levels (`Off`, `Soft`, `Medium`, `Loud`), where lower levels simulate a felt pad cushioning the impact and softening the rebound.
- **System 7 Sound Control Panel & menubar indicator (`src/scripts/sound-panel.ts`):**
  - Classic System 7 layout: vertical `Speaker Volume` scale (`0..7`, where `0` is Mute, default `4/7`), `Keyboard sounds` checkbox, `Mouse clicks` slider (`Off / Soft / Medium / Loud`, default `Medium`), and `Defaults` / `OK` buttons.
  - Context-aware preview: adjusting a slider with the mouse previews only the mouse click; adjusting with arrow keys plays only the actual pressed key at the new volume on press and releases on `keyup`.
  - Live 1-bit speaker icon in the menu bar next to the clock reflects on/off state and opens/closes the Sound Control Panel; also accessible from the `Sound` desktop icon and `🍊 → Sound`.

### Isometric Macro LCD Screen Saver (`src/scripts/screensaver.ts`)
- Renders a `280 × 200` 1-bit framebuffer using the real **Chicago 12pt bitmap font** (`src/scripts/chicago-font.ts`, extracted from `Chicago-12.bdf`) into a supersampled macro LCD grid with physical pixel gaps and soft drop shadows on the reflector substrate.
- **6 shuffled scenes** showcasing live portfolio windows (`Kranz`, `Floven`, `Raylay`, `RMP`, `MacWeb 1.1`, `Display`, `Calculator`, `Clock`, `Hello.`), gliding off-axis at 60 fps on GPU-composited transforms.
- **Viewport-aware scaling:** adapts to portrait and landscape screens (including 360px mobile) while guaranteeing full rotated-canvas coverage during the entire glide.
- **Controls:**
  - Desktop: `Space` or `C` cycles 9 authentic LCD palettes (Paper, Classic LCD, Bondi, Solarized, Game Boy, Midnight, Amber, Forest, CRT Blue); `F` toggles Full Screen (works on any keyboard layout via `e.code`); click or `Esc` exits.
  - Touch: horizontal swipe cycles palettes, tap returns to the desktop.

### Built-in Apps & Control Panels
- **MacWeb 1.1 (`#browser`):** embedded browser with history stack, URL bar, project bookmarks, live iframe previews, automatic live GitHub `README.md` Markdown/GFM table renderer for non-embeddable repos, barber-pole loading indicator, System 7 scrollbars, and a compact single-row mobile toolbar.
- **Display Control Panel (`#display`):** Light/Dark mode, 8 presets, `localStorage` persistence, and a custom **System 7 Color Picker** (`src/scripts/color-picker.ts`) with a `<canvas>` Color Wheel, Brightness slider, editable HEX/RGB readout, and the classic 16-color QuickDraw swatch table.
- **1-bit Atkinson Dithering (`src/scripts/dither.ts`):** real 1984 Bill Atkinson error-diffusion dithering for the `About Me` portrait and the resizable `photo.jpg` Preview window (`Mono` / `Color` toggle), automatically adapting to light and dark themes without inverting faces.
- **Calculator Desk Accessory (`#calculator`):** classic 18-key `rDocProc` rounded Macintosh calculator with full keyboard input, copy (`Cmd/Ctrl+C`), and 95ms key inversion flash (`src/scripts/calculator.ts`).

### Crisp Rendering Across Retina & Fractional Windows DPI
- **Exact integer pixel alignment:** titlebar stripes are drawn as individual `100% × 1px` layers (no `repeating-linear-gradient` subpixel bleed), and double frames (`.boot-card`, `.s7-alert-box`, `.s7-window-meta`, `.s7-btn-default`) use real `border` layers instead of `inset box-shadow`.
- **Fractional DPI adaptation (`125%`, `150%`, `175%`, `225%`, `250%`):** CSS `@media (min-resolution: ...)` snaps repeating patterns and titlebar stripes to multiples of `4px`, centered dialogs use widths divisible by `8px`, `snapToDevicePixel` aligns window/icon rects and hard shadows (`--shadow-sm`, `--shadow`, `--shadow-lg`) to whole physical pixels, and Atkinson portraits re-render 1:1 to physical pixels when moving across monitors (`watchDevicePixelRatio`).

---

## Project Structure

```text
src/
├── data/pages.ts           # Portfolio content, presets, bookmarks, System 7 SVG icons
├── layouts/SystemLayout.astro
├── pages/index.astro       # Menu bar, desktop icons, windows layer, boot splash
├── scripts/
│   ├── desktop.ts          # Window manager, menus, MacWeb, Display, Trash, routing
│   ├── sound.ts            # Procedural keyboard & 3-button mouse Web Audio synthesizer
│   ├── sound-panel.ts      # System 7 Sound Control Panel UI
│   ├── screensaver.ts      # Isometric macro LCD Screen Saver
│   ├── chicago-font.ts     # Authentic Chicago-12 bitmap font glyphs
│   ├── color-picker.ts     # System 7 Color Wheel + QuickDraw 16-color picker
│   ├── calculator.ts       # Classic Macintosh Calculator Desk Accessory
│   └── dither.ts           # Bill Atkinson 1-bit error-diffusion dithering
└── styles/system7.css      # System 7.5 theme, responsive mobile/landscape, fractional DPI
```

---

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
