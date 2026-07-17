import type { AppState } from "../state";
import type { Vec2 } from "../math/vec2";
import { vec2, inverse, matMul } from "../math/vec2";
import { screenToWorld, snapToGrid, findNearbyHandle } from "../canvas/scene";

export type DragTarget =
  | { type: "basis1" }
  | { type: "basis2" }
  | { type: "userVector"; index: number; isTransformed: boolean };

export interface DragHandler {
  getState: () => AppState;
  setBasis1: (v: Vec2) => void;
  setBasis2: (v: Vec2) => void;
  setUserVectorOrigin: (index: number, origin: Vec2) => void;
  onDragEnd: () => void;
}

export function createInputHandler(
  canvas: HTMLCanvasElement,
  handler: DragHandler,
  setScale: (s: number) => void,
): () => void {
  let dragTarget: DragTarget | null = null;
  // For transformed user-vector drags, we track the original origin
  // and delta-inverse to maintain the user's intent
  let dragOriginalOrigin: Vec2 | null = null;

  function getScreenPos(e: PointerEvent): Vec2 {
    const rect = canvas.getBoundingClientRect();
    return vec2(e.clientX - rect.left, e.clientY - rect.top);
  }

  function onPointerDown(e: PointerEvent): void {
    const pos = getScreenPos(e);
    const state = handler.getState();
    const target = findNearbyHandle(pos, state);
    if (!target) return;

    dragTarget = target;
    canvas.setPointerCapture(e.pointerId);

    if (target.type === "userVector" && target.isTransformed) {
      dragOriginalOrigin = handler.getState().userVectors[target.index].origin;
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (!dragTarget) return;

    const pos = getScreenPos(e);
    const state = handler.getState();
    let world = screenToWorld(pos, state);

    if (state.snapEnabled) {
      world = snapToGrid(world);
    }

    switch (dragTarget.type) {
      case "basis1": {
        // Prevent degenerate: if too close to origin, ignore
        if (world.x * world.x + world.y * world.y < 0.01) return;
        handler.setBasis1(world);
        break;
      }
      case "basis2": {
        if (world.x * world.x + world.y * world.y < 0.01) return;
        handler.setBasis2(world);
        break;
      }
      case "userVector": {
        if (dragTarget.isTransformed && dragOriginalOrigin) {
          // User is dragging the transformed endpoint.
          // We want to find the original vector v such that M*v = world.
          const inv = inverse(state.basis1, state.basis2);
          if (inv) {
            const newOrigin = matMul(inv[0], inv[1], world);
            handler.setUserVectorOrigin(dragTarget.index, newOrigin);
          }
        } else {
          // Dragging the original endpoint directly
          handler.setUserVectorOrigin(dragTarget.index, world);
        }
        break;
      }
    }
  }

  function onPointerUp(_e: PointerEvent): void {
    dragTarget = null;
    dragOriginalOrigin = null;
    handler.onDragEnd();
  }

  function onWheel(e: WheelEvent): void {
    e.preventDefault();
    const state = handler.getState();
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    setScale(state.scale * factor);
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  return () => {
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
    canvas.removeEventListener("wheel", onWheel);
  };
}
