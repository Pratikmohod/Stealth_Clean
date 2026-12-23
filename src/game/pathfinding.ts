import type { Vec2 } from "./types";

export function isBlocked(grid: number[][], gx: number, gy: number): boolean {
  if (gy < 0 || gy >= grid.length) return true;
  if (gx < 0 || gx >= grid[0].length) return true;
  return grid[gy][gx] !== 0;
}

export function findNearestWalkable(grid: number[][], gx: number, gy: number): Vec2 | null {
  for (let r = 1; r <= 3; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (!isBlocked(grid, nx, ny)) {
          return { x: nx, y: ny };
        }
      }
    }
  }
  return null;
}

export function findPath(
  grid: number[][],
  startX: number,
  startY: number,
  goalX: number,
  goalY: number
): Vec2[] {
  const rows = grid.length;
  const cols = grid[0].length;
  const sx = Math.max(0, Math.min(cols - 1, Math.floor(startX)));
  const sy = Math.max(0, Math.min(rows - 1, Math.floor(startY)));
  let gx = Math.max(0, Math.min(cols - 1, Math.floor(goalX)));
  let gy = Math.max(0, Math.min(rows - 1, Math.floor(goalY)));

  if (isBlocked(grid, gx, gy)) {
    const fallback = findNearestWalkable(grid, gx, gy);
    if (!fallback) return [];
    gx = fallback.x;
    gy = fallback.y;
  }

  if (sx === gx && sy === gy) return [{ x: gx + 0.5, y: gy + 0.5 }];

  const size = rows * cols;
  const key = (x: number, y: number) => y * cols + x;
  const gScore = new Float32Array(size).fill(Infinity);
  const fScore = new Float32Array(size).fill(Infinity);
  const closed = new Uint8Array(size);
  const inOpen = new Uint8Array(size);
  const cameFrom = new Int32Array(size).fill(-1);

  const startKey = key(sx, sy);
  const goalKey = key(gx, gy);
  gScore[startKey] = 0;
  fScore[startKey] = Math.hypot(gx - sx, gy - sy);

  const open: number[] = [startKey];
  inOpen[startKey] = 1;

  const dirs: [number, number, number][] = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  let iterations = 0;
  const maxIterations = size * 4;

  while (open.length > 0 && iterations++ < maxIterations) {
    let bestIdx = 0;
    let current = open[0];
    let bestF = fScore[current];
    for (let i = 1; i < open.length; i++) {
      const k = open[i];
      if (fScore[k] < bestF) {
        bestF = fScore[k];
        current = k;
        bestIdx = i;
      }
    }

    if (current === goalKey) {
      const path: Vec2[] = [];
      let node = current;
      while (node !== -1 && node !== startKey) {
        const nx = node % cols;
        const ny = Math.floor(node / cols);
        path.push({ x: nx + 0.5, y: ny + 0.5 });
        node = cameFrom[node];
      }
      path.reverse();
      return path;
    }

    open.splice(bestIdx, 1);
    inOpen[current] = 0;
    closed[current] = 1;

    const cx = current % cols;
    const cy = Math.floor(current / cols);

    for (let d = 0; d < dirs.length; d++) {
      const [dx, dy, cost] = dirs[d];
      const nx = cx + dx;
      const ny = cy + dy;

      if (isBlocked(grid, nx, ny)) continue;
      if (dx !== 0 && dy !== 0) {
        if (isBlocked(grid, cx + dx, cy) || isBlocked(grid, cx, cy + dy)) continue;
      }

      const nKey = key(nx, ny);
      if (closed[nKey]) continue;

      const tentativeG = gScore[current] + cost;
      if (tentativeG < gScore[nKey]) {
        cameFrom[nKey] = current;
        gScore[nKey] = tentativeG;
        fScore[nKey] = tentativeG + Math.hypot(gx - nx, gy - ny);
        if (!inOpen[nKey]) {
          open.push(nKey);
          inOpen[nKey] = 1;
        }
      }
    }
  }

  return [];
}

export function castRay(
  grid: number[][],
  ox: number,
  oy: number,
  angle: number,
  maxDist: number
): { x: number; y: number; dist: number; hit: boolean } {
  const step = 0.08;
  const dx = Math.cos(angle) * step;
  const dy = Math.sin(angle) * step;
  let x = ox;
  let y = oy;
  let dist = 0;

  while (dist < maxDist) {
    x += dx;
    y += dy;
    dist += step;
    if (isBlocked(grid, Math.floor(x), Math.floor(y))) {
      return { x, y, dist, hit: true };
    }
  }
  return {
    x: ox + Math.cos(angle) * maxDist,
    y: oy + Math.sin(angle) * maxDist,
    dist: maxDist,
    hit: false,
  };
}

export function hasLineOfSight(
  grid: number[][],
  ax: number,
  ay: number,
  bx: number,
  by: number
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return true;
  const steps = Math.ceil(dist / 0.12);
  const sx = dx / steps;
  const sy = dy / steps;
  let x = ax;
  let y = ay;
  for (let i = 1; i < steps; i++) {
    x += sx;
    y += sy;
    if (isBlocked(grid, Math.floor(x), Math.floor(y))) return false;
  }
  return true;
}
