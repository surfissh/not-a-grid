import type { Vec2 } from "./math/vec2";
import { vec2 } from "./math/vec2";

export interface UserVector {
  id: number;
  origin: Vec2; // position in original (identity) space
}

export interface AppState {
  basis1: Vec2;
  basis2: Vec2;
  userVectors: UserVector[];
  snapEnabled: boolean;
  scale: number; // pixels per world unit
}

/** Distinct colors assigned to user vectors by insertion order. */
const USER_VECTOR_COLORS = [
  "#22c55e", // green
  "#eab308", // yellow
  "#a855f7", // purple
  "#06b6d4", // cyan
  "#f97316", // orange
  "#ec4899", // pink
  "#84cc16", // lime
  "#14b8a6", // teal
  "#d946ef", // fuchsia
  "#94a3b8", // slate
];

/** Return the color for the user vector at the given insertion index (0-based). */
export function getUserVectorColor(index: number): string {
  return USER_VECTOR_COLORS[index % USER_VECTOR_COLORS.length];
}

const STORAGE_KEY = "matrix-demo-state";
const MIN_SCALE = 10;
const MAX_SCALE = 200;
const DEFAULT_SCALE = 60;

export function createInitialState(): AppState {
  const saved = tryLoadState();
  if (saved) return saved;
  return {
    basis1: vec2(1, 0),
    basis2: vec2(0, 1),
    userVectors: [],
    snapEnabled: true,
    scale: DEFAULT_SCALE,
  };
}

function tryLoadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AppState;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full or unavailable — silently ignore
  }
}

export function clampScale(scale: number): number {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
}

let nextId = 1;

export function createUserVector(): UserVector {
  return { id: nextId++, origin: vec2(1, 1) };
}
