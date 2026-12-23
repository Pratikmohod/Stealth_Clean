"use client";

import { motion } from "motion/react";

export function MascotBadge({ size = 104 }: { size?: number }) {
  return (
    <motion.div
      animate={{ y: [0, -7, 0], rotate: [-2, 2, -2] }}
      transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
      style={{ width: size, height: size, position: "relative" }}
    >
      <svg viewBox="0 0 140 140" width="100%" height="100%" aria-label="Cleaner Mascot">
        {/* Soft cyan halo */}
        <defs>
          <radialGradient id="halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="suit" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>
        </defs>
        <circle cx="70" cy="72" r="64" fill="url(#halo)" />

        {/* Body */}
        <path
          d="M46 86 C46 76, 94 76, 94 86 L98 118 C98 124, 88 126, 70 126 C52 126, 42 124, 42 118 Z"
          fill="url(#suit)"
          stroke="#e2e8f0"
          strokeWidth="2.5"
        />
        {/* Diagonal silver sash */}
        <line x1="50" y1="84" x2="88" y2="112" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
        {/* Belt & star buckle */}
        <rect x="44" y="106" width="52" height="9" rx="4" fill="#94a3b8" />
        <circle cx="70" cy="110.5" r="7" fill="#475569" stroke="#e2e8f0" strokeWidth="1.8" />
        <polygon points="70,105.5 72,109 75.5,110.5 72,112 70,115.5 68,112 64.5,110.5 68,109" fill="#ffffff" />

        {/* Left arm holding spinning silver 4-point clean star */}
        <path d="M92 92 L114 78" stroke="#1d4ed8" strokeWidth="12" strokeLinecap="round" />
        <g transform="translate(116, 72)">
          <motion.polygon
            points="0,-13 3.8,-3.8 13,0 3.8,3.8 0,13 -3.8,3.8 -13,0 -3.8,-3.8"
            fill="#f1f5f9"
            stroke="#67e8f9"
            strokeWidth="1.6"
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
            style={{ originX: "0px", originY: "0px" }}
          />
        </g>

        {/* Right arm */}
        <path d="M48 92 L28 102" stroke="#1d4ed8" strokeWidth="12" strokeLinecap="round" />

        {/* Head */}
        <ellipse cx="70" cy="58" rx="34" ry="30" fill="url(#suit)" stroke="#e2e8f0" strokeWidth="2.5" />

        {/* LED Visor */}
        <rect x="42" y="46" width="56" height="27" rx="13" fill="#09111f" stroke="#cbd5e1" strokeWidth="2.5" />
        {/* Happy LED pixel eyes ^ ^ */}
        <path d="M51 60 Q58 49 65 60" stroke="#ffffff" strokeWidth="3.5" strokeDasharray="3 3" fill="none" strokeLinecap="round" />
        <path d="M75 60 Q82 49 89 60" stroke="#ffffff" strokeWidth="3.5" strokeDasharray="3 3" fill="none" strokeLinecap="round" />
        {/* Smiling mouth */}
        <path d="M62 77 Q70 84 78 77 Z" fill="#e0f2fe" />

        {/* White Cap / Hard-hat */}
        <path
          d="M36 45 C36 22, 104 22, 104 45 Z"
          fill="#f8fafc"
          stroke="#cbd5e1"
          strokeWidth="2"
        />
        <ellipse cx="70" cy="44" rx="37" ry="6.5" fill="#e2e8f0" />
      </svg>
    </motion.div>
  );
}
