import type { Vec2 } from "../math/vec2";
import { matMul, inverse, determinant } from "../math/vec2";

export interface GridRange {
  iMin: number;
  iMax: number;
  jMin: number;
  jMax: number;
}

/** Never render more than this many lines per direction, even for near-singular matrices. */
const MAX_EXTENT = 80;

/**
 * Determine which grid indices (i, j) are visible.
 * For the identity grid this is straightforward.
 * For the transformed grid we invert the matrix to find
 * which (i, j) map into the visible world-space rectangle.
 *
 * When the matrix is near-singular (small determinant), the inverse
 * produces very large i/j ranges.  We cap those to MAX_EXTENT so we
 * never try to draw tens of thousands of grid lines.
 */
export function visibleRange(col1: Vec2, col2: Vec2, worldMin: Vec2, worldMax: Vec2): GridRange {
  const det = determinant(col1, col2);

  // Fully singular — can't invert at all
  if (Math.abs(det) < 1e-10) {
    return { iMin: -5, iMax: 5, jMin: -5, jMax: 5 };
  }

  const inv = inverse(col1, col2)!;
  const [inv1, inv2] = inv;

  // Map the 4 corners of the world rect back to (i,j) space
  const corners: Vec2[] = [
    { x: worldMin.x, y: worldMin.y },
    { x: worldMax.x, y: worldMin.y },
    { x: worldMin.x, y: worldMax.y },
    { x: worldMax.x, y: worldMax.y },
  ];

  let iMin = Infinity,
    iMax = -Infinity;
  let jMin = Infinity,
    jMax = -Infinity;

  for (const c of corners) {
    const ij = matMul(inv1, inv2, c);
    iMin = Math.min(iMin, ij.x);
    iMax = Math.max(iMax, ij.x);
    jMin = Math.min(jMin, ij.y);
    jMax = Math.max(jMax, ij.y);
  }

  // Near-singular: the inverse blows up the range.  Cap it.
  // We use a tighter cap when det is small, because the matrix
  // "squeezes" space and individual grid lines become so close
  // together that drawing hundreds of them is pointless — they
  // would all overlap on the same few pixels.
  const tightCap = det * det < 0.01 ? 40 : MAX_EXTENT;

  const pad = 1;
  return {
    iMin: clamp(Math.floor(iMin) - pad, -tightCap, tightCap),
    iMax: clamp(Math.ceil(iMax) + pad, -tightCap, tightCap),
    jMin: clamp(Math.floor(jMin) - pad, -tightCap, tightCap),
    jMax: clamp(Math.ceil(jMax) + pad, -tightCap, tightCap),
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
