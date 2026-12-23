"use client";

import { motion } from "motion/react";

interface MascotBadgeProps {
  size?: number;
  variant?: "hero" | "compact";
}

export function MascotBadge({ size = 160, variant = "compact" }: MascotBadgeProps) {
  const isHero = variant === "hero";

  return (
    <div
      className={`mascot-stage ${isHero ? "mascot-hero" : "mascot-compact"}`}
      style={{ width: size, height: size }}
    >
      {/* Slowly rotating subtle light rays behind the mascot */}
      <motion.div
        className="mascot-rays"
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
      />

      {/* Glowing radial aura ring */}
      <div className="mascot-halo" aria-hidden="true" />

      {/* Outer glossy badge ring */}
      <div className="mascot-ring" aria-hidden="true" />

      {/* User's exact 3D Cleaner Mascot */}
      <motion.div
        className="mascot-img-wrap"
        animate={{ y: [0, -7, 0], rotate: [-2.2, 2.2, -2.2] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      >
        <img
          src="/mascot.webp"
          alt="Stealth Clean Mascot"
          className="mascot-img"
          draggable={false}
        />
      </motion.div>

      {/* Animated twinkling 4-point clean stars */}
      <motion.span
        className="mascot-star star-a"
        aria-hidden="true"
        animate={{ scale: [0.65, 1.25, 0.65], opacity: [0.55, 1, 0.55], rotate: [0, 45, 0] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
      >
        ✦
      </motion.span>
      <motion.span
        className="mascot-star star-b"
        aria-hidden="true"
        animate={{ scale: [1.15, 0.6, 1.15], opacity: [1, 0.45, 1], rotate: [0, -45, 0] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
      >
        ✦
      </motion.span>
      <motion.span
        className="mascot-star star-c"
        aria-hidden="true"
        animate={{ scale: [0.7, 1.2, 0.7], opacity: [0.5, 0.95, 0.5] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
      >
        ✦
      </motion.span>
    </div>
  );
}
