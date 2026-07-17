import type { AppState } from "../state";
import { getUserVectorColor } from "../state";
import type { Vec2 } from "../math/vec2";
import { vec2, matMul, length, normalize, scale, add } from "../math/vec2";
import { visibleRange } from "./grid";

const COLORS = {
  bg: "#16171d",
  gridOriginal: "rgba(255,255,255,0.08)",
  gridTransformed: "rgba(192,132,252,0.25)",
  axisTransformed: "rgba(255,255,255,0.18)",
  basis1: "#f43f5e", // rose/red
  basis2: "#3b82f6", // blue
  basisOriginal: "rgba(255,255,255,0.15)",
  handleOutline: "#fff",
};

const LABEL_FONT = '12px system-ui, "Segoe UI", Roboto, sans-serif';
const LABEL_OFFSET = 14; // px offset from tip along perpendicular

const HANDLE_RADIUS = 7;
const SNAP_THRESHOLD = 0.2;

export function setupCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d")!;
  resize(canvas, ctx);
  return ctx;
}

export function resize(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function center(): Vec2 {
  return vec2(window.innerWidth / 2, window.innerHeight / 2);
}

export function worldToScreen(world: Vec2, state: AppState): Vec2 {
  const c = center();
  return vec2(c.x + world.x * state.scale, c.y - world.y * state.scale);
}

export function screenToWorld(screen: Vec2, state: AppState): Vec2 {
  const c = center();
  return vec2((screen.x - c.x) / state.scale, -(screen.y - c.y) / state.scale);
}

export function snapToGrid(world: Vec2): Vec2 {
  const rx = Math.round(world.x);
  const ry = Math.round(world.y);
  if (Math.abs(world.x - rx) < SNAP_THRESHOLD && Math.abs(world.y - ry) < SNAP_THRESHOLD) {
    return vec2(rx, ry);
  }
  return world;
}

export function render(ctx: CanvasRenderingContext2D, state: AppState, cursor: Vec2 | null): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const c = center();

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, w, h);

  // --- World-space visible rect ---
  const worldMin = screenToWorld(vec2(0, h), state);
  const worldMax = screenToWorld(vec2(w, 0), state);

  // Expand bounds by 50% so grid covers overscroll
  const expand = 0.5;
  const dx = (worldMax.x - worldMin.x) * expand;
  const dy = (worldMax.y - worldMin.y) * expand;
  const bigMin = vec2(worldMin.x - dx, worldMin.y - dy);
  const bigMax = vec2(worldMax.x + dx, worldMax.y + dy);

  // --- Draw transformed grid (solid) ---
  const rangeT = visibleRange(state.basis1, state.basis2, bigMin, bigMax);
  drawGrid(
    ctx,
    c,
    state.scale,
    rangeT,
    state.basis1,
    state.basis2,
    bigMin,
    bigMax,
    COLORS.gridTransformed,
    false,
  );

  // --- Draw original grid (dashed) ---
  const id1 = vec2(1, 0);
  const id2 = vec2(0, 1);
  const rangeO = visibleRange(id1, id2, bigMin, bigMax);
  drawGrid(ctx, c, state.scale, rangeO, id1, id2, bigMin, bigMax, COLORS.gridOriginal, true);

  // --- Axes for transformed grid ---
  drawAxes(ctx, state, bigMin, bigMax);

  // --- Draw original basis vectors (dashed) ---
  drawVector(ctx, state, id1, COLORS.basisOriginal, true);
  drawVector(ctx, state, id2, COLORS.basisOriginal, true);

  // --- Draw current basis vectors ---
  drawVectorAt(ctx, state, state.basis1, COLORS.basis1, false, "e\u2081");
  drawVectorAt(ctx, state, state.basis2, COLORS.basis2, false, "e\u2082");

  // --- Draw user vectors ---
  state.userVectors.forEach((uv, i) => {
    const color = getUserVectorColor(i);
    const label = `v${i + 1}`;
    // Original position (dashed, same color)
    drawVectorAt(ctx, state, uv.origin, color, true, label);
    // Transformed position (solid, same color)
    const transformed = matMul(state.basis1, state.basis2, uv.origin);
    drawVectorAt(ctx, state, transformed, color, false, label);
  });

  // --- Draw handles (only when cursor is nearby) ---
  drawHandleIfNear(ctx, state, state.basis1, COLORS.basis1, cursor);
  drawHandleIfNear(ctx, state, state.basis2, COLORS.basis2, cursor);
  state.userVectors.forEach((uv, i) => {
    const color = getUserVectorColor(i);
    drawHandleIfNear(ctx, state, uv.origin, color, cursor);
    const transformed = matMul(state.basis1, state.basis2, uv.origin);
    drawHandleIfNear(ctx, state, transformed, color, cursor);
  });
}

/** Draw grid lines parallel to col1 and col2 */
function drawGrid(
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  scale: number,
  range: { iMin: number; iMax: number; jMin: number; jMax: number },
  col1: Vec2,
  col2: Vec2,
  clipMin: Vec2,
  clipMax: Vec2,
  color: string,
  dashed: boolean,
): void {
  const iCount = range.iMax - range.iMin + 1;
  const jCount = range.jMax - range.jMin + 1;
  // Safety cap: skip drawing if there would be >500 total lines
  if (iCount + jCount > 500) return;

  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  if (dashed) ctx.setLineDash([4, 4]);
  else ctx.setLineDash([]);

  const ext = 500; // large enough to span the visible world

  // Lines in the col2 direction at fixed i
  for (let i = range.iMin; i <= range.iMax; i++) {
    const base = scaleCol(col1, i);
    const dir = col2;
    drawInfiniteLine(ctx, center, scale, base, dir, ext, clipMin, clipMax);
  }

  // Lines in the col1 direction at fixed j
  for (let j = range.jMin; j <= range.jMax; j++) {
    const base = scaleCol(col2, j);
    const dir = col1;
    drawInfiniteLine(ctx, center, scale, base, dir, ext, clipMin, clipMax);
  }

  ctx.setLineDash([]);
}

function scaleCol(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

function drawInfiniteLine(
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  scale: number,
  base: Vec2,
  dir: Vec2,
  halfExtent: number,
  clipMin: Vec2,
  clipMax: Vec2,
): void {
  // Parametric line: base + dir*t
  // Clamp t so the line segment stays within (clipMin, clipMax)
  const tRange = computeTRange(base, dir, halfExtent, clipMin, clipMax);
  if (!tRange) return;

  const [t0, t1] = tRange;
  const sx0 = center.x + (base.x + dir.x * t0) * scale;
  const sy0 = center.y - (base.y + dir.y * t0) * scale;
  const sx1 = center.x + (base.x + dir.x * t1) * scale;
  const sy1 = center.y - (base.y + dir.y * t1) * scale;

  ctx.beginPath();
  ctx.moveTo(sx0, sy0);
  ctx.lineTo(sx1, sy1);
  ctx.stroke();
}

/** Find the t-interval where base+dir*t stays inside [clipMin, clipMax], clamped to [-ext, ext] */
function computeTRange(
  base: Vec2,
  dir: Vec2,
  ext: number,
  clipMin: Vec2,
  clipMax: Vec2,
): [number, number] | null {
  let tMin = -ext;
  let tMax = ext;

  if (Math.abs(dir.x) > 1e-12) {
    const t1 = (clipMin.x - base.x) / dir.x;
    const t2 = (clipMax.x - base.x) / dir.x;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
  } else {
    // If dir.x ≈ 0, line is vertical — check if base.x is within clip range
    if (base.x < clipMin.x || base.x > clipMax.x) return null;
  }

  if (Math.abs(dir.y) > 1e-12) {
    const t1 = (clipMin.y - base.y) / dir.y;
    const t2 = (clipMax.y - base.y) / dir.y;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
  } else {
    if (base.y < clipMin.y || base.y > clipMax.y) return null;
  }

  if (tMin > tMax) return null;
  return [tMin, tMax];
}

/** Draw axis lines through origin along basis1 and basis2 directions */
function drawAxes(
  ctx: CanvasRenderingContext2D,
  state: AppState,
  clipMin: Vec2,
  clipMax: Vec2,
): void {
  const c = center();
  const ext = 500;

  ctx.strokeStyle = COLORS.axisTransformed;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);

  // Axis along basis1 (j=0 line)
  drawInfiniteLine(ctx, c, state.scale, { x: 0, y: 0 }, state.basis1, ext, clipMin, clipMax);

  // Axis along basis2 (i=0 line)
  drawInfiniteLine(ctx, c, state.scale, { x: 0, y: 0 }, state.basis2, ext, clipMin, clipMax);
}

function drawVector(
  ctx: CanvasRenderingContext2D,
  state: AppState,
  world: Vec2,
  color: string,
  dashed: boolean,
): void {
  drawVectorAt(ctx, state, world, color, dashed);
}

function drawVectorAt(
  ctx: CanvasRenderingContext2D,
  state: AppState,
  world: Vec2,
  color: string,
  dashed: boolean,
  label?: string,
): void {
  const c = center();
  const tip = worldToScreen(world, state);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (dashed) ctx.setLineDash([6, 4]);
  else ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();

  // Arrowhead — compute in world space, then convert to screen
  const pixLen = length(world) * state.scale;
  if (pixLen < 6) {
    ctx.setLineDash([]);
    return;
  }
  const arrowSizePx = Math.min(12, pixLen * 0.3);
  const arrowSizeWorld = arrowSizePx / state.scale;
  const dir = normalize(world);
  const perp: Vec2 = { x: -dir.y, y: dir.x };

  // Base center of the arrowhead (pushed back along the vector)
  const back = scale(dir, -0.2);
  const baseCenter = add(world, back);
  // Two base corners in world space
  const base1 = add(baseCenter, scale(perp, arrowSizeWorld));
  const base2 = add(baseCenter, scale(perp, -arrowSizeWorld));

  // Convert all three corners to screen space
  const sBase1 = worldToScreen(base1, state);
  const sBase2 = worldToScreen(base2, state);

  ctx.setLineDash([]);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(sBase1.x, sBase1.y);
  ctx.lineTo(sBase2.x, sBase2.y);
  ctx.closePath();
  ctx.fill();

  // Text label at the tip
  if (label) {
    drawLabel(ctx, state, world, dir, perp, color, label);
  }
}

/** Draw a text label near the vector tip, offset along dir + perpendicular. */
function drawLabel(
  ctx: CanvasRenderingContext2D,
  state: AppState,
  world: Vec2,
  dir: Vec2,
  perp: Vec2,
  color: string,
  text: string,
): void {
  // Compute label anchor in world space: tip + small forward + perpendicular offset
  const labelWorld = add(world, add(scale(dir, 0.15), scale(perp, -(LABEL_OFFSET / state.scale))));
  const pos = worldToScreen(labelWorld, state);

  ctx.font = LABEL_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";

  // Background pill for readability
  const metrics = ctx.measureText(text);
  const tw = metrics.width;
  const th = 12;
  const px = pos.x - tw / 2 - 4;
  const py = pos.y - th - 2;
  ctx.fillStyle = "rgba(22,23,29,0.85)";
  ctx.beginPath();
  roundRect(ctx, px, py, tw + 8, th + 6, 4);
  ctx.fill();

  // Text
  ctx.fillStyle = color;
  ctx.fillText(text, pos.x, pos.y);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function drawHandleIfNear(
  ctx: CanvasRenderingContext2D,
  state: AppState,
  world: Vec2,
  color: string,
  cursor: Vec2 | null,
): void {
  if (!cursor) return;
  const pos = worldToScreen(world, state);
  const dist = Math.hypot(cursor.x - pos.x, cursor.y - pos.y);
  if (dist > HANDLE_RADIUS * 3) return;

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, HANDLE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = COLORS.handleOutline;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function findNearbyHandle(
  screen: Vec2,
  state: AppState,
):
  | { type: "basis1" }
  | { type: "basis2" }
  | { type: "userVector"; index: number; isTransformed: boolean }
  | null {
  const threshold = HANDLE_RADIUS + 4;

  // Check basis vectors
  const b1s = worldToScreen(state.basis1, state);
  if (Math.hypot(screen.x - b1s.x, screen.y - b1s.y) < threshold) {
    return { type: "basis1" };
  }
  const b2s = worldToScreen(state.basis2, state);
  if (Math.hypot(screen.x - b2s.x, screen.y - b2s.y) < threshold) {
    return { type: "basis2" };
  }

  // Check user vector transformed handles
  for (let i = 0; i < state.userVectors.length; i++) {
    const uv = state.userVectors[i];
    const t = matMul(state.basis1, state.basis2, uv.origin);
    const ts = worldToScreen(t, state);
    if (Math.hypot(screen.x - ts.x, screen.y - ts.y) < threshold) {
      return { type: "userVector", index: i, isTransformed: true };
    }
  }

  // Check user vector original handles
  for (let i = 0; i < state.userVectors.length; i++) {
    const uv = state.userVectors[i];
    const os = worldToScreen(uv.origin, state);
    if (Math.hypot(screen.x - os.x, screen.y - os.y) < threshold) {
      return { type: "userVector", index: i, isTransformed: false };
    }
  }

  return null;
}
