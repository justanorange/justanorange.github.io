# Classic Macintosh Portfolio

Personal portfolio built with **Astro**, vanilla **TypeScript**, and **CSS**, inspired by the **1984 Macintosh (System 1)** 1-bit visual aesthetic enhanced with classic **System 6–7.5** desktop ergonomics (~40 kB gzipped client bundle, zero UI frameworks, zero external audio files).

Live at [justanorange.github.io](https://justanorange.github.io).

---

## Design Philosophy & Why This Hybrid

Early Macintosh versions evolved from strict 1-bit black-and-white graphics (**System 1**, 1984) toward 8-bit color and shaded 3D chrome (**System 7.5**, 1994). Because this portfolio is built around a **strict 2-tone palette** (`--surface` + `--ink`) that can be freely recolored or switched to dark mode at any time, it intentionally combines:

- **1984 System 1 visual DNA:** pure 1-bit monochrome graphics with zero gray halftones, 6-stripe active titlebars (blank when inactive), edge-to-edge 1-bit alternating-pixel menu separators, 4 rounded Macintosh screen corners, `ChicagoFLF` UI typography (preloaded with `font-display: block` and scoped to Latin/symbols via `unicode-range`, paired with self-hosted `Play Bold` SIL OFL for Cyrillic), 1-bit inverted text selection (`::selection`), and the original 18-key Calculator Desk Accessory.
- **System 6–7.5 desktop ergonomics:** standalone Control Panels (`Display`, `Sound`), live menubar clock (click to toggle date), **WindowShade** (double-click any titlebar to collapse it), Zoom box, contextual menus, and an embedded **Web** browser.

### Icon Provenance & Choices
Every desktop and system icon is drawn as a **clean 1-bit (2-tone) geometric SVG vector** (`--surface` + `--ink`, zero gray halftones) so the entire set shares one crisp line weight and adapts cleanly to every color preset and dark theme:
- **Classic 1984–1988 silhouettes** distilled into minimal 1-bit vectors: **Happy Mac** (1984 compact Macintosh with rounded CRT, Susan Kare L-nose, and floppy slot), **Trash** (1984 straight-walled Susan Kare Trash Can with 4 vertical ribs), and **Sound** (System 6 Control Panel speaker with radiating waves).
- **Crafted 1-bit icons** in the same minimal grammar for concepts that didn't exist in 1984: **Display** (1-bit CRT monitor), **Screen Saver** (*After Dark* starry night tile), **Web** (1-bit spiderweb globe), **About Me** (1-bit profile card), **photo.jpg** (1-bit dog-eared PICT document), and the 16×16 **Mini Happy Mac** window-switcher icon in the menu bar.
- **Project logos:** pure 2-tone adaptations of **Kranz**, **Floven**, **Raylay** (preserving the original diagonal top-cut into the `R` counter, including in the LCD Screen Saver bitmap), and **RMP**, ensuring clean `--surface ↔ --ink` hover inversion inside Web cards.

---

## Features & Engineering Details

### Desktop & Window Manager
- **Classic Macintosh chrome:** fixed menu bar with blinking menu items, symmetric 6-stripe active titlebars (`2px` outer/inner button spacing, `4px` top/bottom margin), Close/Zoom boxes aligned flush with the stripes, Finder double-ruled info bars, and 4 rounded screen corners.
- **Window lifecycle:** `ZoomRects` open/close animations, dragging, corner grow-box resizing, **WindowShade** (double-click any titlebar), custom dithered scrollbars with hold-to-scroll arrows, and right-click contextual menus on desktop, icons, titlebars, and Trash.
- **Keyboard & accessibility:** arrow-key navigation (`↑ ↓ ← →`) across desktop icons by screen coordinates, `Enter`/`Space` to open, `Esc` to close active windows/menus/alerts, focus handling, and `prefers-reduced-motion` support.
- **Deep linking & Full Screen:** URL hash routing (`#about`, `#kranz`, `#browser/floven`, `#sound`, etc.) and Fullscreen API toggle in `View` and the `🍊` system menu (visible on mobile browsers that support it).
- **Boot sequence & Easter eggs:** 1984 Happy Mac → `Hello.` startup card with marching extension icons (click or press any key to skip), interactive Trash with un-openable legacy files and classic stop alerts.

### Procedural Sound Engine (Web Audio API)
Every sound is synthesized in real time via Web Audio API with zero audio files (`src/scripts/sound.ts` and `src/scripts/sound/`):
- **Per-key mechanical keyboard synthesizer:**
  - Every physical key (`KeyboardEvent.code`) gets a deterministic acoustic fingerprint via an `FNV-1a` seeded PRNG so each key keeps its own unique pitch, damping, and subtle level across visits and keyboard layouts.
  - Five physical keycap classes — `letter`, `control`, `shift`, `enter`, and `space` — model keycap size and stabilizer mechanics: wide keys add hollow cavity resonance and stabilizer wire shimmer, while `Space` adds a deeper body and staggered two-end return on key release.
  - Each press and release uses fresh phases and small variations in pitch, duration and level. Each resonance layer combines 12 modes for the key mechanism or 48 for diffuse contact noise.
  - Press and release share a stereo position. When several keys overlap, `mixKeys` reduces their combined level to preserve headroom.
  - **Laptop keyboard perspective.** [`perspective.ts`](src/scripts/sound/perspective.ts) uses keycap widths and row depth to place each key relative to a listener above and in front of the space bar. `Esc` anchors the far row. Closer rows spread slightly wider in stereo, so left `Shift` sounds just left of `Esc`. Even `↑` and `↓` differ in depth despite sharing a column.
  - Nearby keys get up to 0.8 dB of extra gain and slightly brighter contact noise. Distance leaves the pitch of each key's resonances unchanged.
- **Vintage 3-button mouse synthesizer:**
  - Distinct acoustic profiles for **left**, **wheel (middle)**, and **right** buttons with subtle stereo panning, individual travel/shell/snap/rebound/friction weights, and a short procedurally generated stereo desk-reflection impulse (`ConvolverNode` + low-pass filter).
  - Separate `pointerdown` (press) and `pointerup` (lighter spring-back) strokes, including simultaneous multi-button transitions.
  - Four damping levels (`Off`, `Soft`, `Medium`, `Loud`), where lower levels simulate a felt pad cushioning the impact and softening the rebound.
- **Sound Control Panel & menubar indicator (`src/scripts/sound-panel.ts`):**
  - Classic vertical `Speaker Volume` scale (`0..7`, where `0` is Mute, default `4/7`), `Keyboard sounds` checkbox, `Mouse clicks` slider (`Off / Soft / Medium / Loud`, default `Medium`), and `Defaults` / `OK` buttons.
  - Context-aware preview: adjusting a slider with the mouse previews only the mouse click; adjusting with arrow keys plays only the actual pressed key at the new volume on press and releases on `keyup`.
  - Live 1-bit speaker icon in the menu bar next to the clock reflects on/off state and opens/closes the Sound Control Panel; also accessible from the `Sound` desktop icon and `🍊 → Sound`.

### Isometric Macro LCD Screen Saver (`src/scripts/screensaver.ts`)
- Renders a `280 × 200` 1-bit framebuffer using the real **Chicago 12pt bitmap font** (`src/scripts/chicago-font.ts`, extracted from `Chicago-12.bdf`) into a supersampled macro LCD grid with physical pixel gaps and soft drop shadows on the reflector substrate.
- **12 shuffled scenes** show one action followed by two quiet views of the interface. The browser types `justanorange.` with the final dot appearing during the outgoing wave, the terminal types `kranz up`, and the calculator works out `62 × 32`. Each cycle opens either Floven from Finder or Raylay from the Projects menu. The other window and RMP appear in still scenes. The camera changes direction between every pair of scenes, including across shuffle boundaries.
- **LCD response** leaves a short afterimage behind moving elements. Static scenes and transition waves bypass it.
- **Pixel transitions** shrink the dark LCD cells into their centres and expand the next scene in a wave. On inverted displays the light lettering stays part of the reflector. Reduced motion shows a single still frame.
- **Palette** starts with the desktop colours and stays fixed across scenes until you change it.
- **Viewport-aware scaling:** adapts to portrait and landscape screens (including 360px mobile) while guaranteeing full rotated-canvas coverage during the entire glide.
- **Controls:**
  - `Space` advances from the current theme in this order: Classic LCD, Paper, Platinum, Bondi, Solarized, Midnight, Amber, Forest, Game Boy, then back to Classic LCD. With custom desktop colours, the first press selects Classic LCD.
  - `←` / `→` step backward and forward through recent scenes (with a 12-scene history before drawing new shuffled scenes) using the pixel wave transition.
  - `F` toggles Full Screen on any keyboard layout. Click or press `Esc` to exit.
  - Touch: horizontal swipe cycles palettes, tap returns to the desktop.

### Built-in Apps & Control Panels
- **Web 1.0 (`#browser`):** embedded browser with history stack, mobile-friendly URL bar (`inputMode="url"`, no auto-capitalization, auto-blur on submit), project bookmarks, barber-pole loading indicator, classic dithered scrollbars, and a compact single-row mobile toolbar. Supports four rendering modes without a backend:
  - **Live `<iframe>` previews** for configured project hosts and `*.github.io` pages (`Kranz`, `Floven`, `Raylay`).
  - **GitHub `README.md` sheet** for `github.com/<owner>/<repo>` links (including `RMP`), fetched directly from `raw.githubusercontent.com` and rendered as a centered `880px` 1-bit Markdown/GFM document.
  - **Universal Web Reader** for arbitrary external websites via [`defuddle.md`](https://defuddle.md) (CORS-enabled Markdown extraction): parses YAML frontmatter, strips inline `<svg>`/`<style>`/`<script>` blocks, collapses multi-line card links, renders full-bleed inside the browser window, navigates clicked links in-place, caches up to 30 pages per session, and falls back to an `External Site` card on timeout/errors.
  - **Retro Google! (1998)** page for `google.com`, opening search queries in a new tab.
- **Display Control Panel (`#display`):** Light/Dark mode, 8 presets, `localStorage` persistence, and a custom **Color Picker** (`src/scripts/color-picker.ts`) with a `<canvas>` Color Wheel, Brightness slider, editable HEX/RGB readout, and the classic 16-color QuickDraw swatch table.
- **1-bit Atkinson Dithering (`src/scripts/dither.ts`):** real 1984 Bill Atkinson error-diffusion dithering for the `About Me` portrait and the resizable `photo.jpg` Preview window (`Mono` / `Color` toggle), automatically adapting to light and dark themes without inverting faces.
- **Calculator Desk Accessory (`#calculator`):** classic 18-key `rDocProc` rounded Macintosh calculator with full keyboard input, copy (`Cmd/Ctrl+C`), and 95ms key inversion flash (`src/scripts/calculator.ts`).

### Crisp Rendering Across Retina & Fractional Windows DPI
- **Exact integer pixel alignment:** titlebar stripes are drawn as individual `100% × 1px` layers (no `repeating-linear-gradient` subpixel bleed), and double frames (`.boot-card`, `.s7-alert-box`, `.s7-window-meta`, `.s7-btn-default`) use real `border` layers instead of `inset box-shadow`.
- **Fractional DPI adaptation (`125%`, `150%`, `175%`, `225%`, `250%`):** CSS `@media (min-resolution: ...)` snaps repeating patterns and titlebar stripes to multiples of `4px`, centered dialogs use widths divisible by `8px`, `snapToDevicePixel` aligns window/icon rects and hard shadows (`--shadow-sm`, `--shadow`, `--shadow-lg`) to whole physical pixels, and Atkinson portraits re-render 1:1 to physical pixels when moving across monitors (`watchDevicePixelRatio`).

---

## Project Structure

```text
src/
├── components/             # MenuBar, DesktopIcons and BootSplash
├── data/                   # Page copy, desktop items, bookmarks, SVGs and palettes
├── layouts/SystemLayout.astro
├── pages/index.astro       # Static desktop shell and client entry
├── scripts/
│   ├── desktop.ts          # Connect document handlers and start boot
│   ├── desktop/            # Routing, keyboard, icons, menus, clock and viewport
│   ├── windows/            # Stack, frame, geometry, gestures and content lifecycle
│   ├── apps/               # Portfolio pages, photo viewer and Trash
│   ├── macweb/             # Navigation, toolbar, pages, reader and Markdown
│   ├── display/            # Appearance, palette persistence and color wheel
│   ├── calculator/         # Arithmetic and repeated-equals state
│   ├── screensaver/        # Sprites, scenes, framebuffer and LCD renderer
│   ├── sound/              # Preferences, keyboard perspective, synthesis and mixing
│   ├── ui/                 # Shared controls, pointer capture, motion and colors
│   └── chicago-font.ts     # Generated Chicago 12pt glyph data
└── styles/system.css       # Ordered imports, ending with responsive and DPI overrides
```

Astro renders the shell once. The desktop entry installs document-wide handlers once per page load. Restart replays the boot sequence without registering another set of handlers.

The window manager owns application lifetimes. When adding a window, mount its content in `windows/content.ts` and release any observers, timers or requests in `windows/manager.ts`. Applications receive window commands through callbacks so they can open related pages without importing the manager.

Web previews configured hosts in frames and reads GitHub repository READMEs directly. For other websites, Reader sends the destination URL to `defuddle.md` to retrieve Markdown. The reader cache belongs to the open Web window.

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
