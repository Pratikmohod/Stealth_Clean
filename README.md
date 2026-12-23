# Stealth Clean: Undercover Janitor (Next.js + Three.js + Motion)

A zero-backend, top-down 3D stealth-cleaning arcade game built with **Next.js (App Router)**, **Three.js**, and **Motion** (`motion/react`). Features a custom 3D **blue Cleaner Mascot** with LED pixel visor expressions, white cap, spinning silver 4-point Clean Star, and sweeping mop.

## Tech Stack
- **Next.js 15** (App Router, TypeScript, static export enabled)
- **Three.js** — Top-down angled 3D scene, real-time soft shadows, procedural industrial concrete/hex floors & hazard-striped wooden crates, raycasted vision cones, glowing cyan bubble trails, curved yellow-to-orange path preview arrows, expanding orange noise rings, and diamond Soap Gems
- **Motion (`motion/react`)** — Spring-animated HUD, comic `?` / `!` guard badges projected from 3D world space, animated mascot hero card, toast pills, and modal transitions
- **Zero Backend** — All progress, stars, best times, and Soap Gems persist in `localStorage`

## Controls
- **Tap / Drag** on the floor to sneak along a curved A\* preview arrow
- **Keyboard:** `WASD` / Arrow keys to move, `Space` to drop **Soap Slick**, `E` to trigger **Lure Spray**, `P` / `Esc` to pause
- **All 5 levels** are currently unlocked in **Select Level**

## Run Locally
```bash
npm install
npm run dev
```

## Production Static Build
```bash
npm run build
```
Outputs a static bundle in `out/` ready for GitHub Pages, Vercel, or Netlify.
