import type { Vec2 } from "./math/vec2";
import { clone, vec2 } from "./math/vec2";
import { createInitialState, saveState, clampScale, createUserVector } from "./state";
import type { AppState } from "./state";
import { setupCanvas, resize, render } from "./canvas/scene";
import { createInputHandler } from "./input/drag";
import type { DragHandler } from "./input/drag";
import { createPanel, updatePanel, setupPanelEvents } from "./ui/panel";

export function init(): void {
  const canvas = document.createElement("canvas");
  canvas.id = "main-canvas";
  document.body.prepend(canvas);

  const ctx = setupCanvas(canvas);
  const state: AppState = createInitialState();
  const panel = createPanel();

  // Track cursor for hover effects
  let cursorPos: Vec2 | null = null;

  function renderCanvas(): void {
    render(ctx, state, cursorPos);
  }

  function fullRender(): void {
    renderCanvas();
    updatePanel(panel, state);
  }

  canvas.addEventListener("pointermove", (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    cursorPos = vec2(e.clientX - rect.left, e.clientY - rect.top);
    renderCanvas();
  });
  canvas.addEventListener("pointerleave", () => {
    cursorPos = null;
    renderCanvas();
  });

  function onSnapToggle(): void {
    state.snapEnabled = !state.snapEnabled;
    fullRender();
  }

  function onAddVector(): void {
    state.userVectors.push(createUserVector());
    fullRender();
  }

  function onReset(): void {
    state.basis1 = { x: 1, y: 0 };
    state.basis2 = { x: 0, y: 1 };
    state.userVectors = [];
    state.snapEnabled = true;
    fullRender();
  }

  function deleteUserVector(index: number): void {
    state.userVectors.splice(index, 1);
    fullRender();
  }

  // Set up panel events once — handlers close over mutable state
  setupPanelEvents(panel, {
    onSnapToggle,
    onAddVector,
    onReset,
    onDeleteVector: deleteUserVector,
  });

  const dragHandler: DragHandler = {
    getState: () => state,
    setBasis1(v: Vec2): void {
      state.basis1 = clone(v);
      fullRender();
    },
    setBasis2(v: Vec2): void {
      state.basis2 = clone(v);
      fullRender();
    },
    setUserVectorOrigin(index: number, origin: Vec2): void {
      if (index >= 0 && index < state.userVectors.length) {
        state.userVectors[index].origin = clone(origin);
        fullRender();
      }
    },
    onDragEnd(): void {
      saveState(state);
    },
  };

  function setScale(s: number): void {
    state.scale = clampScale(s);
    fullRender();
    saveState(state);
  }

  const _cleanupInput = createInputHandler(canvas, dragHandler, setScale);
  void _cleanupInput;

  window.addEventListener("resize", () => {
    resize(canvas, ctx);
    fullRender();
  });

  fullRender();
}
