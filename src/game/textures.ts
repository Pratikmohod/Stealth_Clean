import * as THREE from "three";
import type { LevelTheme } from "./types";

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

export function createFloorTexture(theme: LevelTheme): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  const palettes: Record<LevelTheme, { a: string; b: string; line: string; speck: string; hex?: boolean }> = {
    office: { a: "#d8d5cc", b: "#cecbc2", line: "rgba(55,60,68,0.16)", speck: "rgba(70,74,80,0.08)" },
    warehouse: { a: "#d2d4d6", b: "#c6c9cc", line: "rgba(45,50,58,0.20)", speck: "rgba(50,55,62,0.10)", hex: true },
    server: { a: "#394d63", b: "#314357", line: "rgba(34,211,238,0.22)", speck: "rgba(186,230,253,0.09)", hex: true },
    museum: { a: "#e3ddd2", b: "#d8d1c5", line: "rgba(120,100,72,0.18)", speck: "rgba(150,126,84,0.08)" },
    penthouse: { a: "#464152", b: "#3c3747", line: "rgba(251,191,36,0.18)", speck: "rgba(251,191,36,0.08)" },
  };

  const p = palettes[theme];
  ctx.fillStyle = p.a;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle checker tile variation
  ctx.fillStyle = p.b;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);

  if (p.hex) {
    // Subtle industrial honeycomb pattern inspired by reference screenshots
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1.5;
    const r = 16;
    for (let y = 0; y < 270; y += r * 1.5) {
      for (let x = 0; x < 270; x += r * 1.732) {
        const ox = Math.round(y / (r * 1.5)) % 2 === 0 ? 0 : r * 0.866;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i + Math.PI / 6;
          const px = x + ox + Math.cos(a) * (r * 0.68);
          const py = y + Math.sin(a) * (r * 0.68);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else {
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 125, 125);
    ctx.strokeRect(129.5, 1.5, 125, 125);
    ctx.strokeRect(1.5, 129.5, 125, 125);
    ctx.strokeRect(129.5, 129.5, 125, 125);
  }

  // Grit / concrete speckles
  ctx.fillStyle = p.speck;
  for (let i = 0; i < 240; i++) {
    const sx = Math.random() * 256;
    const sy = Math.random() * 256;
    ctx.fillRect(sx, sy, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCrateTexture(theme: LevelTheme): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const colors: Record<LevelTheme, { base: string; dark: string; trim: string; stripe?: boolean }> = {
    office: { base: "#d07d32", dark: "#8c4d16", trim: "#4b290c", stripe: true },
    warehouse: { base: "#c8652e", dark: "#843e18", trim: "#3e1d0b", stripe: true },
    server: { base: "#24374d", dark: "#152231", trim: "#22d3ee" },
    museum: { base: "#b4935e", dark: "#725b36", trim: "#f5d375" },
    penthouse: { base: "#946a40", dark: "#5b3f23", trim: "#fbbf24" },
  };
  const col = colors[theme];

  ctx.fillStyle = col.base;
  ctx.fillRect(0, 0, 128, 128);

  // Outer wood/metal frame bevel
  ctx.strokeStyle = col.trim;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);

  // Slats
  ctx.fillStyle = col.dark;
  ctx.fillRect(14, 38, 100, 4);
  ctx.fillRect(14, 64, 100, 4);
  ctx.fillRect(14, 90, 100, 4);

  // Diagonal crate brace
  ctx.strokeStyle = col.dark;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(16, 112);
  ctx.lineTo(112, 16);
  ctx.stroke();

  // Yellow-black hazard tape strip on office/warehouse crates (like ref image 2)
  if (col.stripe) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(12, 92, 104, 18);
    ctx.clip();
    ctx.fillStyle = "#facc15";
    ctx.fillRect(12, 92, 104, 18);
    ctx.fillStyle = "#111827";
    for (let x = -20; x < 140; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 92);
      ctx.lineTo(x + 11, 92);
      ctx.lineTo(x + 1, 110);
      ctx.lineTo(x - 10, 110);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWallTopTexture(theme: LevelTheme): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const topMap: Record<LevelTheme, { a: string; b: string; rim: string }> = {
    office: { a: "#7b7f86", b: "#5d6169", rim: "#262a30" },
    warehouse: { a: "#8e887e", b: "#6c675e", rim: "#26282b" },
    server: { a: "#1f374c", b: "#142737", rim: "#22d3ee" },
    museum: { a: "#7a6f7f", b: "#5b5260", rim: "#e8c45a" },
    penthouse: { a: "#4d566b", b: "#353c4d", rim: "#fbbf24" },
  };
  const col = topMap[theme];

  // Outer beveled concrete rim (resembling ref image 1)
  ctx.fillStyle = col.a;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = col.b;
  ctx.fillRect(14, 14, 100, 100);

  // Subtle recessed inner panel cross-lines
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 100, 100);
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.lineTo(64, 114);
  ctx.moveTo(14, 64);
  ctx.lineTo(114, 64);
  ctx.stroke();

  ctx.strokeStyle = col.rim;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);

  // Crisp top-left highlight bevel
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 114);
  ctx.lineTo(14, 14);
  ctx.lineTo(114, 14);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// LED pixel visor face for our cute blue cleaner mascot (matching ref image 3!)
export function createMascotVisorTexture(
  mood: "happy" | "mop" | "caught" | "win" = "happy"
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 140);

  // Deep glossy black visor background
  ctx.fillStyle = "#080e1a";
  ctx.fillRect(0, 0, 256, 140);

  // Subtle inner rim glow
  ctx.strokeStyle = "rgba(186, 230, 253, 0.85)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 120, 48);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#67e8f9";
  ctx.shadowBlur = 10;

  if (mood === "happy" || mood === "win") {
    // Pixel-dotted curved happy eyes ^ ^
    const drawPixelArcEye = (cx: number, cy: number) => {
      for (let i = -3; i <= 3; i++) {
        const x = cx + i * 10;
        const y = cy + (i * i) * 1.9;
        ctx.beginPath();
        ctx.arc(x, y, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y + 7, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawPixelArcEye(78, 52);
    drawPixelArcEye(178, 52);

    // Cheerful smiling LED mouth
    ctx.shadowColor = "#38bdf8";
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.arc(128, 92, 26, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (mood === "mop") {
    // Focused determined cute eyes
    ctx.fillRect(58, 56, 42, 16);
    ctx.fillRect(156, 56, 42, 16);
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.arc(128, 94, 16, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 7;
    ctx.stroke();
  } else {
    // Surprised caught eyes O O
    ctx.beginPath();
    ctx.arc(80, 62, 18, 0, Math.PI * 2);
    ctx.arc(176, 62, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.arc(128, 102, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Cute pink soap bar face texture (matching user's soap reference!)
export function createSoapFaceTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  // Pink glossy soap base
  ctx.fillStyle = "#ff7aa2";
  ctx.fillRect(0, 0, 256, 256);

  // Raised softer pink inner rectangle
  ctx.fillStyle = "#ff9ebb";
  ctx.beginPath();
  ctx.roundRect(26, 26, 204, 204, 52);
  ctx.fill();

  // Top-left white glossy highlight
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.beginPath();
  ctx.ellipse(66, 56, 28, 13, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = "rgba(244, 63, 94, 0.38)";
  ctx.beginPath();
  ctx.ellipse(72, 152, 20, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(184, 152, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Kawaii glossy eyes
  const drawEye = (cx: number, cy: number) => {
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 6, 7, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy + 6, 3.2, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(88, 126);
  drawEye(168, 126);

  // Cute smile
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(128, 138, 22, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Radial glowing soft disc texture for soap bubbles/glow bursts (ref image 1)
export function createGlowBubbleTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(103,232,249,0.95)");
  g.addColorStop(0.7, "rgba(14,165,233,0.45)");
  g.addColorStop(1, "rgba(14,165,233,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
