# Stealth Clean: Undercover Janitor — Complete Game Documentation

> A zero-backend, mobile-portrait (`9:16`) top-down 3D stealth-cleaning arcade game built with **Next.js 15**, **Three.js**, **Motion** (`motion/react`), **TypeScript**, and **Web Audio API**.

---

## 1. Project Overview

* **Title:** Stealth Clean: Undercover Janitor
* **Genre:** Top-Down 3D Stealth Action / Puzzle-Cleaning Arcade
* **Orientation:** Mobile Portrait (`9:16` frame on desktop, full viewport on mobile with safe-area insets)
* **Backend:** None — 100% client-side (`localStorage` saves progress, unlocked shifts, stars, best times, total Soap collected, and mute state)
* **Levels:** 5 handcrafted shifts (all currently unlocked in **Select Level**)
* **Static Export:** Configured with `output: "export"` for zero-server deployment (GitHub Pages, Vercel, Netlify)

---

## 2. Tech Stack & Dependencies

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | **Next.js 15** (`App Router`) | Routing, fonts, static export build, LAN dev config (`allowedDevOrigins`) |
| **Language** | **TypeScript 5** (`strict: true`) | Type-safe simulation, level definitions, UI snapshot contracts |
| **3D Engine** | **Three.js** (`0.171.x`) | WebGL rendering, angled top-down camera, soft shadows, spotlights, raycasted vision cones, 3D mascot/guard rigs, particle pools |
| **UI Animation** | **Motion** (`motion/react` `12.x`) | Spring modals, floating comic `?`/`!` guard badges, toast pills, quota pop animations, mascot halo/ray/star animations |
| **Styling** | **CSS3** (`globals.css`) | 3D beveled arcade buttons, glass HUD grids, safe-area padding, animated bubble backdrop, responsive `9:16` layout |
| **Typography** | **Google Fonts** (`Fredoka`, `Rubik`) | Chunky display headings/counters (`Fredoka`) and crisp UI labels (`Rubik`) via `next/font/google` |
| **Audio** | **Web Audio API** (`SoundFX`) | Procedural SFX with zero external MP3 files (scrub, trash, clean, soap, alert, slip, spray, switch, exit, victory, caught) |
| **Persistence** | **Browser `localStorage`** | Saves `unlockedLevel`, `totalGems` (Soap), `muted`, and per-level `{ stars, bestTime }` |

---

## 3. Skills & Engineering Concepts Demonstrated

* **Game Loop & Real-Time Simulation:** Fixed/clamped `requestAnimationFrame` delta loop (`dt <= 0.05s`) separated cleanly from React UI state.
* **Pathfinding (`src/game/pathfinding.ts`):** Grid-based **A\*** pathfinding with corner-cutting prevention, nearest-walkable fallback, and `Float32Array` / `Uint8Array` typed arrays for low GC pressure.
* **2D Line-of-Sight & Raycasting:** Grid ray marching (`castRay` & `hasLineOfSight`) to clip guard and camera vision cones accurately against walls and crates.
* **Finite State Machine (Guard AI):**
  * `patrol` — Sweeps flashlight along A\* waypoint loops
  * `suspicious` (`?`) — Triggered by seeing a freshly cleaned mess, hearing Lure Spray, or close 360° surrounding awareness behind/beside the guard
  * `alert` (`!`) — Triggered by direct sight, close proximity (`<= 1.35` tiles), or a security camera spotting the mascot (radios nearby guards within `6.8` tiles)
  * `stunned` (`✦`) — Triggered when slipping on a deployed **Soap Slick** trap (`3.5s` stun)
* **Procedural 3D Asset & Texture Generation:**
  * Dynamic `CanvasTexture` generators for concrete tiles, industrial honeycomb hex floors, hazard-striped wooden crates, beveled stone walls, the mascot's LED pixel visor expressions, the cute pink soap bar face, and soft radial soap bubbles.
  * Custom cartoon ink outlines via inverted `BackSide` meshes (`addOutline`) for comic-arcade readability.
* **Object Pooling & Memory Discipline:** Pre-allocated pools for cyan soap bubbles (`Sprite`) and 4-point sparkle bursts (`ExtrudeGeometry` stars).
* **Mobile UX & Touch Engineering:** `Raycaster` pointer-to-ground drag steering, `touch-action: manipulation` on buttons, `touch-action: none` isolated strictly to the WebGL canvas, `env(safe-area-inset-*)` HUD spacing, and `allowedDevOrigins` for LAN mobile testing.
* **Decoupled React/Three.js Architecture:** Throttled HUD snapshot push (`onHud`) bridges Three.js simulation state to Motion-powered React overlays without re-rendering the 3D scene via React.

---

## 4. CSS Techniques & UI Design (`src/app/globals.css`)

* **CSS Custom Properties (`:root`):** Centralized dark stealth-arcade palette (`--accent`, `--blue`, `--emerald`, `--amber`, `--orange`, `--danger`, etc.).
* **Responsive `9:16` Portrait Shell:** `width: min(100vw, calc(100vh * 9 / 16))` centered on desktop, full-bleed on mobile (`@media (max-width: 560px)`).
* **Overlap-Proof Grid HUD & Gadget Bar:**
  * Top HUD uses `grid-template-columns: 1fr auto 1fr` with `flex-shrink: 0` pills so `0/7`, `🧼 0`, `LVL / timer`, and `↻ / 🔊 / ⏸` never overlap.
  * Bottom Gadget Bar uses `grid-template-columns: auto 1fr auto` aligned along one horizontal midline.
* **3D Tactile Pressable Buttons:** Gradient fills + beveled `border-bottom: 4px solid ...` + inner specular top highlight (`inset 0 1px 0 rgba(...)`) + `:active` `translateY(2px)` press feedback.
* **Keyframes & Visual Polish:**
  * `@keyframes btnShine` — Diagonal glossy shimmer sweep across primary CTAs (`pointer-events: none`)
  * `@keyframes floatBubble` — Ambient rising translucent soap bubbles on the Title screen
  * `repeating-linear-gradient` hazard-stripe top trim on the **BUSTED!** modal
  * `repeating-conic-gradient` + `mask-image: radial-gradient(...)` rotating light rays behind the user mascot
  * `backdrop-filter: blur(...)` frosted glass HUD pills and modals
  * `background-clip: text` + `filter: drop-shadow(...)` crisp stacked **`STEALTH CLEAN`** arcade logo

---

## 5. Core Gameplay Mechanics

### Controls
* **Mobile / Mouse:** Tap or drag anywhere on the floor to steer along a curved glowing **yellow-to-orange A\* preview arrow**.
* **Keyboard:** `WASD` / Arrow keys to move · `Space` to drop **Soap Slick** · `E` to fire **Lure Spray** · `P` / `Esc` to pause · `Enter` / `R` to quick-replay on Caught/Win screens.

### Stealth, Balance & Lighting
* **Equal Map-Scaled Light Range:** Dynamically computed from each level's diagonal (`Math.max(4.4, Math.min(6.4, mapDiag * 0.255))`) and applied equally to **both guard flashlights and the mascot's glow**:
  * Level 1 (`12×16`): `5.10` tiles
  * Levels 2–3 (`14×17`): `5.62` tiles
  * Levels 4–5 (`16×18`): `6.14` tiles
* **Moody Dark-vs-Light Contrast:** Lower ambient `HemisphereLight`/`DirectionalLight` with real `THREE.SpotLight` beams and additive raycasted vision cones cutting through dark corridors.
* **Guard Count:** Exactly **2 guards** on every level, spawned at least `8.06–16.16` tiles away from the player.
* **Guard 360° Surrounding Sense:** Guards detect the mascot within a limited surrounding radius (blocked by walls/crates): `1.9` tiles standing still, `2.6` moving, `3.5` mopping—and immediately turn toward them.
* **Progressive Visible Awareness Ring:** Scales down with level (`1.00×` L1 → `0.82×` L2 → `0.64×` L3 → **`0.50×` constant** L4+).
* **Security Cameras:** Do **not** end the game directly—when spotted, the camera flashes red, emits an alarm ring, and sends the **closest non-stunned guard** rushing in `ALERT (!)` mode (`2.2s` cooldown).
* **Lasers & Switches:** Red laser beams trigger caught on contact; step on the linked yellow floor switch to disable them.

### Cleaning Tasks & Collectibles
* **Fluffy Dust Clouds (`spill`):** Multi-puff billowing cream/tan comic dust clouds — auto-scrubs in `1.0s`.
* **Trash (`trash`):** Soda can + crumpled paper — instant pickup on contact.
* **Graffiti (`graffiti`):** Glowing wall/floor mark — wipes in `1.4s`.
* **Footprints (`footprint`):** Left periodically by patrolling guards — cleans in `0.65s`.
* **Shining Compulsory Beacons:** Uncleaned required tasks glow with pulsing floor rings and soft vertical light pillars until the exit quota is reached.
* **Pink Soap Bar Collectibles:** Cute smiling 3D pink soap bars with orbiting cyan bubbles on glowing pedestals (saved across sessions).

---

## 6. Levels Summary

| Level | Name | Theme | Grid | Quota | Hazards |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **1** | The Night Shift Begins | `office` | `12×16` | `7 / 9` | 2 Guards |
| **2** | Warehouse Spillover | `warehouse` | `14×17` | `10 / 13` | 2 Guards (leave footprints) |
| **3** | High-Tech Server Clean | `server` | `14×17` | `11 / 14` | 2 Guards, 1 Camera, 1 Laser + Switch |
| **4** | Museum of Smudges | `museum` | `16×18` | `13 / 16` | 2 Guards (footprints), 1 Camera, 2 Lasers + Switches |
| **5** | The CEO's Penthouse | `penthouse` | `16×18` | `15 / 18` | 2 Guards (footprints), 2 Cameras, 4 Lasers + Switches |

---

## 7. File Structure

```text
GAME/
├── public/
│   └── mascot.webp                  # User's 3D blue cleaner mascot (Title & Victory)
├── src/
│   ├── app/
│   │   ├── globals.css              # Arcade UI styles, grids, animations, responsive 9:16 layout
│   │   ├── layout.tsx               # Root layout, Google Fonts (Fredoka & Rubik), viewport meta
│   │   └── page.tsx                 # Entry page rendering <StealthCleanGame />
│   ├── components/
│   │   ├── MascotBadge.tsx          # Hero mascot stage with rays, halo, and twinkling stars
│   │   └── StealthCleanGame.tsx     # Game shell, HUD, gadget bar, comic badges, modals
│   └── game/
│       ├── audio.ts                 # Web Audio API procedural sound effects
│       ├── engine.ts                # Core Three.js scene, lighting, AI, physics, loop, HUD bridge
│       ├── levels.ts                # 5 handcrafted levels (2 guards each)
│       ├── models.ts                # 3D Mascot, Guard, Pink Soap Bar, Dust Cloud, Laser Emitter
│       ├── pathfinding.ts           # Grid A* pathfinder & 2D LOS raycasting
│       ├── textures.ts              # Procedural CanvasTextures (floors, crates, walls, faces)
│       └── types.ts                 # Shared TypeScript interfaces
├── next.config.mjs                  # Static export + allowedDevOrigins for LAN mobile testing
├── package.json                     # Next.js, Three.js, Motion, TypeScript dependencies
├── tsconfig.json                    # Strict TypeScript config
├── README.md                        # Quick-start overview
└── GAME_DOCUMENTATION.md            # This full technical & design document
```

---

## 8. Running & Deploying

```powershell
# Install dependencies
npm install

# Run locally (desktop)
npm run dev

# Run for mobile testing on same Wi-Fi
npx next dev -H 0.0.0.0

# Typecheck
npx tsc --noEmit

# Production static build (outputs to out/)
npm run build
```

* **Desktop:** `http://localhost:3000`
* **Mobile (same Wi-Fi):** `http://<YOUR_PC_LAN_IP>:3000`
* **Hosting:** Deploy directly to **Vercel**, **Netlify**, or **GitHub Pages** (`out/` folder).
