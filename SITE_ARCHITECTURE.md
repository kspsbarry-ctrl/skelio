# 素樞 SKELIO — Website Architecture & Design System

**3D Specimen Collection Game (chest pulls · collection tracker · 3D-model-only)**

---

## 1. Site Structure & Page Flow

`index.html` is a collection game: visitors open chests to collect specimens, then turn each one in 3D on a tree-ring pedestal. `showcase.html` is the older close-up viewer, and `index-terrarium-backup.html` keeps the previous glass-terrarium cover page. Every specimen is shown only as a 3D `.glb` model.

### 1.1 Pages

| Page | Role | Core Elements & User Actions |
| :--- | :--- | :--- |
| **Collection game**<br>`index.html` (`#CODE` / `?id=CODE`) | Main page | Logo, collection progress (`圖鑑 n/12`), sound and reset buttons; 3D specimen on a tree-ring pedestal with rarity glow; info panel (rarity, stars, count owned, code, name, Latin name, size, origin, summary, price, share, 高細節); 開箱 button with pity counter, ‹ › arrows and a card per specimen. |
| **Specimen studio**<br>`showcase.html#CODE` | Older close-up viewer | Dark stage, model switcher, orbit drag, wheel/arrow navigation. |
| **Terrarium (backup)**<br>`index-terrarium-backup.html` | Previous cover page | Glass terrarium (`生態箱.glb`) with specimens seated inside. Not linked from the game. |

### 1.2 Game Rules (`index.html`)

- **Rarity:** `rarity:'SSR'` in `specimens.js` wins; otherwise by price: ≥ NT$2,500 → SSR, ≥ NT$1,000 → SR, else R.
- **Odds per pull:** SSR 8 %, SR 32 %, R 60 %; then a random specimen of that rarity. A duplicate is re-drawn once with 50 % chance while that rarity still has uncollected specimens.
- **Pity:** after 9 R pulls in a row, the 10th is at least SR.
- **Save:** `localStorage['skelio.dex.v1']` = `{ owned:{code:count}, seen:{code:true}, pulls, pity }`; sound setting in `skelio.mute`. A pull is saved before the chest opens.
- **Locked specimens** show as a flat grey silhouette with `？？？` until collected; a completed collection marks the progress bar `完成`.

---

## 2. Visual Design System

Taken from the key visual (`assets/kv/`) and nature elements (`assets/elements/`).

### 2.1 Color Palette

| Token | Value | Application |
| :--- | :--- | :--- |
| `--paper` | `#f6f7f1` | Page background |
| `--ink` | `#2c4219` | Logo moss green; main text, outlines |
| `--lime` | `#74c934` | 開箱 button, progress bar |
| `--grey` / `--r` | `#8e9699` | Ink-blot grey; R rarity, silhouettes |
| `--sr` | `#5fb428` | SR rarity |
| `--mute` | `#66705f` | Secondary text (4.8:1 on paper) |
| — | `#3d7a18` | Latin names (darker green, 4.9:1 on paper) |
| `--wood` / `--ssr` | `#9a4630` / `#a2482f` | Wood red; SSR rarity, codes, NEW tags |

Buttons and cards use irregular ink-blot radii (`--blob-a/b/c`); the 開箱 button slowly morphs between them.

### 2.2 Typography

- **Chinese:** `'Huninn'` (rounded, matches the ink blots).
- **English & numbers:** `'Macondo'` (Art Nouveau, matches the logo).

### 2.3 Elements

| File | Use |
| :--- | :--- |
| `assets/elements/tree-ring.webp` | 3D pedestal top; its traced outline is extruded into the solid wood side; owned-card background |
| `assets/elements/bark.webp` | Locked-card background |
| `assets/elements/wood-edge.webp` | Right-hand border (top corner on phones) |
| `assets/elements/scapes.webp` | Swaying stems, bottom-left and on the chest screen |
| `assets/kv/beetle-*.png` | Background emblem, chest emblem, page icon (`icon-180.png`) |

---

## 3. Interaction & Fault-Tolerance Design

| Interaction / Guard | Behavior |
| :--- | :--- |
| **Orbit & zoom** | Drag to rotate with inertia; wheel or two-finger pinch zoom (`0.45×–1.6×`); slow auto-rotate after 3 s idle. |
| **Keyboard** | Space/Enter opens a chest (or the ready chest); ← → switch specimen. Space/Enter on a focused card or tool button works that button instead. Holding a key down does not repeat: the ready chest waits for a fresh press. |
| **Chest sequence** | Chest shakes while the model loads (at least 1.6 s); glow steps grey → green → red for SR/SSR; click to open → flash → 3D spin-in and rank/name/NEW banner. |
| **Layout fitting** | Portrait screens and phones held sideways measure the free space between the top bar and the info/buttons and fit the camera to it; narrower landscape screens pull the camera back, and when the chest button and cards reach past the middle (e.g. 800×600) the pedestal is fitted above them. |
| **High detail** | For `.lod.glb` specimens, 高細節 loads the full model (`.br`, then `.gz`); the button only appears when a HEAD request finds one on the server. |
| **Boot guards** | `file:` → `請以 Live Server 開啟…`; missing three.js → `3D 程式庫載入失敗`; missing data → `標本資料載入失敗`; no WebGL → `此瀏覽器不支援 WebGL`; context loss → `顯示中斷`. |
| **Share** | On touch screens 分享 opens the system share sheet; elsewhere it copies the `#CODE` link. |
| **Loading** | The centre status shows the download percentage of the specimen being opened. |
| **Shared links** | Opening a `#CODE` link to an uncollected specimen shows a toast inviting the visitor to pull. |
| **Battery** | 3D drawing pauses while the chest screen covers the stage. |
| **Model cache** | In-flight promises are shared per specimen; only the current specimen and two neighbours each side stay in memory. |

All animations respect `prefers-reduced-motion: reduce`.

---

## 4. Files & Libraries

1. **`specimens.js`** — `window.SKELIO.specimens`: `code`, `name`, `latin`, `model`, `price`, `size`, `origin`, `summary`, optional `rarity`, `retired:true` to hide one.
2. **`models/`** — one `.glb` per specimen (mostly Draco-compressed); three large ones ship as light `.lod.glb` (meshopt).
3. **`lib/`** — served locally so the page needs no CDN:
   - `lib/three/` — three.js r128 with `GLTFLoader` and `DRACOLoader` (MIT, from the `three@0.128.0` npm package)
   - `lib/draco/` — Draco decoder (wasm + JS fallback) from the same package
   - `lib/meshopt_decoder.js`, `lib/brotli/` — for `.lod.glb` and `.br` models
   - `lib/fonts/` — Huninn and Macondo woff2 (SIL OFL, from `@fontsource`), split by `unicode-range` so only the characters in use download
   Nothing is loaded from another host.
4. **Offline / home screen:** `manifest.webmanifest` (icons `assets/kv/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`) and `sw.js`. The service worker fetches the page and `specimens.js` from the network first, serves versioned models (`?v=`) from cache, and refreshes images, fonts and libraries in the background. Bump `VERSION` in `sw.js` to force everyone to re-download.
5. **Local testing:** run `python -m http.server` in the project folder (or VS Code Live Server) and open `http://localhost:8000/`.
