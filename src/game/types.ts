export type LevelTheme = "office" | "warehouse" | "server" | "museum" | "penthouse";

export type MessType = "spill" | "trash" | "graffiti" | "footprint";

export type GuardState = "patrol" | "suspicious" | "alert" | "stunned";

export type GameMode = "title" | "levels" | "playing" | "paused" | "caught" | "win";

export interface Vec2 {
  x: number;
  y: number;
}

export interface GuardDef {
  speed: number;
  visionDist: number;
  fovDeg: number;
  leavesFootprints?: boolean;
  waypoints: Vec2[];
}

export interface CameraDef {
  x: number;
  y: number;
  baseAngle: number;
  sweepDeg: number;
  speed: number;
  range: number;
  fovDeg: number;
}

export interface LaserDef {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  switchPos: Vec2;
  active?: boolean;
}

export interface MessDef {
  x: number;
  y: number;
  type: MessType;
}

export interface LevelDef {
  id: number;
  name: string;
  theme: LevelTheme;
  quota: number;
  soapStart: number;
  sprayStart: number;
  map: string[];
  spawn: Vec2;
  exit: Vec2;
  guards: GuardDef[];
  cameras: CameraDef[];
  lasers: LaserDef[];
  messes: MessDef[];
  gems: Vec2[];
}

export type ControlMode = "tap" | "joystick";

export interface SaveData {
  unlockedLevel: number;
  totalGems: number;
  muted: boolean;
  controlMode: ControlMode;
  sensitivity: number;
  levelStats: Record<number, { stars: number; bestTime: number }>;
}

export interface GuardBadge {
  id: number;
  x: number;
  y: number;
  state: GuardState;
  label: string;
}

export interface HudSnapshot {
  mode: GameMode;
  levelId: number;
  levelIdx: number;
  levelName: string;
  cleaned: number;
  quota: number;
  gemsCollected: number;
  totalGemsInLevel: number;
  elapsed: number;
  exitUnlocked: boolean;
  soapAmmo: number;
  sprayAmmo: number;
  anyAlert: boolean;
  muted: boolean;
  controlMode: ControlMode;
  sensitivity: number;
  caughtReason: string;
  stars: number;
  toast: string | null;
  toastKey: number;
  guardBadges: GuardBadge[];
  completedCount: number;
  totalGemsSaved: number;
  levelStats: Record<number, { stars: number; bestTime: number }>;
}
