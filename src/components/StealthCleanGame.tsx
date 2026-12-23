"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { StealthCleanEngine } from "@/game/engine";
import { LEVELS } from "@/game/levels";
import type { HudSnapshot } from "@/game/types";
import { MascotBadge } from "./MascotBadge";
import { VirtualJoystick } from "./VirtualJoystick";

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

const INITIAL_HUD: HudSnapshot = {
  mode: "title",
  levelId: 1,
  levelIdx: 0,
  levelName: LEVELS[0].name,
  cleaned: 0,
  quota: LEVELS[0].quota,
  gemsCollected: 0,
  totalGemsInLevel: LEVELS[0].gems.length,
  elapsed: 0,
  exitUnlocked: false,
  soapAmmo: LEVELS[0].soapStart,
  sprayAmmo: LEVELS[0].sprayStart,
  anyAlert: false,
  muted: false,
  controlMode: "tap",
  sensitivity: 1.0,
  caughtReason: "",
  stars: 0,
  toast: null,
  toastKey: 0,
  guardBadges: [],
  completedCount: 0,
  totalGemsSaved: 0,
  levelStats: {},
};

export function StealthCleanGame() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StealthCleanEngine | null>(null);
  const [mounted, setMounted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !mountRef.current) return;
    const engine = new StealthCleanEngine(mountRef.current, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [mounted]);

  if (!mounted) {
    return <main className="app-root" />;
  }

  const isPlayingOrOverlay =
    hud.mode === "playing" || hud.mode === "paused" || hud.mode === "caught" || hud.mode === "win";
  const quotaPct = Math.min(100, Math.round((hud.cleaned / Math.max(1, hud.quota)) * 100));

  return (
    <main className="app-root">
      <div className="game-shell">
        {/* Three.js 3D WebGL Canvas */}
        <div ref={mountRef} className="three-canvas-host" />
        <div className="frame-vignette" aria-hidden="true" />

        {/* Projected Comic ? / ! Guard Badges animated with Motion */}
        <div className="guard-badge-layer">
          <AnimatePresence>
            {hud.guardBadges.map((b) => (
              <motion.div
                key={b.id}
                className={`comic-badge ${b.state}`}
                style={{ left: b.x, top: b.y }}
                initial={{ scale: 0, rotate: -18, opacity: 0 }}
                animate={{ scale: [1, 1.18, 1], rotate: [-5, 5, 0], opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ duration: 0.42, ease: "easeOut" }}
              >
                {b.label}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Red Alert Vignette */}
        <AnimatePresence>
          {hud.anyAlert && hud.mode === "playing" && (
            <motion.div
              className="alert-vignette"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.45, 0.95, 0.45] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, repeat: Infinity }}
            />
          )}
        </AnimatePresence>

        {/* Active Gameplay HUD */}
        {isPlayingOrOverlay && (
          <header className="hud-bar">
            <div className="hud-left">
              <motion.div
                className={`comic-quota ${hud.exitUnlocked ? "unlocked" : ""}`}
                key={hud.cleaned}
                initial={{ scale: 1.14 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 520, damping: 18 }}
              >
                <div className="quota-icon">{hud.exitUnlocked ? "🚪" : "🧹"}</div>
                <div className="quota-stack">
                  <span className="quota-num">
                    {hud.cleaned}/{hud.quota}
                  </span>
                  <div className="quota-track">
                    <div className="quota-fill" style={{ width: `${quotaPct}%` }} />
                  </div>
                </div>
              </motion.div>

              <motion.div
                className="gem-chip"
                key={`g-${hud.gemsCollected}`}
                initial={{ scale: 1.2 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 480, damping: 18 }}
                title="Pink Soap Bars Collected"
              >
                <span>🧼</span>
                <span>{hud.gemsCollected}</span>
              </motion.div>
            </div>

            <div className="hud-center">
              <span className="lvl-tag">LVL {hud.levelId}</span>
              <span className="timer-tag">{formatTime(hud.elapsed)}</span>
            </div>

            <div className="hud-right">
              <button
                className="icon-btn"
                type="button"
                aria-label="Restart level"
                title="Restart"
                onClick={() => engineRef.current?.startLevel(hud.levelIdx)}
              >
                ↻
              </button>
              <button
                className="icon-btn"
                type="button"
                aria-label="Toggle sound"
                title="Sound"
                onClick={() => engineRef.current?.toggleMute()}
              >
                {hud.muted ? "🔇" : "🔊"}
              </button>
              <button
                className="icon-btn"
                type="button"
                aria-label="Pause"
                title="Pause"
                disabled={hud.mode !== "playing"}
                onClick={() => engineRef.current?.pause()}
              >
                ⏸
              </button>
            </div>
          </header>
        )}

        {/* Animated Toast */}
        <AnimatePresence mode="wait">
          {hud.toast && hud.mode === "playing" && (
            <motion.div
              key={hud.toastKey}
              className="toast-pill"
              initial={{ y: -22, x: "-50%", opacity: 0, scale: 0.9 }}
              animate={{ y: 0, x: "-50%", opacity: 1, scale: 1 }}
              exit={{ y: -14, x: "-50%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
            >
              {hud.toast}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Gadget Bar */}
        {isPlayingOrOverlay && (
          <footer className="gadget-bar">
            <button
              className="gadget-btn soap"
              type="button"
              disabled={hud.soapAmmo <= 0 || hud.mode !== "playing"}
              onClick={() => engineRef.current?.deploySoapSlick()}
            >
              <span className="gadget-emoji">🧼</span>
              <span className="gadget-text">
                <span className="gadget-name">SOAP</span>
                <span className="gadget-key">SPACE</span>
              </span>
              <span className="gadget-badge">{hud.soapAmmo}</span>
            </button>

            {hud.controlMode === "joystick" && hud.mode === "playing" ? (
              <VirtualJoystick
                size={88}
                onChange={(x, y) => engineRef.current?.setJoystickVector(x, y)}
              />
            ) : (
              <motion.div
                className={`objective-chip ${hud.exitUnlocked ? "ready" : ""}`}
                animate={hud.exitUnlocked ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                transition={hud.exitUnlocked ? { duration: 1.1, repeat: Infinity } : undefined}
              >
                {hud.exitUnlocked ? "EXIT OPEN!" : "TAP TO SNEAK"}
              </motion.div>
            )}

            <button
              className="gadget-btn lure"
              type="button"
              disabled={hud.sprayAmmo <= 0 || hud.mode !== "playing"}
              onClick={() => engineRef.current?.deployLureSpray()}
            >
              <span className="gadget-emoji">❄️</span>
              <span className="gadget-text">
                <span className="gadget-name">SLOW</span>
                <span className="gadget-key">KEY E</span>
              </span>
              <span className="gadget-badge">{hud.sprayAmmo}</span>
            </button>
          </footer>
        )}

        {/* Title Screen Overlay — Full-Frame Mobile Game Hero Landing */}
        {hud.mode === "title" && (
          <section className="title-overlay">
            {/* Ambient floating soap bubbles */}
            <div className="title-bubbles" aria-hidden="true">
              <span className="tb tb-1" />
              <span className="tb tb-2" />
              <span className="tb tb-3" />
              <span className="tb tb-4" />
              <span className="tb tb-5" />
              <span className="tb tb-6" />
            </div>

            {/* Top Floating Stats Bar */}
            <motion.div
              className="title-top-stats"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
            >
              <div className="title-stat-pill">
                <span className="title-stat-icon">🏆</span>
                <div className="title-stat-text">
                  <span className="stat-label">SHIFTS</span>
                  <strong>
                    {hud.completedCount} / {LEVELS.length}
                  </strong>
                </div>
              </div>

              <div className="title-stat-pill soap-pill">
                <span className="title-stat-icon">🧼</span>
                <div className="title-stat-text">
                  <span className="stat-label">SOAP</span>
                  <strong>{hud.totalGemsSaved}</strong>
                </div>
              </div>

              <button
                className="icon-btn settings-icon-btn"
                type="button"
                aria-label="Settings"
                title="Settings"
                onClick={() => setSettingsOpen(true)}
              >
                ⚙️
              </button>
            </motion.div>

            {/* Center Mascot Hero Stage + Bold Logo */}
            <motion.div
              className="title-hero"
              initial={{ scale: 0.9, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
            >
              <div className="hero-tag">3D STEALTH CLEANER</div>

              <MascotBadge size={178} variant="hero" />

              <div className="hero-logo">
                <h1 className="hero-title-top">STEALTH</h1>
                <h1 className="hero-title-bottom">CLEAN</h1>
              </div>

              <div className="hero-ribbon">UNDERCOVER JANITOR</div>
            </motion.div>

            {/* Bottom Thumb-Friendly CTA Dock */}
            <motion.div
              className="title-actions"
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.08, type: "spring", stiffness: 320, damping: 24 }}
            >
              <button
                className="primary-btn hero-play-btn"
                type="button"
                onClick={() => engineRef.current?.startLevel(0)}
              >
                ▶ PLAY NIGHT SHIFT
              </button>
              <button
                className="secondary-btn hero-levels-btn"
                type="button"
                onClick={() => engineRef.current?.openLevelSelect()}
              >
                SELECT LEVEL
              </button>

              <div className="hero-features">
                <span>🧹 Auto-Clean</span>
                <span>🔦 Dodge Cones</span>
                <span>🚪 Reach Exit</span>
              </div>
            </motion.div>
          </section>
        )}

        {/* Level Select Overlay (ALL 5 levels unlocked!) */}
        {hud.mode === "levels" && (
          <section className="overlay">
            <motion.div
              className="overlay-card"
              initial={{ scale: 0.92, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 26 }}
            >
              <div className="card-header">
                <h2 className="card-title">SELECT SHIFT</h2>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Back"
                  onClick={() => engineRef.current?.openTitle()}
                >
                  ✕
                </button>
              </div>

              <div className="level-grid">
                {LEVELS.map((lvl, idx) => {
                  const stats = hud.levelStats[lvl.id];
                  const stars = stats
                    ? "⭐".repeat(stats.stars) + "☆".repeat(3 - stats.stars)
                    : "☆☆☆";
                  return (
                    <motion.button
                      key={lvl.id}
                      type="button"
                      className="level-item"
                      whileHover={{ scale: 1.02, borderColor: "rgba(56,189,248,0.8)" }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => engineRef.current?.startLevel(idx)}
                    >
                      <div className="level-item-num">{lvl.id}</div>
                      <div className="level-item-info">
                        <div className="level-item-title">{lvl.name}</div>
                        <div className="level-item-meta">
                          <span className="theme-pill">{lvl.theme}</span>
                          <span>
                            {lvl.quota} messes{stats ? ` · ${formatTime(stats.bestTime)}` : ""}
                          </span>
                        </div>
                      </div>
                      <div style={{ fontSize: 12, whiteSpace: "nowrap" }}>{stars}</div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </section>
        )}

        {/* Pause Overlay */}
        {hud.mode === "paused" && (
          <section className="overlay">
            <motion.div
              className="overlay-card"
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 380, damping: 24 }}
            >
              <div className="badge">SHIFT {hud.levelId}</div>
              <h2 className="card-title">PAUSED</h2>
              <p className="muted">{hud.levelName}</p>
              <button
                className="primary-btn"
                type="button"
                onClick={() => engineRef.current?.resume()}
              >
                ▶ RESUME
              </button>
              <button
                className="secondary-btn"
                type="button"
                onClick={() => setSettingsOpen(true)}
              >
                ⚙️ SETTINGS
              </button>
              <button
                className="secondary-btn"
                type="button"
                onClick={() => engineRef.current?.startLevel(hud.levelIdx)}
              >
                ↻ RESTART LEVEL
              </button>
              <button
                className="ghost-btn"
                type="button"
                onClick={() => engineRef.current?.openTitle()}
              >
                MAIN MENU
              </button>
            </motion.div>
          </section>
        )}

        {/* Caught / BUSTED Overlay */}
        {hud.mode === "caught" && (
          <section className="overlay danger-bg" role="dialog" aria-modal="true" aria-label="Busted">
            <motion.div
              className="overlay-card danger-card"
              initial={{ scale: 0.88, y: 14 }}
              animate={{ scale: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }}
              transition={{ duration: 0.42, ease: "easeOut" }}
            >
              <motion.div
                className="siren-halo"
                animate={{ scale: [1, 1.09, 1] }}
                transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
              >
                🚨
              </motion.div>
              <h2 className="card-title danger-text">BUSTED!</h2>
              <p className="muted">{hud.caughtReason || "Caught by the guard!"}</p>
              <div className="stats-box">
                <div className="stat-tile">
                  <span className="stat-label">CLEANED</span>
                  <strong>
                    {hud.cleaned}/{hud.quota}
                  </strong>
                </div>
                <div className="stat-tile">
                  <span className="stat-label">TIME</span>
                  <strong>{formatTime(hud.elapsed)}</strong>
                </div>
              </div>
              <button
                className="primary-btn danger-btn"
                type="button"
                onClick={() => engineRef.current?.startLevel(hud.levelIdx)}
              >
                ↻ REPLAY LEVEL
              </button>
              <button
                className="secondary-btn"
                type="button"
                onClick={() => engineRef.current?.openLevelSelect()}
              >
                LEVEL SELECT
              </button>
              <button
                className="ghost-btn"
                type="button"
                onClick={() => engineRef.current?.openTitle()}
              >
                MAIN MENU
              </button>
            </motion.div>
          </section>
        )}

        {/* Victory Overlay */}
        {hud.mode === "win" && (
          <section className="overlay win-bg" role="dialog" aria-modal="true" aria-label="Victory">
            <motion.div
              className="overlay-card win-card"
              initial={{ scale: 0.88, y: 18 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 22 }}
            >
              <MascotBadge size={88} />
              <h2 className="card-title win-text">SPARKLING CLEAN!</h2>
              <p className="muted">
                Shift {hud.levelId}: {hud.levelName}
              </p>
              <motion.div
                className="stars-row"
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 420, damping: 16 }}
              >
                {"⭐".repeat(hud.stars) + "☆".repeat(3 - hud.stars)}
              </motion.div>
              <div className="stats-box">
                <div className="stat-tile">
                  <span className="stat-label">CLEANED</span>
                  <strong>
                    {hud.cleaned}/{hud.quota}
                  </strong>
                </div>
                <div className="stat-tile">
                  <span className="stat-label">TIME</span>
                  <strong>{formatTime(hud.elapsed)}</strong>
                </div>
                <div className="stat-tile">
                  <span className="stat-label">SOAP</span>
                  <strong>+{hud.gemsCollected}</strong>
                </div>
              </div>
              <button
                className="primary-btn"
                type="button"
                onClick={() =>
                  engineRef.current?.startLevel(
                    hud.levelIdx < LEVELS.length - 1 ? hud.levelIdx + 1 : 0
                  )
                }
              >
                {hud.levelIdx < LEVELS.length - 1 ? "NEXT LEVEL →" : "PLAY AGAIN"}
              </button>
              <button
                className="secondary-btn"
                type="button"
                onClick={() => engineRef.current?.startLevel(hud.levelIdx)}
              >
                ↻ REPLAY
              </button>
              <button
                className="ghost-btn"
                type="button"
                onClick={() => engineRef.current?.openLevelSelect()}
              >
                LEVEL SELECT
              </button>
            </motion.div>
          </section>
        )}
      </div>

      {/* Settings Modal (accessible from Title & Pause) */}
      {settingsOpen && (
        <section
          className="overlay settings-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          onClick={() => setSettingsOpen(false)}
        >
          <motion.div
            className="overlay-card settings-card"
            initial={{ scale: 0.9, y: 14 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header">
              <h2 className="card-title">⚙️ SETTINGS</h2>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close settings"
                onClick={() => setSettingsOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="setting-group">
              <span className="setting-label">CONTROL MODE</span>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`seg-btn ${hud.controlMode === "tap" ? "active" : ""}`}
                  onClick={() => engineRef.current?.setControlMode("tap")}
                >
                  👆 Tap / Drag
                </button>
                <button
                  type="button"
                  className={`seg-btn ${hud.controlMode === "joystick" ? "active" : ""}`}
                  onClick={() => engineRef.current?.setControlMode("joystick")}
                >
                  🕹️ Joystick
                </button>
              </div>
            </div>

            <div className="setting-group">
              <div className="setting-row">
                <span className="setting-label">SENSITIVITY</span>
                <strong className="setting-val">{hud.sensitivity.toFixed(1)}×</strong>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.6}
                step={0.1}
                value={hud.sensitivity}
                onChange={(e) => engineRef.current?.setSensitivity(parseFloat(e.target.value))}
                className="sens-slider"
                aria-label="Movement sensitivity"
              />
              <div className="slider-ticks">
                <span>Slow</span>
                <span>Normal</span>
                <span>Fast</span>
              </div>
            </div>

            <div className="setting-group">
              <div className="setting-row">
                <span className="setting-label">SOUND EFFECTS</span>
                <button
                  type="button"
                  className={`toggle-pill ${!hud.muted ? "on" : ""}`}
                  onClick={() => engineRef.current?.toggleMute()}
                >
                  {!hud.muted ? "🔊 ON" : "🔇 OFF"}
                </button>
              </div>
            </div>

            <button
              type="button"
              className="primary-btn"
              onClick={() => setSettingsOpen(false)}
            >
              DONE
            </button>
          </motion.div>
        </section>
      )}
    </main>
  );
}
