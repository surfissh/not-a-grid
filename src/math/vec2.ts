export interface Vec2 {
  x: number;
  y: number;
}

export function vec2(x: number, y: number): Vec2 {
  return { x, y };
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function length(v: Vec2): number {
  return Math.sqrt(v.x * v.x + v.y * v.y);
}

export function normalize(v: Vec2): Vec2 {
  const len = length(v);
  if (len < 1e-10) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

export function dist(a: Vec2, b: Vec2): number {
  return length(sub(a, b));
}

/** Transform v by 2×2 matrix [col1 | col2]: result = col1*v.x + col2*v.y */
export function matMul(col1: Vec2, col2: Vec2, v: Vec2): Vec2 {
  return {
    x: col1.x * v.x + col2.x * v.y,
    y: col1.y * v.x + col2.y * v.y,
  };
}

/** Determinant of 2×2 matrix [col1 | col2] */
export function determinant(col1: Vec2, col2: Vec2): number {
  return col1.x * col2.y - col1.y * col2.x;
}

/** Inverse of 2×2 matrix [col1 | col2]. Returns null if singular. */
export function inverse(col1: Vec2, col2: Vec2): [Vec2, Vec2] | null {
  const det = determinant(col1, col2);
  if (Math.abs(det) < 1e-10) return null;
  const invDet = 1 / det;
  return [
    { x: col2.y * invDet, y: -col1.y * invDet },
    { x: -col2.x * invDet, y: col1.x * invDet },
  ];
}

export function clone(v: Vec2): Vec2 {
  return { x: v.x, y: v.y };
}
