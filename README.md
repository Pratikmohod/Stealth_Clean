# Stealth Clean: Undercover Janitor

A zero-backend, top-down 2D stealth-cleaning arcade game built with **HTML5 Canvas**, **CSS3**, and **Vanilla JavaScript**. Designed for a mobile-portrait (`9:16`) layout with desktop keyboard support.

## Features
- **Tap-to-Move & Drag-to-Steer** using grid-based **A\*** pathfinding with a yellow dotted preview path
- **Keyboard Controls:** `WASD` / Arrow keys to move, `Space` for **Soap Slick**, `E` for **Lure Spray**, `P` / `Esc` to pause
- **Stealth AI:** Patrol, Suspicious (`?`), Alert (`!`), and Stunned guard states with wall-clipped raycasted vision cones
- **Auto-Cleaning:** Spills, muddy footprints, trash, and graffiti with progress rings, suds, and sparkles
- **Hazards & Gadgets:** Sweeping security cameras, laser tripwires with floor switches, Soap Slick traps, and Lure Spray noise rings
- **5 Playable Levels** (all currently unlocked in Select Level)
- **Procedural Web Audio SFX** with mute toggle (no external audio files)
- **Zero Backend:** Progress, stars, best times, and Soap Gems persist in `localStorage`

## How to Run
Open `index.html` directly in any modern browser—no build step, server, or backend required.

## Project Structure
- `index.html` — Game shell, HUD, and UI overlays
- `style.css` — Mobile-portrait responsive styles and theme
- `game.js` — Core 60 FPS loop, AI, simulation, renderer, and `localStorage` persistence
- `levels.js` — 5 handcrafted level layouts and hazard placements
- `pathfinding.js` — Grid A\* pathfinder and 2D line-of-sight raycasting
- `audio.js` — Web Audio procedural sound effects engine
