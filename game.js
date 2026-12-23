// Stealth Clean: Undercover Janitor — Zero-backend HTML5 Canvas 2D Engine
(function () {
  "use strict";

  const SAVE_KEY = "stealth_clean_save_v1";
  const THEMES = {
    office: {
      floorA: "#1c283b",
      floorB: "#202e44",
      gridLine: "rgba(148,163,184,0.08)",
      wallTop: "#334155",
      wallSide: "#0f172a",
      crateTop: "#475569",
      crateSide: "#1e293b",
      crateTrim: "#64748b",
    },
    warehouse: {
      floorA: "#24282e",
      floorB: "#2b3038",
      gridLine: "rgba(255,255,255,0.05)",
      wallTop: "#3b3f46",
      wallSide: "#13161a",
      crateTop: "#92623a",
      crateSide: "#5c3b1f",
      crateTrim: "#b98354",
    },
    server: {
      floorA: "#101f2d",
      floorB: "#142738",
      gridLine: "rgba(34,211,238,0.09)",
      wallTop: "#1f3448",
      wallSide: "#09131c",
      crateTop: "#1e293b",
      crateSide: "#0a1019",
      crateTrim: "#22d3ee",
    },
    museum: {
      floorA: "#2d2a32",
      floorB: "#36323c",
      gridLine: "rgba(251,191,36,0.08)",
      wallTop: "#4a4354",
      wallSide: "#1c1821",
      crateTop: "#6d5f47",
      crateSide: "#3b3324",
      crateTrim: "#e5c158",
    },
    penthouse: {
      floorA: "#1e2330",
      floorB: "#262c3d",
      gridLine: "rgba(244,199,112,0.08)",
      wallTop: "#3b4254",
      wallSide: "#10141d",
      crateTop: "#5c4a38",
      crateSide: "#2b2118",
      crateTrim: "#fbbf24",
    },
  };

  // DOM References
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const shell = document.getElementById("game-shell");
  const hud = document.getElementById("hud");
  const gadgetBar = document.getElementById("gadget-bar");
  const alertVignette = document.getElementById("alert-vignette");
  const toastEl = document.getElementById("toast");

  const quotaPill = document.getElementById("quota-pill");
  const hudCleaned = document.getElementById("hud-cleaned");
  const hudQuota = document.getElementById("hud-quota");
  const quotaFill = document.getElementById("quota-fill");
  const hudGems = document.getElementById("hud-gems");
  const hudLevel = document.getElementById("hud-level");
  const hudTimer = document.getElementById("hud-timer");
  const btnMute = document.getElementById("btn-mute");
  const btnPause = document.getElementById("btn-pause");
  const btnSoap = document.getElementById("btn-soap");
  const btnSpray = document.getElementById("btn-spray");
  const countSoap = document.getElementById("count-soap");
  const countSpray = document.getElementById("count-spray");
  const hintChip = document.getElementById("hint-chip");

  const screenTitle = document.getElementById("screen-title");
  const screenLevels = document.getElementById("screen-levels");
  const screenPause = document.getElementById("screen-pause");
  const screenCaught = document.getElementById("screen-caught");
  const screenWin = document.getElementById("screen-win");
  const levelGrid = document.getElementById("level-grid");

  const sfx = new window.SoundFX();

  // Persistent Save State
  let save = loadSave();
  sfx.setMuted(save.muted);
  updateMuteIcon();

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
          totalGems: Math.max(0, Number(parsed.totalGems) || 0),
          muted: Boolean(parsed.muted),
          levelStats: parsed.levelStats && typeof parsed.levelStats === "object" ? parsed.levelStats : {},
        };
      }
    } catch (_) {}
    return { unlockedLevel: 1, totalGems: 0, muted: false, levelStats: {} };
  }

  function persistSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  function vibrate(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (_) {}
  }

  // Particle Pool (avoids runtime allocations)
  const MAX_PARTICLES = 150;
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 3,
    color: "#fff",
    kind: "dot", // dot | bubble | star | ring
  }));

  function spawnParticle(x, y, vx, vy, size, life, color, kind = "dot") {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.size = size;
        p.life = life;
        p.maxLife = life;
        p.color = color;
        p.kind = kind;
        return;
      }
    }
  }

  function emitSuds(x, y) {
    const a = Math.random() * Math.PI * 2;
    const spd = 0.4 + Math.random() * 0.9;
    spawnParticle(
      x + (Math.random() - 0.5) * 0.25,
      y + (Math.random() - 0.5) * 0.25,
      Math.cos(a) * spd,
      Math.sin(a) * spd,
      2.5 + Math.random() * 3.5,
      0.45 + Math.random() * 0.25,
      Math.random() > 0.4 ? "#bae6fd" : "#ffffff",
      "bubble"
    );
  }

  function emitSparkles(x, y, count = 10, color = "#fde047") {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const spd = 0.9 + Math.random() * 1.8;
      spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        4 + Math.random() * 3,
        0.55 + Math.random() * 0.3,
        i % 2 === 0 ? color : "#67e8f9",
        "star"
      );
    }
  }

  function emitConfetti(x, y, count = 28) {
    const colors = ["#22d3ee", "#34d399", "#fbbf24", "#fb7185", "#c084fc"];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 3.2;
      spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        4 + Math.random() * 3,
        0.9 + Math.random() * 0.5,
        colors[i % colors.length],
        "star"
      );
    }
  }

  // Runtime Game State
  const state = {
    mode: "title", // title | playing | paused | caught | win
    levelIdx: 0,
    level: null,
    grid: [],
    cols: 12,
    rows: 16,
    time: 0,
    elapsed: 0,
    cleanedCount: 0,
    gemsCollected: 0,
    exitUnlocked: false,
    soapAmmo: 2,
    sprayAmmo: 2,
    soapTraps: [], // { x, y, life }
    noiseRings: [], // { x, y, r, maxR, life, maxLife }
    messes: [],
    gems: [],
    guards: [],
    cameras: [],
    lasers: [],
    player: {
      x: 1.5,
      y: 14.5,
      angle: -Math.PI / 2,
      speed: 3.6,
      path: [],
      mopping: false,
      moving: false,
      animTime: 0,
      radius: 0.32,
      state: "idle", // idle | walk | mop | caught | win
    },
    previewTarget: null,
    pointerDown: false,
    keys: {},
    toastTimer: 0,
    caughtReason: "",
    view: {
      width: 360,
      height: 640,
      tileSize: 28,
      offsetX: 0,
      offsetY: 0,
    },
  };

  function showToast(msg, duration = 2.0) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    state.toastTimer = duration;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return String(m).padStart(2, "0") + ":" + String(rem).padStart(2, "0");
  }

  function parseGrid(mapStrings) {
    return mapStrings.map((row) =>
      row.split("").map((ch) => {
        if (ch === "1") return 1;
        if (ch === "2") return 2;
        return 0;
      })
    );
  }

  function computeViewTransform() {
    const rect = shell.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));

    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padTop = 64;
    const padBottom = 68;
    const padSide = 10;
    const availW = Math.max(100, w - padSide * 2);
    const availH = Math.max(100, h - padTop - padBottom);
    const tileSize = Math.floor(Math.min(availW / state.cols, availH / state.rows));

    state.view.width = w;
    state.view.height = h;
    state.view.tileSize = Math.max(14, tileSize);
    state.view.offsetX = Math.floor((w - state.cols * state.view.tileSize) / 2);
    state.view.offsetY = Math.floor(padTop + (availH - state.rows * state.view.tileSize) / 2);
  }

  function screenToTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - state.view.offsetX) / state.view.tileSize,
      y: (sy - state.view.offsetY) / state.view.tileSize,
    };
  }

  function tileToScreen(tx, ty) {
    return {
      x: state.view.offsetX + tx * state.view.tileSize,
      y: state.view.offsetY + ty * state.view.tileSize,
    };
  }

  function loadLevel(index) {
    const idx = Math.max(0, Math.min(window.LEVELS.length - 1, index));
    const def = window.LEVELS[idx];

    state.levelIdx = idx;
    state.level = def;
    state.grid = parseGrid(def.map);
    state.rows = state.grid.length;
    state.cols = state.grid[0].length;
    state.elapsed = 0;
    state.cleanedCount = 0;
    state.gemsCollected = 0;
    state.exitUnlocked = false;
    state.soapAmmo = def.soapStart;
    state.sprayAmmo = def.sprayStart;
    state.soapTraps = [];
    state.noiseRings = [];
    state.previewTarget = null;
    state.pointerDown = false;
    state.caughtReason = "";

    for (let i = 0; i < MAX_PARTICLES; i++) particles[i].active = false;

    state.messes = def.messes.map((m) => ({
      x: m.x,
      y: m.y,
      type: m.type, // spill | trash | graffiti | footprint
      progress: 0,
      duration: m.type === "trash" ? 0 : m.type === "graffiti" ? 1.5 : m.type === "footprint" ? 0.65 : 1.05,
      cleaned: false,
      cleanedAt: -10,
      seed: Math.random() * 100,
    }));

    state.gems = def.gems.map((g) => ({
      x: g.x,
      y: g.y,
      collected: false,
    }));

    state.guards = def.guards.map((g) => {
      const start = g.waypoints[0];
      const next = g.waypoints[1] || start;
      return {
        x: start.x,
        y: start.y,
        angle: Math.atan2(next.y - start.y, next.x - start.x),
        targetAngle: Math.atan2(next.y - start.y, next.x - start.x),
        speed: g.speed,
        visionDist: g.visionDist,
        fovRad: (g.fovDeg * Math.PI) / 180,
        leavesFootprints: Boolean(g.leavesFootprints),
        footprintTimer: 1.8,
        waypoints: g.waypoints.map((w) => ({ x: w.x, y: w.y })),
        wpIdx: g.waypoints.length > 1 ? 1 : 0,
        path: [],
        state: "patrol", // patrol | suspicious | alert | stunned
        timer: 0,
        suspicionTarget: null,
        animTime: Math.random() * 10,
      };
    });

    state.cameras = def.cameras.map((c) => ({
      x: c.x,
      y: c.y,
      baseAngle: c.baseAngle,
      angle: c.baseAngle,
      sweepRad: (c.sweepDeg * Math.PI) / 180,
      speed: c.speed,
      range: c.range,
      fovRad: (c.fovDeg * Math.PI) / 180,
      phase: Math.random() * Math.PI * 2,
    }));

    state.lasers = def.lasers.map((l) => ({
      id: l.id,
      x1: l.x1,
      y1: l.y1,
      x2: l.x2,
      y2: l.y2,
      switchPos: { x: l.switchPos.x, y: l.switchPos.y },
      active: l.active !== false,
    }));

    state.player = {
      x: def.spawn.x,
      y: def.spawn.y,
      angle: -Math.PI / 2,
      speed: 3.6,
      path: [],
      mopping: false,
      moving: false,
      animTime: 0,
      radius: 0.3,
      state: "idle",
    };

    computeViewTransform();
    updateHUD();
    hintChip.textContent =
      idx === 0
        ? "Tap or drag to move"
        : state.lasers.length > 0
        ? "Flip yellow switches for lasers"
        : "Watch guard vision cones";
    alertVignette.classList.remove("danger");
  }

  function startLevel(idx) {
    sfx.unlock();
    loadLevel(idx);
    state.mode = "playing";
    hideAllScreens();
    hud.classList.remove("hidden");
    gadgetBar.classList.remove("hidden");
    showToast(`Shift ${state.level.id}: ${state.level.name}`, 2.1);
  }

  function hideAllScreens() {
    screenTitle.classList.add("hidden");
    screenLevels.classList.add("hidden");
    screenPause.classList.add("hidden");
    screenCaught.classList.add("hidden");
    screenWin.classList.add("hidden");
  }

  function showTitle() {
    state.mode = "title";
    hideAllScreens();
    hud.classList.add("hidden");
    gadgetBar.classList.add("hidden");
    alertVignette.classList.remove("danger");
    screenTitle.classList.remove("hidden");

    const completed = Object.keys(save.levelStats).length;
    document.getElementById("title-progress").textContent = `${completed} / ${window.LEVELS.length}`;
    document.getElementById("title-gems").textContent = `💎 ${save.totalGems}`;
  }

  function showLevelSelect() {
    hideAllScreens();
    hud.classList.add("hidden");
    gadgetBar.classList.add("hidden");
    screenLevels.classList.remove("hidden");
    levelGrid.innerHTML = "";

    window.LEVELS.forEach((lvl, i) => {
      const unlocked = true;
      const stats = save.levelStats[lvl.id];
      const stars = stats ? "⭐".repeat(stats.stars) + "☆".repeat(3 - stats.stars) : unlocked ? "☆☆☆" : "🔒";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-item";
      btn.disabled = !unlocked;
      btn.innerHTML = `
        <div class="level-item-num">${lvl.id}</div>
        <div class="level-item-info">
          <div class="level-item-title">${lvl.name}</div>
          <div class="level-item-meta">Quota: ${lvl.quota} messes${stats ? " · Best " + formatTime(stats.bestTime) : ""}</div>
        </div>
        <div class="level-item-stars">${stars}</div>
      `;
      btn.addEventListener("click", () => startLevel(i));
      levelGrid.appendChild(btn);
    });
  }

  function updateHUD() {
    if (!state.level) return;
    hudCleaned.textContent = state.cleanedCount;
    hudQuota.textContent = state.level.quota;
    const pct = Math.min(100, (state.cleanedCount / state.level.quota) * 100);
    quotaFill.style.width = pct + "%";
    quotaPill.classList.toggle("ready", state.exitUnlocked);
    hudGems.textContent = state.gemsCollected;
    hudLevel.textContent = `LVL ${state.level.id}`;
    hudTimer.textContent = formatTime(state.elapsed);
    countSoap.textContent = state.soapAmmo;
    countSpray.textContent = state.sprayAmmo;
    btnSoap.disabled = state.soapAmmo <= 0 || state.mode !== "playing";
    btnSpray.disabled = state.sprayAmmo <= 0 || state.mode !== "playing";
  }

  function updateMuteIcon() {
    btnMute.textContent = sfx.muted ? "🔇" : "🔊";
  }

  // Gadgets
  function deploySoapSlick() {
    if (state.mode !== "playing" || state.soapAmmo <= 0) return;
    sfx.unlock();
    state.soapAmmo -= 1;
    state.soapTraps.push({
      x: state.player.x,
      y: state.player.y,
      life: 25,
    });
    emitSuds(state.player.x, state.player.y);
    emitSuds(state.player.x, state.player.y);
    emitSuds(state.player.x, state.player.y);
    sfx.trashPickup();
    vibrate(20);
    showToast("Soap Slick placed!", 1.3);
    updateHUD();
  }

  function deployLureSpray() {
    if (state.mode !== "playing" || state.sprayAmmo <= 0) return;
    sfx.unlock();
    state.sprayAmmo -= 1;
    const maxR = 6.2;
    state.noiseRings.push({
      x: state.player.x,
      y: state.player.y,
      r: 0.2,
      maxR,
      life: 0.9,
      maxLife: 0.9,
    });
    sfx.spray();
    vibrate(25);
    let lured = 0;
    for (const g of state.guards) {
      if (g.state === "stunned") continue;
      if (Math.hypot(g.x - state.player.x, g.y - state.player.y) <= maxR) {
        g.state = "suspicious";
        g.timer = 3.8;
        g.suspicionTarget = { x: state.player.x, y: state.player.y };
        g.path = window.Pathfinding.findPath(state.grid, g.x, g.y, state.player.x, state.player.y);
        lured++;
      }
    }
    showToast(lured > 0 ? "Guard distracted!" : "No guard heard the spray", 1.4);
    updateHUD();
  }

  // Trigger Caught / Win
  function triggerCaught(reason) {
    if (state.mode !== "playing") return;
    state.mode = "caught";
    state.player.state = "caught";
    state.caughtReason = reason;
    sfx.caught();
    vibrate([90, 40, 120]);
    alertVignette.classList.add("danger");

    document.getElementById("caught-reason").textContent = reason;
    document.getElementById("caught-cleaned").textContent = `${state.cleanedCount}/${state.level.quota}`;
    document.getElementById("caught-time").textContent = formatTime(state.elapsed);
    screenCaught.classList.remove("hidden");
    updateHUD();
  }

  function triggerWin() {
    if (state.mode !== "playing") return;
    state.mode = "win";
    state.player.state = "win";
    alertVignette.classList.remove("danger");
    sfx.victory();
    vibrate([40, 30, 80]);
    emitConfetti(state.level.exit.x, state.level.exit.y, 34);

    // Stars: 1 = cleared, 2 = fast or gems, 3 = all gems or fast + extra clean
    let stars = 1;
    if (state.elapsed <= 55 || state.gemsCollected >= 1) stars = 2;
    if (state.gemsCollected >= state.gems.length || (state.elapsed <= 45 && state.cleanedCount > state.level.quota)) {
      stars = 3;
    }

    const prev = save.levelStats[state.level.id];
    if (!prev || stars > prev.stars || state.elapsed < prev.bestTime) {
      save.levelStats[state.level.id] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        bestTime: prev ? Math.min(state.elapsed, prev.bestTime) : state.elapsed,
      };
    }
    save.unlockedLevel = Math.min(window.LEVELS.length, Math.max(save.unlockedLevel, state.level.id + 1));
    save.totalGems += state.gemsCollected;
    persistSave();

    document.getElementById("win-level-name").textContent = `Shift ${state.level.id}: ${state.level.name}`;
    document.getElementById("win-stars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    document.getElementById("win-cleaned").textContent = `${state.cleanedCount}/${state.level.quota}`;
    document.getElementById("win-time").textContent = formatTime(state.elapsed);
    document.getElementById("win-gems").textContent = `+${state.gemsCollected}`;

    const btnNext = document.getElementById("btn-next");
    btnNext.textContent = state.levelIdx < window.LEVELS.length - 1 ? "NEXT LEVEL" : "PLAY AGAIN";
    screenWin.classList.remove("hidden");
    updateHUD();
  }

  // Angle helpers
  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function lerpAngle(a, b, t) {
    return a + normalizeAngle(b - a) * Math.min(1, t);
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // Simulation Update
  function update(dt) {
    state.time += dt;

    // Update particles always (so confetti/sparkles animate on overlays)
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }

    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) toastEl.classList.add("hidden");
    }

    if (state.mode !== "playing") return;

    state.elapsed += dt;
    updatePlayer(dt);
    updateMessesAndGems(dt);
    updateLasers();
    updateGuards(dt);
    updateCameras(dt);
    updateNoiseRings(dt);
    updateSoapTraps(dt);

    // Check exit
    if (state.exitUnlocked) {
      const d = Math.hypot(state.player.x - state.level.exit.x, state.player.y - state.level.exit.y);
      if (d < 0.58) {
        triggerWin();
        return;
      }
    }

    // Update alert vignette if any guard is in alert state
    const anyAlert = state.guards.some((g) => g.state === "alert");
    alertVignette.classList.toggle("danger", anyAlert);

    updateHUD();
  }

  function updatePlayer(dt) {
    const p = state.player;
    p.animTime += dt;

    // Keyboard movement overrides path
    let kx = 0;
    let ky = 0;
    if (state.keys["ArrowUp"] || state.keys["KeyW"]) ky -= 1;
    if (state.keys["ArrowDown"] || state.keys["KeyS"]) ky += 1;
    if (state.keys["ArrowLeft"] || state.keys["KeyA"]) kx -= 1;
    if (state.keys["ArrowRight"] || state.keys["KeyD"]) kx += 1;

    const speedMult = p.mopping ? 0.75 : 1;
    const moveSpeed = p.speed * speedMult;

    if (kx !== 0 || ky !== 0) {
      p.path = [];
      state.previewTarget = null;
      const len = Math.hypot(kx, ky);
      const nx = p.x + (kx / len) * moveSpeed * dt;
      const ny = p.y + (ky / len) * moveSpeed * dt;
      moveWithCollisions(p, nx, ny);
      p.angle = lerpAngle(p.angle, Math.atan2(ky, kx), dt * 14);
      p.moving = true;
    } else if (p.path.length > 0) {
      const target = p.path[0];
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.09) {
        p.path.shift();
        if (p.path.length === 0) state.previewTarget = null;
      } else {
        const step = Math.min(dist, moveSpeed * dt);
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
        p.angle = lerpAngle(p.angle, Math.atan2(dy, dx), dt * 14);
        p.moving = true;
      }
    } else {
      p.moving = false;
    }

    p.state = p.mopping ? "mop" : p.moving ? "walk" : "idle";
  }

  function moveWithCollisions(ent, nx, ny) {
    const r = ent.radius;
    if (!collides(nx, ent.y, r)) ent.x = nx;
    if (!collides(ent.x, ny, r)) ent.y = ny;
  }

  function collides(x, y, r) {
    const checks = [
      [x - r, y - r],
      [x + r, y - r],
      [x - r, y + r],
      [x + r, y + r],
    ];
    for (let i = 0; i < 4; i++) {
      if (window.Pathfinding.isBlocked(state.grid, Math.floor(checks[i][0]), Math.floor(checks[i][1]))) {
        return true;
      }
    }
    return false;
  }

  function updateMessesAndGems(dt) {
    const p = state.player;
    let isMopping = false;

    for (const m of state.messes) {
      if (m.cleaned) continue;
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (d < 0.72) {
        if (m.type === "trash") {
          m.cleaned = true;
          m.cleanedAt = state.time;
          state.cleanedCount++;
          sfx.trashPickup();
          emitSparkles(m.x, m.y, 7, "#34d399");
          vibrate(15);
          checkQuota();
        } else {
          isMopping = true;
          m.progress += dt;
          if (Math.random() < 0.45) emitSuds(m.x, m.y);
          sfx.scrubTick();
          if (m.progress >= m.duration) {
            m.cleaned = true;
            m.cleanedAt = state.time;
            state.cleanedCount++;
            sfx.cleanComplete();
            emitSparkles(m.x, m.y, 12, "#fde047");
            vibrate(22);
            checkQuota();
          }
        }
      }
    }

    p.mopping = isMopping;

    for (const g of state.gems) {
      if (g.collected) continue;
      if (Math.hypot(p.x - g.x, p.y - g.y) < 0.62) {
        g.collected = true;
        state.gemsCollected++;
        sfx.gemPickup();
        emitSparkles(g.x, g.y, 14, "#67e8f9");
        vibrate(20);
      }
    }
  }

  function checkQuota() {
    if (!state.exitUnlocked && state.cleanedCount >= state.level.quota) {
      state.exitUnlocked = true;
      sfx.exitUnlock();
      emitSparkles(state.level.exit.x, state.level.exit.y, 18, "#34d399");
      showToast("Clean Exit UNLOCKED! Go to the glowing door!", 2.8);
    }
  }

  function updateLasers() {
    for (const l of state.lasers) {
      if (!l.active) continue;
      if (Math.hypot(state.player.x - l.switchPos.x, state.player.y - l.switchPos.y) < 0.58) {
        l.active = false;
        sfx.switchOff();
        emitSparkles(l.switchPos.x, l.switchPos.y, 10, "#fbbf24");
        vibrate(25);
        showToast("Laser disabled!", 1.6);
        continue;
      }
      const d = pointToSegmentDist(state.player.x, state.player.y, l.x1, l.y1, l.x2, l.y2);
      if (d < 0.28) {
        triggerCaught("Tripped a security laser!");
        return;
      }
    }
  }

  function updateSoapTraps(dt) {
    for (let i = state.soapTraps.length - 1; i >= 0; i--) {
      state.soapTraps[i].life -= dt;
      if (state.soapTraps[i].life <= 0) state.soapTraps.splice(i, 1);
    }
  }

  function updateNoiseRings(dt) {
    for (let i = state.noiseRings.length - 1; i >= 0; i--) {
      const r = state.noiseRings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.r = r.maxR * t;
      if (r.life <= 0) state.noiseRings.splice(i, 1);
    }
  }

  function updateGuards(dt) {
    const p = state.player;
    for (const g of state.guards) {
      g.animTime += dt;

      if (g.state === "stunned") {
        g.timer -= dt;
        if (g.timer <= 0) {
          g.state = "patrol";
          g.path = [];
        }
        continue;
      }

      // Check soap slick slip
      for (let i = state.soapTraps.length - 1; i >= 0; i--) {
        const trap = state.soapTraps[i];
        if (Math.hypot(g.x - trap.x, g.y - trap.y) < 0.56) {
          state.soapTraps.splice(i, 1);
          g.state = "stunned";
          g.timer = 3.5;
          sfx.slip();
          emitSparkles(g.x, g.y, 12, "#fde047");
          vibrate(30);
          showToast("Guard slipped!", 1.4);
          break;
        }
      }
      if (g.state === "stunned") continue;

      // Leaves muddy footprints on some levels
      if (g.leavesFootprints && g.state === "patrol") {
        g.footprintTimer -= dt;
        if (g.footprintTimer <= 0) {
          g.footprintTimer = 3.6;
          if (state.messes.length < 34) {
            state.messes.push({
              x: g.x,
              y: g.y,
              type: "footprint",
              progress: 0,
              duration: 0.65,
              cleaned: false,
              cleanedAt: -10,
              seed: Math.random() * 100,
            });
          }
        }
      }

      // Check sight on player
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const dist = Math.hypot(dx, dy);
      const angleToPlayer = Math.atan2(dy, dx);
      const angleDiff = Math.abs(normalizeAngle(angleToPlayer - g.angle));

      const seesPlayer =
        dist <= g.visionDist &&
        angleDiff <= g.fovRad * 0.5 &&
        window.Pathfinding.hasLineOfSight(state.grid, g.x, g.y, p.x, p.y);

      if (seesPlayer) {
        if (g.state !== "alert") {
          sfx.alert();
          vibrate(40);
        }
        g.state = "alert";
        g.timer = 3.0;
        g.suspicionTarget = { x: p.x, y: p.y };
        g.path = window.Pathfinding.findPath(state.grid, g.x, g.y, p.x, p.y);
      } else if (g.state === "patrol") {
        // Notice freshly cleaned mess inside vision cone
        for (const m of state.messes) {
          if (!m.cleaned || state.time - m.cleanedAt > 2.2) continue;
          const md = Math.hypot(m.x - g.x, m.y - g.y);
          const ma = Math.abs(normalizeAngle(Math.atan2(m.y - g.y, m.x - g.x) - g.angle));
          if (md < g.visionDist && ma < g.fovRad * 0.5 && window.Pathfinding.hasLineOfSight(state.grid, g.x, g.y, m.x, m.y)) {
            g.state = "suspicious";
            g.timer = 3.2;
            g.suspicionTarget = { x: m.x, y: m.y };
            g.path = window.Pathfinding.findPath(state.grid, g.x, g.y, m.x, m.y);
            sfx.suspicious();
            break;
          }
        }
      }

      // Guard Movement by State
      let moveSpeed = g.speed;
      if (g.state === "alert") {
        moveSpeed = g.speed * 1.48;
        g.timer -= dt;
        if (g.path.length === 0 && g.suspicionTarget) {
          g.path = window.Pathfinding.findPath(state.grid, g.x, g.y, g.suspicionTarget.x, g.suspicionTarget.y);
        }
        if (g.timer <= 0 && !seesPlayer) {
          g.state = "suspicious";
          g.timer = 2.0;
        }
      } else if (g.state === "suspicious") {
        moveSpeed = g.speed * 1.05;
        g.timer -= dt;
        if (g.timer <= 0) {
          g.state = "patrol";
          g.path = [];
        }
      } else {
        if (g.path.length === 0) {
          const wp = g.waypoints[g.wpIdx];
          g.path = window.Pathfinding.findPath(state.grid, g.x, g.y, wp.x, wp.y);
          if (Math.hypot(g.x - wp.x, g.y - wp.y) < 0.25) {
            g.wpIdx = (g.wpIdx + 1) % g.waypoints.length;
          }
        }
      }

      if (g.path.length > 0) {
        const next = g.path[0];
        const ndx = next.x - g.x;
        const ndy = next.y - g.y;
        const ndist = Math.hypot(ndx, ndy);
        if (ndist < 0.14) {
          g.path.shift();
        } else {
          const step = Math.min(ndist, moveSpeed * dt);
          g.x += (ndx / ndist) * step;
          g.y += (ndy / ndist) * step;
          g.targetAngle = Math.atan2(ndy, ndx);
          g.angle = lerpAngle(g.angle, g.targetAngle, dt * (g.state === "alert" ? 11 : 6));
        }
      } else if (g.state === "suspicious") {
        g.angle += Math.sin(state.time * 3.5) * dt * 1.6;
      }

      // Catch player
      if (Math.hypot(g.x - p.x, g.y - p.y) < 0.52) {
        triggerCaught("Caught by the Night Watchman!");
        return;
      }
    }
  }

  function updateCameras(dt) {
    const p = state.player;
    for (const c of state.cameras) {
      c.phase += dt * c.speed;
      c.angle = c.baseAngle + Math.sin(c.phase) * (c.sweepRad * 0.5);

      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const d = Math.hypot(dx, dy);
      const ad = Math.abs(normalizeAngle(Math.atan2(dy, dx) - c.angle));
      if (d <= c.range && ad <= c.fovRad * 0.48 && window.Pathfinding.hasLineOfSight(state.grid, c.x, c.y, p.x, p.y)) {
        triggerCaught("Spotted by a security camera!");
        return;
      }
    }
  }

  // Rendering
  function render() {
    const { width, height, tileSize: ts, offsetX: ox, offsetY: oy } = state.view;
    const theme = THEMES[state.level ? state.level.theme : "office"] || THEMES.office;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#080f1c";
    ctx.fillRect(0, 0, width, height);

    if (!state.level) return;

    ctx.save();
    ctx.translate(ox, oy);

    // 1. Floor tiles
    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        const cell = state.grid[y][x];
        if (cell === 0) {
          ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
          ctx.fillRect(x * ts, y * ts, ts, ts);
          ctx.strokeStyle = theme.gridLine;
          ctx.lineWidth = 1;
          ctx.strokeRect(x * ts, y * ts, ts, ts);
        }
      }
    }

    // 2. Exit pad
    drawExit(ts);

    // 3. Laser Switches
    for (const l of state.lasers) {
      drawSwitch(l, ts);
    }

    // 4. Soap Slick traps
    for (const t of state.soapTraps) {
      drawSoapTrap(t, ts);
    }

    // 5. Messes (spills, footprints, trash, graffiti)
    for (const m of state.messes) {
      if (!m.cleaned) drawMess(m, ts);
    }

    // 6. Gems
    for (const g of state.gems) {
      if (!g.collected) drawGem(g, ts);
    }

    // 7. Noise rings
    for (const r of state.noiseRings) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(r.x * ts, r.y * ts, r.r * ts, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(251, 146, 60, ${Math.max(0, r.life / r.maxLife) * 0.9})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // 8. Yellow dotted path preview
    drawPathPreview(ts);

    // 9. Guard & Camera vision cones (raycasted against walls!)
    for (const c of state.cameras) {
      drawVisionCone(c.x, c.y, c.angle, c.fovRad, c.range, "rgba(244,63,94,0.22)", "rgba(244,63,94,0.5)", ts);
    }
    for (const g of state.guards) {
      if (g.state === "stunned") continue;
      const fill =
        g.state === "alert"
          ? "rgba(244, 63, 94, 0.30)"
          : g.state === "suspicious"
          ? "rgba(251, 191, 36, 0.28)"
          : "rgba(253, 224, 71, 0.20)";
      const stroke =
        g.state === "alert"
          ? "rgba(244, 63, 94, 0.65)"
          : g.state === "suspicious"
          ? "rgba(251, 191, 36, 0.6)"
          : "rgba(253, 224, 71, 0.42)";
      drawVisionCone(g.x, g.y, g.angle, g.fovRad, g.visionDist, fill, stroke, ts);
    }

    // 10. Active lasers
    for (const l of state.lasers) {
      if (!l.active) continue;
      ctx.save();
      const flicker = 0.72 + Math.sin(state.time * 28) * 0.28;
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.35 * flicker})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(l.x1 * ts, l.y1 * ts);
      ctx.lineTo(l.x2 * ts, l.y2 * ts);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 180, 195, ${flicker})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(l.x1 * ts, l.y1 * ts);
      ctx.lineTo(l.x2 * ts, l.y2 * ts);
      ctx.stroke();
      ctx.restore();
    }

    // 11. Walls & Crates (with top-down depth bevel)
    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        const cell = state.grid[y][x];
        if (cell === 1) {
          ctx.fillStyle = theme.wallSide;
          ctx.fillRect(x * ts, y * ts, ts, ts);
          ctx.fillStyle = theme.wallTop;
          ctx.fillRect(x * ts + 1, y * ts + 1, ts - 2, ts - 4);
        } else if (cell === 2) {
          // Drop shadow
          ctx.fillStyle = "rgba(0,0,0,0.36)";
          ctx.fillRect(x * ts + 3, y * ts + 5, ts - 2, ts - 2);
          ctx.fillStyle = theme.crateSide;
          ctx.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
          ctx.fillStyle = theme.crateTop;
          ctx.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 8);
          ctx.strokeStyle = theme.crateTrim;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x * ts + 3.5, y * ts + 3.5, ts - 7, ts - 10);
        }
      }
    }

    // 12. Security cameras
    for (const c of state.cameras) {
      drawCamera(c, ts);
    }

    // 13. Guards
    for (const g of state.guards) {
      drawGuard(g, ts);
    }

    // 14. Player ("Slick")
    drawPlayer(ts);

    // 15. Particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      const px = p.x * ts;
      const py = p.y * ts;
      if (p.kind === "bubble") {
        ctx.strokeStyle = p.color;
        ctx.fillStyle = "rgba(186,230,253,0.3)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === "star") {
        drawFourPointStar(px, py, p.size, p.color);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFourPointStar(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.closePath();
    ctx.fill();
  }

  function drawVisionCone(ox, oy, angle, fovRad, maxDist, fill, stroke, ts) {
    const rays = 30;
    const startA = angle - fovRad * 0.5;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ox * ts, oy * ts);
    for (let i = 0; i <= rays; i++) {
      const a = startA + (fovRad * i) / rays;
      const hit = window.Pathfinding.castRay(state.grid, ox, oy, a, maxDist);
      ctx.lineTo(hit.x * ts, hit.y * ts);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawExit(ts) {
    const ex = state.level.exit.x * ts;
    const ey = state.level.exit.y * ts;
    const r = ts * 0.44;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 5);

    ctx.save();
    if (state.exitUnlocked) {
      ctx.fillStyle = `rgba(52, 211, 153, ${0.22 + pulse * 0.25})`;
      ctx.beginPath();
      ctx.arc(ex, ey, r * (1.15 + pulse * 0.25), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2.5;
    } else {
      ctx.fillStyle = "rgba(100, 116, 139, 0.2)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 2;
    }

    ctx.beginPath();
    ctx.roundRect(ex - r * 0.85, ey - r * 0.85, r * 1.7, r * 1.7, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = state.exitUnlocked ? "#ecfdf5" : "#94a3b8";
    ctx.font = `900 ${Math.max(8, Math.floor(ts * 0.28))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(state.exitUnlocked ? "EXIT" : "LOCK", ex, ey);
    ctx.restore();
  }

  function drawSwitch(laser, ts) {
    const sx = laser.switchPos.x * ts;
    const sy = laser.switchPos.y * ts;
    ctx.save();
    ctx.fillStyle = laser.active ? "rgba(251, 191, 36, 0.22)" : "rgba(52, 211, 153, 0.18)";
    ctx.beginPath();
    ctx.arc(sx, sy, ts * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = laser.active ? "#fbbf24" : "#34d399";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = laser.active ? "#fde68a" : "#6ee7b7";
    ctx.font = `900 ${Math.max(9, Math.floor(ts * 0.34))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(laser.active ? "⚡" : "✓", sx, sy);
    ctx.restore();
  }

  function drawSoapTrap(t, ts) {
    const x = t.x * ts;
    const y = t.y * ts;
    ctx.save();
    ctx.fillStyle = "rgba(103, 232, 249, 0.48)";
    ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, ts * 0.34, ts * 0.26, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x - ts * 0.1, y - ts * 0.06, ts * 0.07, 0, Math.PI * 2);
    ctx.arc(x + ts * 0.12, y + ts * 0.05, ts * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMess(m, ts) {
    const x = m.x * ts;
    const y = m.y * ts;
    ctx.save();

    if (m.type === "spill") {
      ctx.fillStyle = "rgba(120, 82, 45, 0.82)";
      ctx.beginPath();
      ctx.ellipse(x, y, ts * 0.33, ts * 0.24, m.seed, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(161, 114, 65, 0.55)";
      ctx.beginPath();
      ctx.ellipse(x + ts * 0.1, y - ts * 0.06, ts * 0.18, ts * 0.12, m.seed, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.type === "footprint") {
      ctx.fillStyle = "rgba(133, 94, 52, 0.72)";
      ctx.beginPath();
      ctx.ellipse(x - ts * 0.08, y - ts * 0.06, ts * 0.08, ts * 0.13, 0.3, 0, Math.PI * 2);
      ctx.ellipse(x + ts * 0.1, y + ts * 0.08, ts * 0.08, ts * 0.13, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.type === "graffiti") {
      ctx.fillStyle = "rgba(232, 121, 249, 0.7)";
      ctx.beginPath();
      ctx.roundRect(x - ts * 0.24, y - ts * 0.24, ts * 0.48, ts * 0.48, 6);
      ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - ts * 0.16, y + ts * 0.1);
      ctx.lineTo(x + ts * 0.16, y - ts * 0.12);
      ctx.stroke();
    } else {
      // Trash (crumpled paper + soda can)
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(x - ts * 0.08, y + ts * 0.04, ts * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.roundRect(x + ts * 0.02, y - ts * 0.14, ts * 0.16, ts * 0.24, 3);
      ctx.fill();
    }

    // Radial scrub progress ring when cleaning
    if (m.progress > 0 && m.duration > 0) {
      const pct = Math.min(1, m.progress / m.duration);
      ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, ts * 0.42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, ts * 0.42, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawGem(g, ts) {
    const x = g.x * ts;
    const y = g.y * ts + Math.sin(state.time * 4 + g.x) * 2.5;
    const r = ts * 0.22;
    ctx.save();
    ctx.fillStyle = "#22d3ee";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.8, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.8, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPathPreview(ts) {
    const p = state.player;
    if (p.path.length === 0) return;
    ctx.save();
    ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(p.x * ts, p.y * ts);
    for (const node of p.path) {
      ctx.lineTo(node.x * ts, node.y * ts);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    const last = p.path[p.path.length - 1];
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(last.x * ts, last.y * ts, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCamera(c, ts) {
    const x = c.x * ts;
    const y = c.y * ts;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(c.angle);
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-ts * 0.2, -ts * 0.14, ts * 0.4, ts * 0.28, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.arc(ts * 0.12, 0, ts * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGuard(g, ts) {
    const x = g.x * ts;
    const y = g.y * ts;
    const r = ts * 0.28;

    ctx.save();
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.4, r * 0.95, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y);
    ctx.rotate(g.angle);

    // Body (dark guard uniform)
    ctx.fillStyle = g.state === "alert" ? "#be123c" : "#1e3a8a";
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flashlight hand
    ctx.fillStyle = "#fde047";
    ctx.fillRect(r * 0.55, r * 0.35, r * 0.55, r * 0.22);

    // Cap visor
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(r * 0.22, 0, r * 0.52, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.fill();

    ctx.restore();

    // Status icon above guard
    if (g.state === "alert") {
      drawOverheadBadge(x, y - r * 1.45, "!", "#f43f5e", ts);
    } else if (g.state === "suspicious") {
      drawOverheadBadge(x, y - r * 1.45, "?", "#fbbf24", ts);
    } else if (g.state === "stunned") {
      const a = state.time * 6;
      drawFourPointStar(x + Math.cos(a) * r * 0.8, y - r * 1.2 + Math.sin(a) * 3, 4.5, "#fde047");
      drawFourPointStar(x + Math.cos(a + Math.PI) * r * 0.8, y - r * 1.2 + Math.sin(a + Math.PI) * 3, 4.5, "#67e8f9");
    }
  }

  function drawOverheadBadge(x, y, text, color, ts) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(8, ts * 0.26), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0b1220";
    ctx.font = `900 ${Math.max(10, Math.floor(ts * 0.36))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawPlayer(ts) {
    const p = state.player;
    const x = p.x * ts;
    const y = p.y * ts;
    const r = ts * 0.29;
    const bob = p.moving ? Math.sin(p.animTime * 12) * 1.5 : Math.sin(p.animTime * 3) * 0.8;
    const mopSweep = p.mopping ? Math.sin(p.animTime * 16) * 0.45 : 0;

    ctx.save();
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.42, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y + bob);
    ctx.rotate(p.angle);

    // Mop handle & head
    ctx.save();
    ctx.rotate(mopSweep);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.55);
    ctx.lineTo(r * 1.35, r * 0.55);
    ctx.stroke();
    ctx.fillStyle = p.mopping ? "#67e8f9" : "#e2e8f0";
    ctx.beginPath();
    ctx.roundRect(r * 1.22, r * 0.22, r * 0.35, r * 0.7, 4);
    ctx.fill();
    ctx.restore();

    // Body (teal janitor jumpsuit)
    ctx.fillStyle = "#0891b2";
    ctx.strokeStyle = "#67e8f9";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head & cap
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(r * 0.12, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(r * 0.26, 0, r * 0.44, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();

    ctx.restore();
  }

  // Input Handlers (Pointer tap/drag + Keyboard)
  function setPathToClientPoint(clientX, clientY) {
    if (state.mode !== "playing") return;
    const t = screenToTile(clientX, clientY);
    if (t.x < 0 || t.y < 0 || t.x >= state.cols || t.y >= state.rows) return;
    const path = window.Pathfinding.findPath(state.grid, state.player.x, state.player.y, t.x, t.y);
    if (path.length > 0) {
      state.player.path = path;
      state.previewTarget = path[path.length - 1];
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    sfx.unlock();
    if (state.mode !== "playing") return;
    state.pointerDown = true;
    setPathToClientPoint(e.clientX, e.clientY);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!state.pointerDown || state.mode !== "playing") return;
    setPathToClientPoint(e.clientX, e.clientY);
  });

  window.addEventListener("pointerup", () => {
    state.pointerDown = false;
  });

  window.addEventListener("keydown", (e) => {
    state.keys[e.code] = true;
    if (state.mode === "playing") {
      if (e.code === "Space") {
        e.preventDefault();
        deploySoapSlick();
      } else if (e.code === "KeyE") {
        deployLureSpray();
      } else if (e.code === "Escape" || e.code === "KeyP") {
        pauseGame();
      }
    } else if (state.mode === "paused" && (e.code === "Escape" || e.code === "KeyP")) {
      resumeGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    state.keys[e.code] = false;
  });

  function pauseGame() {
    if (state.mode !== "playing") return;
    state.mode = "paused";
    document.getElementById("pause-level-name").textContent = `Shift ${state.level.id}: ${state.level.name}`;
    screenPause.classList.remove("hidden");
  }

  function resumeGame() {
    if (state.mode !== "paused") return;
    state.mode = "playing";
    screenPause.classList.add("hidden");
  }

  // UI Button Bindings
  document.getElementById("btn-play").addEventListener("click", () => {
    const startIdx = Math.min(window.LEVELS.length - 1, save.unlockedLevel - 1);
    startLevel(startIdx);
  });
  document.getElementById("btn-levels").addEventListener("click", () => {
    sfx.unlock();
    showLevelSelect();
  });
  document.getElementById("btn-levels-back").addEventListener("click", showTitle);

  btnMute.addEventListener("click", () => {
    sfx.unlock();
    save.muted = sfx.toggleMute();
    updateMuteIcon();
    persistSave();
  });
  btnPause.addEventListener("click", pauseGame);
  btnSoap.addEventListener("click", deploySoapSlick);
  btnSpray.addEventListener("click", deployLureSpray);

  document.getElementById("btn-resume").addEventListener("click", resumeGame);
  document.getElementById("btn-restart-pause").addEventListener("click", () => startLevel(state.levelIdx));
  document.getElementById("btn-menu-pause").addEventListener("click", showTitle);

  document.getElementById("btn-retry").addEventListener("click", () => startLevel(state.levelIdx));
  document.getElementById("btn-caught-menu").addEventListener("click", showLevelSelect);

  document.getElementById("btn-next").addEventListener("click", () => {
    const nextIdx = state.levelIdx < window.LEVELS.length - 1 ? state.levelIdx + 1 : 0;
    startLevel(nextIdx);
  });
  document.getElementById("btn-replay").addEventListener("click", () => startLevel(state.levelIdx));
  document.getElementById("btn-win-menu").addEventListener("click", showLevelSelect);

  window.addEventListener("resize", () => {
    if (state.level) computeViewTransform();
  });

  // Main 60 FPS loop
  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot
  loadLevel(0);
  showTitle();
  requestAnimationFrame(loop);
})();
