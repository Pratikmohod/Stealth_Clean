import * as THREE from "three";
import { SoundFX } from "./audio";
import { LEVELS } from "./levels";
import {
  createCleanerMascot,
  createDiamondGem,
  createDustCloudModel,
  createFourPointStarGeometry,
  createGuardModel,
  createLaserEmitter,
  type GuardRig,
  type MascotRig,
} from "./models";
import { castRay, findPath, hasLineOfSight, isBlocked } from "./pathfinding";
import {
  createCrateTexture,
  createFloorTexture,
  createGlowBubbleTexture,
  createWallTopTexture,
} from "./textures";
import type { ControlMode, GameMode, GuardBadge, GuardState, HudSnapshot, LevelDef, MessType, SaveData, Vec2 } from "./types";

const SAVE_KEY = "stealth_clean_3d_save_v1";

interface MessEntity {
  x: number;
  y: number;
  type: MessType;
  progress: number;
  duration: number;
  cleaned: boolean;
  cleanedAt: number;
  mesh: THREE.Object3D;
  ringMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  pillarMesh: THREE.Mesh;
  phase: number;
}

interface GemEntity {
  x: number;
  y: number;
  collected: boolean;
  group: THREE.Group;
}

interface GuardEntity {
  id: number;
  x: number;
  y: number;
  angle: number; // math radians in grid space (0 = +X, PI/2 = +Z)
  speed: number;
  visionDist: number;
  fovRad: number;
  leavesFootprints: boolean;
  footprintTimer: number;
  waypoints: Vec2[];
  wpIdx: number;
  path: Vec2[];
  state: GuardState;
  timer: number;
  slowTimer: number;
  suspicionTarget: Vec2 | null;
  rig: GuardRig;
  coneMesh: THREE.Mesh;
}

interface CameraEntity {
  x: number;
  y: number;
  baseAngle: number;
  angle: number;
  sweepRad: number;
  speed: number;
  range: number;
  fovRad: number;
  phase: number;
  alertCooldown: number;
  mesh: THREE.Group;
  coneMesh: THREE.Mesh;
}

interface LaserEntity {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  switchPos: Vec2;
  active: boolean;
  beamMesh: THREE.Mesh;
  glowMesh: THREE.Mesh;
  switchMesh: THREE.Mesh;
}

interface Particle {
  mesh: THREE.Mesh | THREE.Sprite;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  rotSpeed: number;
}

interface NoiseRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxR: number;
}

interface SoapTrap {
  x: number;
  y: number;
  life: number;
  mesh: THREE.Group;
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + normalizeAngle(b - a) * Math.min(1, t);
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export class StealthCleanEngine {
  private container: HTMLElement;
  private onHud: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldGroup = new THREE.Group();
  private sfx = new SoundFX();

  private mascot!: MascotRig;
  private mascotGlow!: THREE.PointLight;
  private pathArrowGroup = new THREE.Group();
  private exitGroup = new THREE.Group();
  private exitRingMat!: THREE.MeshBasicMaterial;
  private exitPadMat!: THREE.MeshStandardMaterial;

  private grid: number[][] = [];
  private rows = 16;
  private cols = 12;
  private levelIdx = 0;
  private level: LevelDef = LEVELS[0];
  private mode: GameMode = "title";
  private save: SaveData;

  private messes: MessEntity[] = [];
  private gems: GemEntity[] = [];
  private guards: GuardEntity[] = [];
  private cameras: CameraEntity[] = [];
  private lasers: LaserEntity[] = [];
  private soapTraps: SoapTrap[] = [];
  private noiseRings: NoiseRing[] = [];
  private particles: Particle[] = [];

  private player = {
    x: 1.5,
    y: 14.5,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    speed: 3.9,
    path: [] as Vec2[],
    mopping: false,
    moving: false,
    animTime: 0,
    radius: 0.28,
    trailTimer: 0,
  };

  private joystick = { x: 0, y: 0 };

  private time = 0;
  private elapsed = 0;
  private cleanedCount = 0;
  private gemsCollected = 0;
  private exitUnlocked = false;
  private soapAmmo = 2;
  private sprayAmmo = 2;
  private stars = 0;
  private caughtReason = "";
  private toast: string | null = null;
  private toastKey = 0;
  private toastTimer = 0;

  private pointerDown = false;
  private keys: Record<string, boolean> = {};
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private bubbleTex = createGlowBubbleTexture();
  private starGeo = createFourPointStarGeometry(0.14, 0.048, 0.02);

  private rafId = 0;
  private lastTs = 0;
  private lastHudPush = 0;
  private disposed = false;

  constructor(container: HTMLElement, onHud: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHud = onHud;
    this.save = this.loadSave();
    this.sfx.setMuted(this.save.muted);

    // WebGL Renderer with crisp shadows
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Scene (deeper night-slate mood so guard flashlights & glowing tasks pop dramatically!)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1220);
    this.scene.add(this.worldGroup);

    // Camera (top-down angled slightly for crisp 3D depth like Hunter Assassin)
    this.camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.5, 100);

    // Stealth Lighting: darker moody ambient outside flashlight cones, crisp shadows
    const hemi = new THREE.HemisphereLight(0x9fb4cc, 0x162033, 0.62);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xe2ecff, 0.64);
    sun.position.set(11, 26, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 52;
    const d = 14;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.24);
    rim.position.set(-10, 12, -10);
    this.scene.add(rim);

    this.scene.add(this.pathArrowGroup);

    // Build mascot with a close-range glow light scaled equally to map light range
    this.mascot = createCleanerMascot();
    this.mascotGlow = new THREE.PointLight(0xbae6fd, 3.0, 5.2, 1.25);
    this.mascotGlow.position.set(0, 1.4, 0.2);
    this.mascot.root.add(this.mascotGlow);
    this.scene.add(this.mascot.root);

    // Init particle pool (glowing cyan soap bubbles + 4-point sparkles)
    this.initParticles();

    // Load initial scene for live animated title backdrop
    this.loadLevel(0);
    this.resize();
    this.bindEvents();
    this.pushHud(true);

    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private loadSave(): SaveData {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const mode: ControlMode = parsed.controlMode === "joystick" ? "joystick" : "tap";
        const sens = Number(parsed.sensitivity);
        return {
          unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
          totalGems: Math.max(0, Number(parsed.totalGems) || 0),
          muted: Boolean(parsed.muted),
          controlMode: mode,
          sensitivity: Number.isFinite(sens) ? Math.max(0.5, Math.min(1.6, sens)) : 1.0,
          levelStats: parsed.levelStats && typeof parsed.levelStats === "object" ? parsed.levelStats : {},
        };
      }
    } catch {}
    return {
      unlockedLevel: 1,
      totalGems: 0,
      muted: false,
      controlMode: "tap",
      sensitivity: 1.0,
      levelStats: {},
    };
  }

  public setControlMode(mode: ControlMode) {
    this.save.controlMode = mode;
    if (mode === "joystick") {
      this.player.path = [];
      this.clearPathArrow();
    } else {
      this.joystick.x = 0;
      this.joystick.y = 0;
    }
    this.persistSave();
    this.pushHud(true);
  }

  public setSensitivity(value: number) {
    this.save.sensitivity = Math.max(0.5, Math.min(1.6, Number(value.toFixed(2))));
    this.persistSave();
    this.pushHud(true);
  }

  public setJoystickVector(x: number, y: number) {
    this.joystick.x = x;
    this.joystick.y = y;
  }

  private persistSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {}
  }

  private initParticles() {
    for (let i = 0; i < 80; i++) {
      const isBubble = i < 45;
      const mesh = isBubble
        ? new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: this.bubbleTex,
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
            })
          )
        : new THREE.Mesh(
            this.starGeo,
            new THREE.MeshBasicMaterial({
              color: i % 2 === 0 ? 0xfde047 : 0x67e8f9,
              transparent: true,
              opacity: 0.95,
              toneMapped: false,
            })
          );
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        rotSpeed: 4,
      });
    }
  }

  private emitBubble(x: number, z: number, speed = 1.0, scale = 0.42) {
    for (let i = 0; i < 45; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0.48 + Math.random() * 0.25;
      p.maxLife = p.life;
      p.mesh.visible = true;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.35, 0.22 + Math.random() * 0.25, z + (Math.random() - 0.5) * 0.35);
      p.mesh.scale.set(scale, scale, scale);
      const a = Math.random() * Math.PI * 2;
      p.vx = Math.cos(a) * (0.4 + Math.random() * speed);
      p.vy = 0.9 + Math.random() * 1.1;
      p.vz = Math.sin(a) * (0.4 + Math.random() * speed);
      return;
    }
  }

  private emitSparkles(x: number, z: number, count = 10) {
    let spawned = 0;
    for (let i = 45; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0.55 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.mesh.visible = true;
      p.mesh.position.set(x, 0.35, z);
      p.mesh.scale.setScalar(0.8 + Math.random() * 0.6);
      const a = (Math.PI * 2 * spawned) / count + Math.random() * 0.3;
      const spd = 1.2 + Math.random() * 1.8;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.0 + Math.random() * 1.6;
      p.vz = Math.sin(a) * spd;
      p.rotSpeed = (Math.random() - 0.5) * 12;
      spawned++;
    }
  }

  private clearWorld() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.messes = [];
    this.gems = [];
    this.guards = [];
    this.cameras = [];
    this.lasers = [];
    this.soapTraps = [];
    this.noiseRings = [];
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
    this.clearPathArrow();
  }

  private gridToWorld(gx: number, gy: number): Vec2 {
    return { x: gx - this.cols / 2, y: gy - this.rows / 2 };
  }

  private worldToGrid(wx: number, wz: number): Vec2 {
    return { x: wx + this.cols / 2, y: wz + this.rows / 2 };
  }

  public loadLevel(idx: number) {
    this.clearWorld();
    this.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    const def = LEVELS[this.levelIdx];
    this.level = def;
    this.grid = def.map.map((row) => row.split("").map((ch) => (ch === "1" ? 1 : ch === "2" ? 2 : 0)));
    this.rows = this.grid.length;
    this.cols = this.grid[0].length;
    this.elapsed = 0;
    this.cleanedCount = 0;
    this.gemsCollected = 0;
    this.exitUnlocked = false;
    this.soapAmmo = def.soapStart;
    this.sprayAmmo = def.sprayStart;
    this.stars = 0;
    this.caughtReason = "";

    // Floor with procedural concrete/hex texture
    const floorTex = createFloorTexture(def.theme);
    floorTex.repeat.set(this.cols / 2, this.rows / 2);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(this.cols, this.rows),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.worldGroup.add(floor);

    // Walls & Crates with real shadows & beveled top textures
    const wallTopMat = new THREE.MeshStandardMaterial({ map: createWallTopTexture(def.theme), roughness: 0.65 });
    const wallSideMat = new THREE.MeshStandardMaterial({
      color: def.theme === "warehouse" ? 0x3b3f46 : def.theme === "server" ? 0x101c28 : 0x2f353d,
      roughness: 0.78,
    });
    const crateMat = new THREE.MeshStandardMaterial({ map: createCrateTexture(def.theme), roughness: 0.68 });

    const wallGeo = new THREE.BoxGeometry(1, 0.92, 1);
    const crateGeo = new THREE.BoxGeometry(0.92, 0.76, 0.92);

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const cell = this.grid[y][x];
        if (cell === 0) continue;
        const pos = this.gridToWorld(x + 0.5, y + 0.5);
        if (cell === 1) {
          const wall = new THREE.Mesh(wallGeo, [
            wallSideMat,
            wallSideMat,
            wallTopMat,
            wallSideMat,
            wallSideMat,
            wallSideMat,
          ]);
          wall.position.set(pos.x, 0.46, pos.y);
          wall.castShadow = true;
          wall.receiveShadow = true;
          this.worldGroup.add(wall);
        } else {
          const crate = new THREE.Mesh(crateGeo, crateMat);
          crate.position.set(pos.x, 0.38, pos.y);
          crate.castShadow = true;
          crate.receiveShadow = true;
          this.worldGroup.add(crate);
        }
      }
    }

    // Glowing Exit Pad
    this.exitGroup = new THREE.Group();
    const exitPos = this.gridToWorld(def.exit.x, def.exit.y);
    this.exitGroup.position.set(exitPos.x, 0.02, exitPos.y);
    this.exitPadMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x10b981,
      emissiveIntensity: 0.1,
      roughness: 0.3,
    });
    const exitPad = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.06, 20), this.exitPadMat);
    this.exitGroup.add(exitPad);

    this.exitRingMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.6,
      toneMapped: false,
    });
    const exitRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 28), this.exitRingMat);
    exitRing.rotation.x = Math.PI / 2;
    exitRing.position.y = 0.05;
    this.exitGroup.add(exitRing);
    this.worldGroup.add(this.exitGroup);

    // Messes
    for (const m of def.messes) {
      this.spawnMessEntity(m.x, m.y, m.type);
    }

    // Soap Diamond Gems on metallic pedestals (matching ref image 2)
    for (const g of def.gems) {
      const group = createDiamondGem();
      const wp = this.gridToWorld(g.x, g.y);
      group.position.set(wp.x, 0, wp.y);
      this.worldGroup.add(group);
      this.gems.push({ x: g.x, y: g.y, collected: false, group });
    }

    // Compute fair light range proportional to map size (equal for guard AND cleaner!)
    const mapDiag = Math.hypot(this.cols, this.rows);
    const balancedLightRange = Math.max(4.4, Math.min(6.4, mapDiag * 0.255));
    this.mascotGlow.distance = balancedLightRange;

    // Guards with raycasted vision cones
    // Visible awareness ring shrinks as level rises, then stays constant at 0.5x (Level 4+)
    const awarenessRingScale = Math.max(0.5, 1.0 - (def.id - 1) * 0.18);
    def.guards.forEach((gDef, i) => {
      const start = gDef.waypoints[0];
      const next = gDef.waypoints[1] || start;
      const rig = createGuardModel();
      rig.senseRing.scale.setScalar(awarenessRingScale);
      // Real flashlight spotlight matching the map-balanced light range
      const torch = new THREE.SpotLight(0xfff7d6, 11.5, balancedLightRange + 1.0, (gDef.fovDeg * Math.PI) / 360 * 1.15, 0.35, 1.15);
      torch.position.set(0, 0.72, 0.35);
      torch.target.position.set(0, 0.0, balancedLightRange);
      rig.body.add(torch);
      rig.body.add(torch.target);
      const wp = this.gridToWorld(start.x, start.y);
      rig.root.position.set(wp.x, 0, wp.y);
      this.worldGroup.add(rig.root);

      const coneMesh = new THREE.Mesh(
        new THREE.BufferGeometry(),
        new THREE.MeshBasicMaterial({
          color: 0xfef3c7,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      coneMesh.position.y = 0.045;
      this.worldGroup.add(coneMesh);

      this.guards.push({
        id: i,
        x: start.x,
        y: start.y,
        angle: Math.atan2(next.y - start.y, next.x - start.x),
        speed: gDef.speed,
        visionDist: balancedLightRange,
        fovRad: (gDef.fovDeg * Math.PI) / 180,
        leavesFootprints: Boolean(gDef.leavesFootprints),
        footprintTimer: 2.2,
        waypoints: gDef.waypoints.map((w) => ({ ...w })),
        wpIdx: gDef.waypoints.length > 1 ? 1 : 0,
        path: [],
        state: "patrol",
        timer: 0,
        slowTimer: 0,
        suspicionTarget: null,
        rig,
        coneMesh,
      });
    });

    // Security Cameras
    for (const cDef of def.cameras) {
      const mesh = createLaserEmitter();
      const wp = this.gridToWorld(cDef.x, cDef.y);
      mesh.position.set(wp.x, 0.25, wp.y);
      this.worldGroup.add(mesh);

      const coneMesh = new THREE.Mesh(
        new THREE.BufferGeometry(),
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      coneMesh.position.y = 0.05;
      this.worldGroup.add(coneMesh);

      this.cameras.push({
        x: cDef.x,
        y: cDef.y,
        baseAngle: cDef.baseAngle,
        angle: cDef.baseAngle,
        sweepRad: (cDef.sweepDeg * Math.PI) / 180,
        speed: cDef.speed,
        range: balancedLightRange * 0.9,
        fovRad: (cDef.fovDeg * Math.PI) / 180,
        phase: Math.random() * Math.PI * 2,
        alertCooldown: 0,
        mesh,
        coneMesh,
      });
    }

    // Lasers & Switches
    for (const lDef of def.lasers) {
      const p1 = this.gridToWorld(lDef.x1, lDef.y1);
      const p2 = this.gridToWorld(lDef.x2, lDef.y2);
      const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) / 2;
      const midZ = (p1.y + p2.y) / 2;
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);

      const beamMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, len, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd1dc, toneMapped: false })
      );
      beamMesh.position.set(midX, 0.42, midZ);
      beamMesh.rotation.z = Math.PI / 2;
      beamMesh.rotation.y = -ang;
      this.worldGroup.add(beamMesh);

      const glowMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, len, 8),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.42, toneMapped: false })
      );
      glowMesh.position.copy(beamMesh.position);
      glowMesh.rotation.copy(beamMesh.rotation);
      this.worldGroup.add(glowMesh);

      // Emitter housings
      const e1 = createLaserEmitter();
      e1.position.set(p1.x, 0, p1.y);
      const e2 = createLaserEmitter();
      e2.position.set(p2.x, 0, p2.y);
      this.worldGroup.add(e1, e2);

      // Circuit switch pad on floor
      const sp = this.gridToWorld(lDef.switchPos.x, lDef.switchPos.y);
      const switchMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.09, 16),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.55,
          roughness: 0.3,
        })
      );
      switchMesh.position.set(sp.x, 0.045, sp.y);
      this.worldGroup.add(switchMesh);

      this.lasers.push({
        x1: lDef.x1,
        y1: lDef.y1,
        x2: lDef.x2,
        y2: lDef.y2,
        switchPos: { ...lDef.switchPos },
        active: lDef.active !== false,
        beamMesh,
        glowMesh,
        switchMesh,
      });
    }

    // Player spawn
    this.player.x = def.spawn.x;
    this.player.y = def.spawn.y;
    this.player.angle = -Math.PI / 2;
    this.player.path = [];
    this.player.mopping = false;
    this.player.moving = false;
    this.mascot.setMood("happy");
    const sp = this.gridToWorld(this.player.x, this.player.y);
    this.mascot.root.position.set(sp.x, 0, sp.y);

    this.fitCamera();
    this.pushHud(true);
  }

  private spawnMessEntity(gx: number, gy: number, type: MessType) {
    const wp = this.gridToWorld(gx, gy);
    let mesh: THREE.Object3D;

    if (type === "spill") {
      // Fluffy animated multi-puff Dust Cloud (matching user's dust reference!)
      mesh = createDustCloudModel();
    } else if (type === "footprint") {
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.7 });
      const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.24), mat);
      f1.position.set(-0.1, 0.015, -0.06);
      const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.24), mat);
      f2.position.set(0.1, 0.015, 0.08);
      grp.add(f1, f2);
      mesh = grp;
    } else if (type === "graffiti") {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.03, 0.55),
        new THREE.MeshStandardMaterial({
          color: 0xd946ef,
          emissive: 0xa21caf,
          emissiveIntensity: 0.35,
          roughness: 0.4,
        })
      );
    } else {
      // Trash: crumpled paper + red soda can
      const grp = new THREE.Group();
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, metalness: 0.5, roughness: 0.3 })
      );
      can.rotation.z = Math.PI / 2;
      can.position.set(0.12, 0.1, 0);
      can.castShadow = true;
      const paper = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.13, 0),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 })
      );
      paper.position.set(-0.14, 0.11, 0.08);
      paper.castShadow = true;
      grp.add(can, paper);
      mesh = grp;
    }

    mesh.position.set(wp.x, 0.02, wp.y);
    this.worldGroup.add(mesh);

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.5, 24),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(wp.x, 0.055, wp.y);
    ringMesh.visible = false;
    this.worldGroup.add(ringMesh);

    // Compulsory-task shining golden beacon ring on floor
    const beaconMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.52, 24),
      new THREE.MeshBasicMaterial({
        color: type === "spill" ? 0xfbbf24 : type === "graffiti" ? 0xf472b6 : 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        toneMapped: false,
      })
    );
    beaconMesh.rotation.x = -Math.PI / 2;
    beaconMesh.position.set(wp.x, 0.04, wp.y);
    this.worldGroup.add(beaconMesh);

    // Soft shimmering vertical light pillar so players spot required tasks immediately
    const pillarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 0.95, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: type === "spill" ? 0xfde047 : type === "graffiti" ? 0xf472b6 : 0x67e8f9,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      })
    );
    pillarMesh.position.set(wp.x, 0.48, wp.y);
    this.worldGroup.add(pillarMesh);

    this.messes.push({
      x: gx,
      y: gy,
      type,
      progress: 0,
      duration: type === "trash" ? 0 : type === "graffiti" ? 1.4 : type === "footprint" ? 0.65 : 1.0,
      cleaned: false,
      cleanedAt: -10,
      mesh,
      ringMesh,
      beaconMesh,
      pillarMesh,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private fitCamera() {
    const w = this.container.clientWidth || 360;
    const h = this.container.clientHeight || 640;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    // Camera distance so full level fits nicely in 9:16 portrait with room for HUD
    const vFov = (this.camera.fov * Math.PI) / 180;
    const distV = (this.rows + 3.2) / (2 * Math.tan(vFov / 2));
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const distH = (this.cols + 1.2) / (2 * Math.tan(hFov / 2));
    const dist = Math.max(distV, distH);

    // Slight tilt (+Z) gives awesome 3D depth to walls, crates, and mascot!
    this.camera.position.set(0, dist * 0.95, dist * 0.34);
    this.camera.lookAt(0, 0, 0.25);
  }

  private resize = () => {
    const w = this.container.clientWidth || 360;
    const h = this.container.clientHeight || 640;
    this.renderer.setSize(w, h, false);
    this.fitCamera();
  };

  private showToast(msg: string, duration = 2.0) {
    this.toast = msg;
    this.toastKey++;
    this.toastTimer = duration;
    this.pushHud(true);
  }

  // Public Controls called from React/Motion UI
  public startLevel(idx: number) {
    this.sfx.unlock();
    this.loadLevel(idx);
    this.mode = "playing";
    this.showToast(`Shift ${this.level.id}: ${this.level.name}`, 2.1);
    this.pushHud(true);
  }

  public openTitle() {
    this.mode = "title";
    this.pushHud(true);
  }

  public openLevelSelect() {
    this.sfx.unlock();
    this.mode = "levels";
    this.pushHud(true);
  }

  public pause() {
    if (this.mode !== "playing") return;
    this.mode = "paused";
    this.pushHud(true);
  }

  public resume() {
    if (this.mode !== "paused") return;
    this.mode = "playing";
    this.pushHud(true);
  }

  public toggleMute() {
    this.sfx.unlock();
    this.save.muted = this.sfx.toggleMute();
    this.persistSave();
    this.pushHud(true);
  }

  public deploySoapSlick() {
    if (this.mode !== "playing" || this.soapAmmo <= 0) return;
    this.sfx.unlock();
    this.soapAmmo--;

    const grp = new THREE.Group();
    const puddle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.48, 0.035, 16),
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.45,
        roughness: 0.1,
        transparent: true,
        opacity: 0.85,
      })
    );
    grp.add(puddle);
    const wp = this.gridToWorld(this.player.x, this.player.y);
    grp.position.set(wp.x, 0.02, wp.y);
    this.worldGroup.add(grp);

    this.soapTraps.push({ x: this.player.x, y: this.player.y, life: 25, mesh: grp });
    this.emitBubble(wp.x, wp.y, 0.8, 0.48);
    this.emitBubble(wp.x, wp.y, 0.8, 0.36);
    this.sfx.trashPickup();
    this.showToast("Soap Slick placed!", 1.3);
    this.pushHud(true);
  }

  public deployLureSpray() {
    if (this.mode !== "playing" || this.sprayAmmo <= 0) return;
    this.sfx.unlock();
    this.sprayAmmo--;
    const wp = this.gridToWorld(this.player.x, this.player.y);

    // Double concentric icy cyan expanding Freeze Foam rings
    for (let k = 0; k < 2; k++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.86, 1.0, 40),
        new THREE.MeshBasicMaterial({
          color: k === 0 ? 0x38bdf8 : 0xa5f3fc,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          toneMapped: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(wp.x, 0.12 + k * 0.02, wp.y);
      this.worldGroup.add(ring);
      this.noiseRings.push({ mesh: ring, life: 0.95 - k * 0.12, maxLife: 0.95, maxR: 7.2 - k * 1.6 });
    }

    this.sfx.spray();
    let slowed = 0;
    for (const g of this.guards) {
      if (g.state === "stunned") continue;
      if (Math.hypot(g.x - this.player.x, g.y - this.player.y) <= 7.5) {
        g.slowTimer = 5.0;
        const gwp = this.gridToWorld(g.x, g.y);
        this.emitBubble(gwp.x, gwp.y, 0.6, 0.44);
        this.emitBubble(gwp.x, gwp.y, 0.6, 0.36);
        slowed++;
      }
    }
    this.showToast(slowed > 0 ? `Freeze Foam! ${slowed} guard${slowed > 1 ? "s" : ""} slowed!` : "Freeze Foam released!", 1.7);
    this.pushHud(true);
  }

  private clearPathArrow() {
    while (this.pathArrowGroup.children.length > 0) {
      const c = this.pathArrowGroup.children[0] as THREE.Mesh;
      c.geometry?.dispose();
      this.pathArrowGroup.remove(c);
    }
  }

  // Smooth glowing curved yellow-to-orange path preview arrow (matching ref image 2!)
  private rebuildPathArrow() {
    this.clearPathArrow();
    if (this.player.path.length === 0) return;

    const pts = [new THREE.Vector3(this.player.x - this.cols / 2, 0.08, this.player.y - this.rows / 2)];
    for (const p of this.player.path) {
      pts.push(new THREE.Vector3(p.x - this.cols / 2, 0.08, p.y - this.rows / 2));
    }
    if (pts.length < 2) return;

    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(12, pts.length * 6), 0.1, 8, false),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9, toneMapped: false })
    );
    this.pathArrowGroup.add(tube);

    const end = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const ang = Math.atan2(end.z - prev.z, end.x - prev.x);
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.48, 3),
      new THREE.MeshBasicMaterial({ color: 0xf97316, toneMapped: false })
    );
    head.rotation.z = -Math.PI / 2;
    head.rotation.y = -ang;
    head.position.set(end.x, 0.1, end.z);
    this.pathArrowGroup.add(head);
  }

  private setTargetFromPointer(clientX: number, clientY: number) {
    if (this.mode !== "playing") return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return;
    const g = this.worldToGrid(hit.x, hit.z);
    if (g.x < 0 || g.y < 0 || g.x >= this.cols || g.y >= this.rows) return;
    const path = findPath(this.grid, this.player.x, this.player.y, g.x, g.y);
    if (path.length > 0) {
      this.player.path = path;
      this.rebuildPathArrow();
    }
  }

  private onPointerDown = (e: PointerEvent) => {
    this.sfx.unlock();
    if (this.mode !== "playing" || this.save.controlMode === "joystick") return;
    this.pointerDown = true;
    this.setTargetFromPointer(e.clientX, e.clientY);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerDown || this.mode !== "playing" || this.save.controlMode === "joystick") return;
    this.setTargetFromPointer(e.clientX, e.clientY);
  };

  private onPointerUp = () => {
    this.pointerDown = false;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (this.mode === "playing") {
      if (e.code === "Space") {
        e.preventDefault();
        this.deploySoapSlick();
      } else if (e.code === "KeyE") {
        this.deployLureSpray();
      } else if (e.code === "Escape" || e.code === "KeyP") {
        this.pause();
      }
    } else if (this.mode === "paused" && (e.code === "Escape" || e.code === "KeyP")) {
      this.resume();
    } else if ((this.mode === "caught" || this.mode === "win") && (e.code === "Enter" || e.code === "KeyR")) {
      e.preventDefault();
      this.startLevel(this.levelIdx);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private bindEvents() {
    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.onPointerDown);
    el.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.resize);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onPointerDown);
    el.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }

  private updateConeGeometry(mesh: THREE.Mesh, ox: number, oy: number, angle: number, fovRad: number, range: number) {
    const rays = 26;
    const startA = angle - fovRad * 0.5;
    const positions: number[] = [];
    const baseW = this.gridToWorld(ox, oy);
    for (let i = 0; i < rays; i++) {
      const a1 = startA + (fovRad * i) / rays;
      const a2 = startA + (fovRad * (i + 1)) / rays;
      const h1 = castRay(this.grid, ox, oy, a1, range);
      const h2 = castRay(this.grid, ox, oy, a2, range);
      const w1 = this.gridToWorld(h1.x, h1.y);
      const w2 = this.gridToWorld(h2.x, h2.y);
      positions.push(baseW.x, 0, baseW.y, w1.x, 0, w1.y, w2.x, 0, w2.y);
    }
    const geo = mesh.geometry;
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.computeBoundingSphere();
  }

  private update(dt: number) {
    this.time += dt;

    // Spin floating Pink Soap Bar collectibles & particles always
    for (const g of this.gems) {
      if (g.collected) continue;
      const gm = g.group.getObjectByName("gemMesh");
      if (gm) {
        gm.rotation.y += dt * 1.9;
        gm.position.y = 0.48 + Math.sin(this.time * 3.8 + g.x) * 0.09;
      }
    }

    // Animate compulsory cleaning tasks: pulsing shine beacons, light pillars, billowing dust!
    for (const m of this.messes) {
      if (m.cleaned) continue;
      const p = 0.5 + 0.5 * Math.sin(this.time * 4.4 + m.phase);
      const showUrgent = !this.exitUnlocked;
      m.beaconMesh.visible = true;
      m.beaconMesh.scale.setScalar(showUrgent ? 0.92 + p * 0.28 : 0.85 + p * 0.08);
      (m.beaconMesh.material as THREE.MeshBasicMaterial).opacity = showUrgent ? 0.38 + p * 0.48 : 0.16;

      m.pillarMesh.visible = showUrgent;
      if (showUrgent) {
        m.pillarMesh.scale.set(0.9 + p * 0.18, 0.85 + p * 0.32, 0.9 + p * 0.18);
        (m.pillarMesh.material as THREE.MeshBasicMaterial).opacity = 0.09 + p * 0.14;
      }

      if (m.type === "spill") {
        // Gentle billowing dust cloud animation
        const puffScale = 0.94 + Math.sin(this.time * 3.2 + m.phase) * 0.08;
        m.mesh.scale.set(puffScale, 0.95 + Math.cos(this.time * 2.8 + m.phase) * 0.1, puffScale);
        m.mesh.rotation.y += dt * 0.55;
      } else if (m.type === "trash") {
        m.mesh.position.y = 0.03 + p * 0.06;
        m.mesh.rotation.y += dt * 0.9;
      }
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 4.2 * dt;
      if (p.mesh.position.y < 0.08) {
        p.mesh.position.y = 0.08;
        p.vy *= -0.35;
      }
      const alpha = p.life / p.maxLife;
      if (p.mesh instanceof THREE.Sprite) {
        p.mesh.material.opacity = alpha;
        p.mesh.scale.setScalar(0.32 + (1 - alpha) * 0.25);
      } else {
        p.mesh.rotation.z += p.rotSpeed * dt;
        p.mesh.rotation.x += p.rotSpeed * 0.5 * dt;
        p.mesh.scale.setScalar(Math.max(0.05, alpha * 1.1));
      }
    }

    // Idle mascot star spin even on title screen
    this.mascot.starMesh.rotation.z += dt * 4.5;
    this.mascot.headGroup.rotation.z = Math.sin(this.time * 2.6) * 0.05;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.pushHud(true);
      }
    }

    // Animate exit pad
    if (this.exitUnlocked) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
      this.exitPadMat.emissiveIntensity = 0.65 + pulse * 0.7;
      this.exitRingMat.color.setHex(0x34d399);
      this.exitGroup.scale.setScalar(1 + pulse * 0.08);
    } else {
      this.exitPadMat.emissiveIntensity = 0.08;
      this.exitRingMat.color.setHex(0x94a3b8);
      this.exitGroup.scale.setScalar(1);
    }

    if (this.mode !== "playing") {
      // Gentle living patrol cones on title backdrop
      for (const g of this.guards) {
        this.updateConeGeometry(g.coneMesh, g.x, g.y, g.angle + Math.sin(this.time * 0.9 + g.id) * 0.35, g.fovRad, g.visionDist);
        g.rig.reticle.rotation.y += dt * 1.2;
      }
      return;
    }

    this.elapsed += dt;
    this.updatePlayer(dt);
    this.updateMessesAndGems(dt);
    this.updateLasers();
    this.updateGuards(dt);
    this.updateCameras(dt);
    this.updateNoiseRings(dt);
    this.updateSoapTraps(dt);

    if (this.exitUnlocked && Math.hypot(this.player.x - this.level.exit.x, this.player.y - this.level.exit.y) < 0.62) {
      this.triggerWin();
    }

    if (this.time - this.lastHudPush > 0.05) {
      this.pushHud(false);
    }
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    p.animTime += dt;

    // Combined Keyboard + Virtual Joystick direct input
    let ix = this.joystick.x;
    let iy = this.joystick.y;
    if (this.keys["ArrowUp"] || this.keys["KeyW"]) iy -= 1;
    if (this.keys["ArrowDown"] || this.keys["KeyS"]) iy += 1;
    if (this.keys["ArrowLeft"] || this.keys["KeyA"]) ix -= 1;
    if (this.keys["ArrowRight"] || this.keys["KeyD"]) ix += 1;

    const sens = this.save.sensitivity;
    const speed = p.speed * (p.mopping ? 0.8 : 1) * (0.65 + sens * 0.35);
    const inputMag = Math.hypot(ix, iy);
    const smoothing = Math.min(1, dt * (10 + sens * 6));

    if (inputMag > 0.04) {
      if (p.path.length > 0) {
        p.path = [];
        this.clearPathArrow();
      }
      const clampedMag = Math.min(1, inputMag);
      const nxDir = ix / inputMag;
      const nyDir = iy / inputMag;
      const targetVx = nxDir * speed * clampedMag;
      const targetVy = nyDir * speed * clampedMag;
      p.vx += (targetVx - p.vx) * smoothing;
      p.vy += (targetVy - p.vy) * smoothing;

      const nx = p.x + p.vx * dt;
      const ny = p.y + p.vy * dt;
      if (!this.collides(nx, p.y, p.radius)) p.x = nx;
      else p.vx *= 0.2;
      if (!this.collides(p.x, ny, p.radius)) p.y = ny;
      else p.vy *= 0.2;

      p.angle = lerpAngle(p.angle, Math.atan2(nyDir, nxDir), dt * (12 + sens * 5));
      p.moving = true;
    } else if (p.path.length > 0) {
      p.vx *= 0.6;
      p.vy *= 0.6;
      const target = p.path[0];
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.12) {
        p.path.shift();
        this.rebuildPathArrow();
      } else {
        const step = Math.min(dist, speed * dt);
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
        p.angle = lerpAngle(p.angle, Math.atan2(dy, dx), dt * (13 + sens * 4));
        p.moving = true;
      }
    } else {
      // Silky exponential glide-to-stop
      p.vx *= Math.max(0, 1 - dt * 14);
      p.vy *= Math.max(0, 1 - dt * 14);
      if (Math.hypot(p.vx, p.vy) > 0.08) {
        const nx = p.x + p.vx * dt;
        const ny = p.y + p.vy * dt;
        if (!this.collides(nx, p.y, p.radius)) p.x = nx;
        if (!this.collides(p.x, ny, p.radius)) p.y = ny;
        p.moving = true;
      } else {
        p.vx = 0;
        p.vy = 0;
        p.moving = false;
      }
    }

    // Update 3D mascot rig
    const wp = this.gridToWorld(p.x, p.y);
    this.mascot.root.position.set(wp.x, 0, wp.y);
    this.mascot.root.rotation.y = Math.PI / 2 - p.angle;

    if (p.moving) {
      const stride = Math.sin(p.animTime * 15);
      this.mascot.leftLeg.rotation.x = stride * 0.65;
      this.mascot.rightLeg.rotation.x = -stride * 0.65;
      this.mascot.bodyGroup.position.y = Math.abs(stride) * 0.08;
      this.mascot.bodyGroup.rotation.x = 0.12;
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.09;
        this.emitBubble(wp.x, wp.y, 0.25, 0.34);
      }
    } else {
      this.mascot.leftLeg.rotation.x *= 0.8;
      this.mascot.rightLeg.rotation.x *= 0.8;
      this.mascot.bodyGroup.position.y = Math.sin(p.animTime * 3.5) * 0.03;
      this.mascot.bodyGroup.rotation.x *= 0.8;
    }

    if (p.mopping) {
      this.mascot.mopArm.rotation.y = Math.sin(p.animTime * 18) * 0.55;
      this.mascot.setMood("mop");
    } else {
      this.mascot.mopArm.rotation.y *= 0.8;
      this.mascot.setMood("happy");
    }
  }

  private collides(x: number, y: number, r: number): boolean {
    const pts = [
      [x - r, y - r],
      [x + r, y - r],
      [x - r, y + r],
      [x + r, y + r],
    ];
    for (const [cx, cy] of pts) {
      if (isBlocked(this.grid, Math.floor(cx), Math.floor(cy))) return true;
    }
    return false;
  }

  private updateMessesAndGems(dt: number) {
    let mopping = false;
    for (const m of this.messes) {
      if (m.cleaned) continue;
      const d = Math.hypot(this.player.x - m.x, this.player.y - m.y);
      if (d < 0.78) {
        const wp = this.gridToWorld(m.x, m.y);
        if (m.type === "trash") {
          m.cleaned = true;
          m.cleanedAt = this.time;
          m.mesh.visible = false;
          m.ringMesh.visible = false;
          m.beaconMesh.visible = false;
          m.pillarMesh.visible = false;
          this.cleanedCount++;
          this.sfx.trashPickup();
          this.emitSparkles(wp.x, wp.y, 10);
          this.checkQuota();
          this.pushHud(true);
        } else {
          mopping = true;
          m.progress += dt;
          m.ringMesh.visible = true;
          const s = 0.85 + (m.progress / m.duration) * 0.35;
          m.ringMesh.scale.setScalar(s);
          if (Math.random() < 0.45) this.emitBubble(wp.x, wp.y, 0.9, 0.38);
          this.sfx.scrubTick();
          if (m.progress >= m.duration) {
            m.cleaned = true;
            m.cleanedAt = this.time;
            m.mesh.visible = false;
            m.ringMesh.visible = false;
            m.beaconMesh.visible = false;
            m.pillarMesh.visible = false;
            this.cleanedCount++;
            this.sfx.cleanComplete();
            this.emitSparkles(wp.x, wp.y, 14);
            this.checkQuota();
            this.pushHud(true);
          }
        }
      } else {
        m.ringMesh.visible = false;
      }
    }
    this.player.mopping = mopping;

    for (const g of this.gems) {
      if (g.collected) continue;
      if (Math.hypot(this.player.x - g.x, this.player.y - g.y) < 0.68) {
        g.collected = true;
        g.group.visible = false;
        this.gemsCollected++;
        const wp = this.gridToWorld(g.x, g.y);
        this.emitSparkles(wp.x, wp.y, 16);
        this.sfx.gemPickup();
        this.pushHud(true);
      }
    }
  }

  private checkQuota() {
    if (!this.exitUnlocked && this.cleanedCount >= this.level.quota) {
      this.exitUnlocked = true;
      this.sfx.exitUnlock();
      const ep = this.gridToWorld(this.level.exit.x, this.level.exit.y);
      this.emitSparkles(ep.x, ep.y, 20);
      this.showToast("Clean Exit UNLOCKED!", 2.5);
    }
  }

  private updateLasers() {
    for (const l of this.lasers) {
      if (!l.active) continue;
      if (Math.hypot(this.player.x - l.switchPos.x, this.player.y - l.switchPos.y) < 0.62) {
        l.active = false;
        l.beamMesh.visible = false;
        l.glowMesh.visible = false;
        const sm = l.switchMesh.material as THREE.MeshStandardMaterial;
        sm.color.setHex(0x34d399);
        sm.emissive.setHex(0x10b981);
        this.sfx.switchOff();
        const sp = this.gridToWorld(l.switchPos.x, l.switchPos.y);
        this.emitSparkles(sp.x, sp.y, 10);
        this.showToast("Laser disabled!", 1.5);
        continue;
      }
      const flicker = 0.3 + Math.sin(this.time * 28) * 0.16;
      (l.glowMesh.material as THREE.MeshBasicMaterial).opacity = flicker;
      if (pointToSegmentDist(this.player.x, this.player.y, l.x1, l.y1, l.x2, l.y2) < 0.28) {
        this.triggerCaught("Tripped a security laser!");
        return;
      }
    }
  }

  private updateNoiseRings(dt: number) {
    for (let i = this.noiseRings.length - 1; i >= 0; i--) {
      const r = this.noiseRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.worldGroup.remove(r.mesh);
        r.mesh.geometry.dispose();
        this.noiseRings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const scale = 0.3 + t * r.maxR;
      r.mesh.scale.setScalar(scale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.92;
    }
  }

  private updateSoapTraps(dt: number) {
    for (let i = this.soapTraps.length - 1; i >= 0; i--) {
      this.soapTraps[i].life -= dt;
      if (this.soapTraps[i].life <= 0) {
        this.worldGroup.remove(this.soapTraps[i].mesh);
        this.soapTraps.splice(i, 1);
      }
    }
  }

  private updateGuards(dt: number) {
    for (const g of this.guards) {
      if (g.state === "stunned") {
        g.timer -= dt;
        g.rig.body.rotation.x = Math.PI / 2.2;
        g.rig.body.position.y = 0.2;
        g.coneMesh.visible = false;
        g.rig.reticle.visible = false;
        if (g.timer <= 0) {
          g.state = "patrol";
          g.rig.body.rotation.x = 0;
          g.rig.body.position.y = 0;
          g.coneMesh.visible = true;
          g.rig.reticle.visible = true;
        }
        continue;
      }

      // Check soap slick slip
      for (let i = this.soapTraps.length - 1; i >= 0; i--) {
        const trap = this.soapTraps[i];
        if (Math.hypot(g.x - trap.x, g.y - trap.y) < 0.6) {
          this.worldGroup.remove(trap.mesh);
          this.soapTraps.splice(i, 1);
          g.state = "stunned";
          g.timer = 3.5;
          const wp = this.gridToWorld(g.x, g.y);
          this.emitSparkles(wp.x, wp.y, 12);
          this.sfx.slip();
          this.showToast("Guard slipped!", 1.4);
          break;
        }
      }
      if (g.state === "stunned") continue;

      if (g.leavesFootprints && g.state === "patrol") {
        g.footprintTimer -= dt;
        if (g.footprintTimer <= 0 && this.messes.length < 34) {
          g.footprintTimer = 3.8;
          this.spawnMessEntity(g.x, g.y, "footprint");
        }
      }

      const dx = this.player.x - g.x;
      const dy = this.player.y - g.y;
      const dist = Math.hypot(dx, dy);
      const angleToPlayer = Math.atan2(dy, dx);
      const angleDiff = Math.abs(normalizeAngle(angleToPlayer - g.angle));
      const hasLOS = hasLineOfSight(this.grid, g.x, g.y, this.player.x, this.player.y);

      // 360° limited surrounding awareness (even when mascot is directly behind the guard!)
      const senseRadius = this.player.mopping ? 3.5 : this.player.moving ? 2.6 : 1.9;
      const sensesBehindOrSide = dist <= senseRadius && hasLOS;
      const seesPlayer = dist <= g.visionDist && angleDiff <= g.fovRad * 0.5 && hasLOS;

      if (seesPlayer) {
        if (g.state !== "alert") {
          this.sfx.alert();
          // Radio nearby guards to investigate!
          for (const other of this.guards) {
            if (other.id === g.id || other.state === "alert" || other.state === "stunned") continue;
            if (Math.hypot(other.x - g.x, other.y - g.y) <= 6.8) {
              other.state = "suspicious";
              other.timer = 4.0;
              other.suspicionTarget = { x: this.player.x, y: this.player.y };
              other.path = findPath(this.grid, other.x, other.y, this.player.x, this.player.y);
            }
          }
        }
        g.state = "alert";
        g.timer = 3.6;
        g.suspicionTarget = { x: this.player.x, y: this.player.y };
        g.path = findPath(this.grid, g.x, g.y, this.player.x, this.player.y);
      } else if (sensesBehindOrSide) {
        // Immediately turn head/flashlight toward the mascot behind/beside the guard!
        if (g.state === "patrol") {
          this.sfx.suspicious();
        }
        g.state = dist <= 1.35 ? "alert" : "suspicious";
        g.timer = 3.8;
        g.suspicionTarget = { x: this.player.x, y: this.player.y };
        g.angle = lerpAngle(g.angle, angleToPlayer, dt * 11);
        g.path = findPath(this.grid, g.x, g.y, this.player.x, this.player.y);
      } else if (g.state === "patrol") {
        // Notice freshly cleaned mess inside vision cone
        for (const m of this.messes) {
          if (!m.cleaned || this.time - m.cleanedAt > 2.8) continue;
          const md = Math.hypot(m.x - g.x, m.y - g.y);
          const ma = Math.abs(normalizeAngle(Math.atan2(m.y - g.y, m.x - g.x) - g.angle));
          if (md < g.visionDist && ma < g.fovRad * 0.52 && hasLineOfSight(this.grid, g.x, g.y, m.x, m.y)) {
            g.state = "suspicious";
            g.timer = 3.8;
            g.suspicionTarget = { x: m.x, y: m.y };
            g.path = findPath(this.grid, g.x, g.y, m.x, m.y);
            this.sfx.suspicious();
            break;
          }
        }
      }

      let moveSpeed = g.speed;
      if (g.state === "alert") {
        moveSpeed = g.speed * 1.62;
        g.timer -= dt;
        if (g.timer <= 0 && !seesPlayer) {
          g.state = "suspicious";
          g.timer = 2.8;
        }
      } else if (g.state === "suspicious") {
        moveSpeed = g.speed * 1.24;
        g.timer -= dt;
        if (g.timer <= 0) {
          g.state = "patrol";
          g.path = [];
        }
      } else if (g.path.length === 0) {
        const wp = g.waypoints[g.wpIdx];
        g.path = findPath(this.grid, g.x, g.y, wp.x, wp.y);
        if (Math.hypot(g.x - wp.x, g.y - wp.y) < 0.25) {
          g.wpIdx = (g.wpIdx + 1) % g.waypoints.length;
        }
      }

      if (g.slowTimer > 0) g.slowTimer = Math.max(0, g.slowTimer - dt);
      const slowMult = g.slowTimer > 0 ? 0.38 : 1.0;

      if (g.path.length > 0) {
        const next = g.path[0];
        const ndx = next.x - g.x;
        const ndy = next.y - g.y;
        const ndist = Math.hypot(ndx, ndy);
        if (ndist < 0.14) {
          g.path.shift();
        } else {
          const step = Math.min(ndist, moveSpeed * slowMult * dt);
          g.x += (ndx / ndist) * step;
          g.y += (ndy / ndist) * step;
          const sweep = g.state === "patrol" ? Math.sin(this.time * 2.2 * slowMult + g.id * 1.7) * 0.28 : 0;
          g.angle = lerpAngle(g.angle, Math.atan2(ndy, ndx) + sweep, dt * (g.state === "alert" ? 13 : 8) * slowMult);
        }
      } else if (g.state === "suspicious") {
        g.angle += Math.sin(this.time * 5.2 * slowMult) * dt * 2.5 * slowMult;
      }

      const wp = this.gridToWorld(g.x, g.y);
      g.rig.root.position.set(wp.x, 0, wp.y);
      g.rig.body.rotation.y = Math.PI / 2 - g.angle;

      // Pulsing orange 4-triangle reticle (ref image 2)
      const pulse = 1 + Math.sin(this.time * 6 + g.id) * 0.12;
      g.rig.reticle.scale.setScalar(pulse);
      g.rig.reticle.rotation.y += dt * (g.state === "alert" ? 3.5 : 1.0);

      // Update cone color & geometry (additive bright beam cutting through darker floor)
      const coneMat = g.coneMesh.material as THREE.MeshBasicMaterial;
      if (g.slowTimer > 0) {
        coneMat.color.setHex(0x7dd3fc);
        coneMat.opacity = g.state === "alert" ? 0.44 : 0.3;
        g.rig.uniformMat.color.setHex(0x0284c7);
      } else if (g.state === "alert") {
        coneMat.color.setHex(0xf43f5e);
        coneMat.opacity = 0.52;
        g.rig.uniformMat.color.setHex(0xbe123c);
      } else if (g.state === "suspicious") {
        coneMat.color.setHex(0xfbbf24);
        coneMat.opacity = 0.44;
        g.rig.uniformMat.color.setHex(0x334155);
      } else {
        coneMat.color.setHex(0xfff3c4);
        coneMat.opacity = 0.34;
        g.rig.uniformMat.color.setHex(0x1e293b);
      }
      this.updateConeGeometry(g.coneMesh, g.x, g.y, g.angle, g.fovRad, g.visionDist);

      if (Math.hypot(g.x - this.player.x, g.y - this.player.y) < 0.52) {
        this.triggerCaught("Caught by the Night Watchman!");
        return;
      }
    }
  }

  private updateCameras(dt: number) {
    for (const c of this.cameras) {
      if (c.alertCooldown > 0) c.alertCooldown -= dt;
      c.phase += dt * c.speed;
      c.angle = c.baseAngle + Math.sin(c.phase) * (c.sweepRad * 0.5);
      this.updateConeGeometry(c.coneMesh, c.x, c.y, c.angle, c.fovRad, c.range);

      const coneMat = c.coneMesh.material as THREE.MeshBasicMaterial;
      const dx = this.player.x - c.x;
      const dy = this.player.y - c.y;
      const d = Math.hypot(dx, dy);
      const ad = Math.abs(normalizeAngle(Math.atan2(dy, dx) - c.angle));
      const spotted =
        d <= c.range &&
        ad <= c.fovRad * 0.48 &&
        hasLineOfSight(this.grid, c.x, c.y, this.player.x, this.player.y);

      coneMat.opacity = spotted || c.alertCooldown > 1.2 ? 0.5 : 0.24;

      if (spotted && c.alertCooldown <= 0) {
        c.alertCooldown = 2.2;
        this.sfx.alert();

        // Emit red/orange alarm ping ring at the spotted location
        const wp = this.gridToWorld(this.player.x, this.player.y);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.84, 1.0, 36),
          new THREE.MeshBasicMaterial({
            color: 0xf43f5e,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.95,
            toneMapped: false,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(wp.x, 0.14, wp.y);
        this.worldGroup.add(ring);
        this.noiseRings.push({ mesh: ring, life: 0.85, maxLife: 0.85, maxR: 5.2 });

        // Alert the closest non-stunned guard toward the mascot's position
        let closestGuard: GuardEntity | null = null;
        let closestDist = Infinity;
        for (const g of this.guards) {
          if (g.state === "stunned") continue;
          const gd = Math.hypot(g.x - this.player.x, g.y - this.player.y);
          if (gd < closestDist) {
            closestDist = gd;
            closestGuard = g;
          }
        }

        if (closestGuard) {
          closestGuard.state = "alert";
          closestGuard.timer = 4.5;
          closestGuard.suspicionTarget = { x: this.player.x, y: this.player.y };
          closestGuard.path = findPath(this.grid, closestGuard.x, closestGuard.y, this.player.x, this.player.y);
          closestGuard.angle = Math.atan2(this.player.y - closestGuard.y, this.player.x - closestGuard.x);
          this.showToast("Camera spotted you! Guard alerted!", 1.9);
        } else {
          this.showToast("Camera spotted you! (Guards stunned)", 1.7);
        }
      }
    }
  }

  private triggerCaught(reason: string) {
    if (this.mode !== "playing") return;
    this.mode = "caught";
    this.pointerDown = false;
    this.player.path = [];
    this.clearPathArrow();
    this.caughtReason = reason;
    this.mascot.setMood("caught");
    this.sfx.caught();
    this.pushHud(true);
  }

  private triggerWin() {
    if (this.mode !== "playing") return;
    this.mode = "win";
    this.pointerDown = false;
    this.player.path = [];
    this.clearPathArrow();
    this.mascot.setMood("win");
    this.sfx.victory();
    const ep = this.gridToWorld(this.level.exit.x, this.level.exit.y);
    this.emitSparkles(ep.x, ep.y, 26);

    let stars = 1;
    if (this.elapsed <= 55 || this.gemsCollected >= 1) stars = 2;
    if (this.gemsCollected >= this.gems.length || (this.elapsed <= 45 && this.cleanedCount > this.level.quota)) {
      stars = 3;
    }
    this.stars = stars;

    const prev = this.save.levelStats[this.level.id];
    if (!prev || stars > prev.stars || this.elapsed < prev.bestTime) {
      this.save.levelStats[this.level.id] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        bestTime: prev ? Math.min(this.elapsed, prev.bestTime) : this.elapsed,
      };
    }
    this.save.unlockedLevel = Math.min(LEVELS.length, Math.max(this.save.unlockedLevel, this.level.id + 1));
    this.save.totalGems += this.gemsCollected;
    this.persistSave();
    this.pushHud(true);
  }

  private projectGuardBadges(): GuardBadge[] {
    if (this.mode !== "playing") return [];
    const w = this.container.clientWidth || 360;
    const h = this.container.clientHeight || 640;
    const badges: GuardBadge[] = [];
    for (const g of this.guards) {
      if (g.state === "patrol" && g.slowTimer <= 0) continue;
      const wp = this.gridToWorld(g.x, g.y);
      const v = new THREE.Vector3(wp.x, 1.45, wp.y).project(this.camera);
      badges.push({
        id: g.id,
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        state: g.state,
        label:
          g.state === "stunned"
            ? "✦"
            : g.slowTimer > 0
            ? "❄️"
            : g.state === "alert"
            ? "!"
            : "?",
      });
    }
    return badges;
  }

  private pushHud(force: boolean) {
    if (!force && this.time - this.lastHudPush < 0.05) return;
    this.lastHudPush = this.time;
    this.onHud({
      mode: this.mode,
      levelId: this.level.id,
      levelIdx: this.levelIdx,
      levelName: this.level.name,
      cleaned: this.cleanedCount,
      quota: this.level.quota,
      gemsCollected: this.gemsCollected,
      totalGemsInLevel: this.gems.length,
      elapsed: this.elapsed,
      exitUnlocked: this.exitUnlocked,
      soapAmmo: this.soapAmmo,
      sprayAmmo: this.sprayAmmo,
      anyAlert: this.guards.some((g) => g.state === "alert"),
      muted: this.sfx.muted,
      controlMode: this.save.controlMode,
      sensitivity: this.save.sensitivity,
      caughtReason: this.caughtReason,
      stars: this.stars,
      toast: this.toast,
      toastKey: this.toastKey,
      guardBadges: this.projectGuardBadges(),
      completedCount: Object.keys(this.save.levelStats).length,
      totalGemsSaved: this.save.totalGems,
      levelStats: { ...this.save.levelStats },
    });
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  };
}
