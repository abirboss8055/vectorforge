# VectorForge

A client-side, zero-upload bitmap-to-SVG logo and sketch tracer built for static hosting. Convert PNG, JPG, WebP, or BMP artwork into editable SVG paths directly in the browser with Potrace WASM, a built-in pure JavaScript fallback, multi-color posterization, live layer recoloring, and high-resolution PNG export.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-UI-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Processing](https://img.shields.io/badge/Uploads-Zero_Server-10B981?style=flat-square)

**Live Application:** [https://heyabir.bro.bd/vectorforge/](https://heyabir.bro.bd/vectorforge/)

---

## Overview

Converting a flat logo, monogram, or ink sketch from a raster image into crisp vector paths usually means uploading assets to a third-party converter or opening desktop design software. **VectorForge** runs image tracing locally in memory with no backend uploads, pairing `esm-potrace-wasm` with an offline-capable pure JavaScript contour tracer so output stays clean and editable.

## Key Features

* **Dual-Engine Vectorizer:** Loads `esm-potrace-wasm@0.5.1` from CDN (jsDelivr with esm.sh fallback) while preserving `<g transform>` coordinates via `DOMParser`. Automatically falls back to a built-in pure JavaScript hole-aware contour tracer using iterative closed-loop Ramer-Douglas-Peucker simplification and quadratic Bezier corner rounding.
* **B/W Logo Mode:** Alpha-aware luminance thresholding (`1` to `254`), color fill selector, and an **Invert** toggle for tracing light logos on transparent or dark backgrounds.
* **Color Posterize Mode:** Deterministic K-Means++ palette quantization (`2` to `8` flat colors) with **Stacked (No Gaps)** or **Cutout (Flat Layers)** output, optional border-sampled **Auto-Remove Border BG**, and a 3x3 smoothing pass for JPEG noise.
* **Fine Curve Controls:** Adjust **Max Trace Resolution** (`256px` to `1200px`), **Turd Size** (`0` to `40`), **Alpha Max** (`0.00` to `1.33`), **Opt Tolerance** (`0.05` to `1.00`), active tracer engine (`Auto`, `Potrace WASM`, or `Built-in JS`), and transparent or solid SVG backgrounds.
* **Live Layers & Palette Editor:** Recolor individual vector layers instantly without re-tracing, toggle layer visibility, click hex values to copy them, or export visible swatches as `:root` CSS variables.
* **Visual Inspection Tools:** Drag-and-drop, file picker, or `Ctrl+V` clipboard paste, three built-in sample graphics (**Mono Crest**, **Color Badge**, **Ink Sketch**), an interactive **Split Compare** slider, **Wireframe** path overlay, checkerboard/dark/light preview backdrops, and zoom controls (`50%` to `300%` plus **Fit**).
* **Clean Exports:** Download `.svg`, copy or inspect raw SVG markup, and export rasterized **2x** or **4x PNG** renders.

## Notes & Best Practices

* **Input Quality:** Flat logos, icons, and high-contrast ink sketches generally produce the cleanest paths. Photographs and soft gradients work best when simplified with **Color Posterize** (`4` to `8` colors) and **Smooth JPEG Noise** enabled.
* **Offline & CDN Behavior:** Image processing stays local in the browser. In **Auto** mode, the app attempts to fetch `esm-potrace-wasm@0.5.1` from CDN once; if offline or blocked, it switches to the built-in JavaScript engine automatically.

## Repository Structure

```text
vectorforge/
├── index.html          # Controls, live preview viewport, stats bar, and export UI
├── css/
│   └── theme.css       # Studio palette, checkerboard, wireframe, and split slider styles
├── js/
│   ├── samples.js      # Procedural canvas samples (Mono Crest, Color Badge, Ink Sketch)
│   ├── tracer.js       # Potrace WASM loader, JS contour tracer, K-Means++, and SVG builder
│   └── app.js          # UI wiring, clipboard paste, palette recoloring, and exports
└── README.md           # Project documentation