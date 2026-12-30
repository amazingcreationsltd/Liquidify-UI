<div align="center">

# liquidify

**Apple-inspired liquid glass UI simulation for lightweight web-based rendering.**

Physically modelled Snell's Law refraction, radial lens magnification, smooth chromatic dispersion, and directional specular rim lighting — drop it onto any `<div>` with zero dependencies.

<p>
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/dependencies-0-09090b?style=flat-square" />
  <img alt="Rendering" src="https://img.shields.io/badge/rendering-SVG%20%2B%20Canvas-161619?style=flat-square" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-09090b?style=flat-square" />
</p>

[Demo](#demo) · [Playground](#interactive-playground) · [Quick Start](#quick-start) · [Options](#configuration) · [JS API](#javascript-api) · [How It Works](#how-it-works)

</div>

---

## Demo

<p align="center">
  <a href="./assets/demo.mp4">
    <img src="./assets/demo.gif" alt="Liquidify UI live liquid glass demo" width="100%" />
  </a>
  <br />
  <sub>Click preview to open the full HD <a href="./assets/demo.mp4">demo video (MP4)</a>.</sub>
</p>

---

## Highlights

- **Snell's Law Bevel Refraction** — Computes a real 128-sample squircle surface normal and ray-deflection table (`IOR = 1.5`) rendered to a dynamic `<feDisplacementMap>`.
- **Radial Lens Magnification** — Gently zooms the interior behind the glass like a physical convex lens, seamlessly blended into the beveled edge.
- **Smooth Chromatic Dispersion** — 3-channel RGB displacement with soft per-channel Gaussian feathering and cubic smoothstep prism falloff along the rim.
- **Directional Rim Lighting** — Dynamic key light + opposite internal bounce highlight, synced between the SVG specular map and a crisp 1px masked CSS border stroke.
- **Live Playground & Code Export** — Drag the glass surface across photography, tune 10 optical sliders, inspect the live Displacement / Specular / Profile maps, and copy ready-to-paste HTML, CSS, and JS.
- **Lightweight & Zero Dependencies** — Plain HTML, CSS, and vanilla JavaScript. Works offline and over `file://`.

---

## Quick Start

1. Copy [`liquid-glass.css`](./liquid-glass.css) and [`liquid-glass.js`](./liquid-glass.js) into your project.
2. Add the `liquid-glass` class and `data-liquid-glass` attribute to any `<div>`:

```html
<div class="liquid-glass" data-liquid-glass data-radius="48" data-frost="2.5" data-tint="0.10" data-scale="1.3" data-bevel-width="17" data-lens-depth="82" data-chromatic="0.40" data-zoom="1.10" data-light-angle="48" data-light-intensity="0.70">Your content here</div>

<link rel="stylesheet" href="liquid-glass.css" />
<script src="liquid-glass.js"></script>
```

Elements with `data-liquid-glass` initialize automatically on `DOMContentLoaded` and resize responsively via `ResizeObserver`.

---

## Configuration

Every parameter can be configured via `data-*` attributes or passed to `LiquidGlass.create(element, options)`:

| Option | HTML Attribute | Default | Range | Description |
| :--- | :--- | :---: | :---: | :--- |
| `radius` | `data-radius` | `48` | `8` – `48` | Outer rounded corner radius (`px`) |
| `frost` | `data-frost` | `2.5` | `0` – `15` | Underlying Gaussian blur behind the lens (`px`) |
| `tint` | `data-tint` | `0.10` | `0.00` – `0.60` | Surface tint alpha over the backdrop |
| `scaleMultiplier` | `data-scale` | `1.3` | `0.0` – `3.0` | Overall pixel displacement multiplier |
| `bevelWidth` | `data-bevel-width` | `17` | `4` – `60` | Rim spread width inward from the edge (`px`) |
| `lensDepth` | `data-lens-depth` | `82` | `10` – `100` | Steepness of the squircle refraction angle |
| `chromatic` | `data-chromatic` | `0.40` | `0.00` – `1.00` | Edge RGB wavelength dispersion intensity |
| `zoom` | `data-zoom` | `1.10` | `1.00` – `1.35` | Radial magnification factor across the interior |
| `lightAngle` | `data-light-angle` | `48` | `0` – `360` | Directional light angle hitting corners & border (`deg`) |
| `lightIntensity` | `data-light-intensity` | `0.70` | `0.00` – `1.50` | Strength of the directional specular rim highlight |
| `saturate` | — | `1.55` | — | Post-refraction color saturation inside the SVG filter |
| `mode` | — | `'dark'` | `'dark'` \| `'light'` | Glass tone transfer curve preset |

### Built-in Playground Presets

| Preset | `chromatic` | `bevelWidth` | `lensDepth` | `scale` | `radius` | `frost` | `zoom` | `lightAngle` | `lightIntensity` | `tint` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Subtle** | `0.15` | `14` | `26` | `0.8` | `24` | `4.0` | `1.03` | `48°` | `0.45` | `0.12` |
| **Default** | `0.40` | `17` | `82` | `1.3` | `48` | `2.5` | `1.10` | `48°` | `0.70` | `0.10` |
| **Prism** | `0.90` | `34` | `64` | `1.6` | `36` | `1.5` | `1.12` | `35°` | `1.05` | `0.04` |

---

## JavaScript API

For dynamic UI elements, modals, or framework integrations (React, Vue, Svelte):

```js
const el = document.querySelector('#my-glass');

// Create an instance
const glass = LiquidGlass.create(el, {
  radius: 48,
  frost: 2.5,
  tint: 0.1,
  scaleMultiplier: 1.3,
  bevelWidth: 17,
  lensDepth: 82,
  chromatic: 0.4,
  zoom: 1.1,
  lightAngle: 48,
  lightIntensity: 0.7
});

// Update options live
glass.setOptions({ lightAngle: 120, zoom: 1.15 });

// Force texture regeneration after manual layout changes
glass.update();

// Clean up SVG filter & observers
glass.destroy();
```

### Exposed Methods

| Method | Purpose |
| :--- | :--- |
| `LiquidGlass.create(el, opts)` | Attaches liquid glass filter & returns `{ update, setOptions, destroy }` |
| `LiquidGlass.generateMaps(w, h, r, dpr, bevel, depth, chroma, zoom, angle, intensity)` | Generates cached displacement & specular data URLs |
| `LiquidGlass.initAuto()` | Initializes all elements with `[data-liquid-glass]` |
| `LiquidGlass.computeRefractionProfile(rimWidth, lensHeight)` | Returns the `Float32Array` Snell ray-deflection profile |
| `LiquidGlass.squircleProfile(x)` | Evaluates the superellipse lens height curve |

---

## How It Works

```text
  Backdrop Content
        │
        ▼
 ┌───────────────┐
 │ feGaussianBlur│  frost blur
 └───────┬───────┘
         │
         ├──► feDisplacementMap (R - Δ) ──► feGaussianBlur ──► Red
         ├──► feDisplacementMap (G)     ─────────────────────► Green
         └──► feDisplacementMap (B + Δ) ──► feGaussianBlur ──► Blue
         │
         ▼
   Additive Recombine + Saturate + Tone Transfer
         │
         ▼
   Screen Blend (Specular Rim & Smoothstep Prism Map)
         │
         ▼
   CSS ::after 1px Directional Gradient Border Mask
```

1. **Signed Distance Field (SDF)** computes distance to the rounded border and outward normal `(nx, ny)` per pixel on an offscreen `<canvas>`.
2. **Radial Magnification** pulls interior pixels inward from the element center by `1 - 1 / zoom`, while **Snell's Law** linearly interpolates the squircle refraction profile inside `bevelWidth`.
3. **LRU Map Cache** caches up to 25 generated texture sets so repeated sizes and states update instantaneously.

---

## Interactive Playground

Open [`index.html`](./index.html) directly in a browser (no build step required):

- **Playground** — Drag the glass surface over photography, switch between `Liquid Glass` and `Standard blur`, apply presets, and tune all 10 optical sliders.
- **Depth & Optical Maps** — Inspect the generated **Displacement Map**, **Specular Rim Map**, and live **Refraction Profile** canvas curve.
- **Code Export** — Syntax-highlighted (`Highlight.js`) editor blocks for `index.html`, `liquid-glass.css`, and `liquid-glass.js`, synced live with your slider values and ready to copy in one click.

---

## Browser Support

| Browser | Status |
| :--- | :--- |
| **Chrome / Edge / Arc / Brave** | Full SVG `backdrop-filter: url(#...)` support |
| **Safari / Firefox** | Graceful fallback to frosted `backdrop-filter: blur(18px) saturate(160%)` via `@supports` |

> **Tip:** Chromium browsers provide the fullest visual fidelity for SVG `feDisplacementMap` inside `backdrop-filter`.

---

## Project Structure

```text
liquidify/
├── assets/
│   ├── demo.gif       # Auto-playing README preview
│   └── demo.mp4       # Full HD demo video
├── index.html         # Interactive playground, live depth maps & code exporter
├── liquid-glass.css   # Minimalist glass base styles, directional rim stroke & fallback
├── liquid-glass.js    # Zero-dependency refraction, zoom & dispersion engine
└── README.md          # Documentation
```

---

## License

MIT — free to use, modify, and ship in personal and commercial projects.
