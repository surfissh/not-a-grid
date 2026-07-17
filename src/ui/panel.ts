import type { AppState, UserVector } from "../state";
import { getUserVectorColor } from "../state";
import { determinant } from "../math/vec2";

export function createPanel(): HTMLDivElement {
  const panel = document.createElement("div");
  panel.id = "panel";
  document.body.appendChild(panel);
  return panel;
}

export function updatePanel(panel: HTMLDivElement, state: AppState): void {
  const det = determinant(state.basis1, state.basis2);
  const detClass = Math.abs(det) < 1e-10 ? "det-singular" : "";
  const detStr = Math.abs(det) < 1e-10 ? "0 (singular)" : det.toFixed(3);

  panel.innerHTML = `
    <div class="panel-section matrix-display">
      <span class="label">Matrix</span>
      <div class="matrix">
        <div class="matrix-row">
          <span>${state.basis1.x.toFixed(2)}</span>
          <span>${state.basis2.x.toFixed(2)}</span>
        </div>
        <div class="matrix-row">
          <span>${state.basis1.y.toFixed(2)}</span>
          <span>${state.basis2.y.toFixed(2)}</span>
        </div>
      </div>
      <span class="label">det = <span class="${detClass}">${detStr}</span></span>
    </div>
    <div class="panel-section vectors-list">
      ${renderVectorList(state.userVectors)}
    </div>
    <div class="panel-section controls">
      <button id="btn-snap" class="ctrl-btn ${state.snapEnabled ? "active" : ""}">
        Snap: ${state.snapEnabled ? "ON" : "OFF"}
      </button>
      <button id="btn-add" class="ctrl-btn">+ Vector</button>
      <button id="btn-reset" class="ctrl-btn ctrl-btn-danger">Reset</button>
    </div>
  `;
}

function renderVectorList(vectors: UserVector[]): string {
  if (vectors.length === 0) return '<span class="label">No user vectors</span>';

  return vectors
    .map(
      (v, i) => `
    <div class="vector-item">
      <span class="vector-label" style="color:${getUserVectorColor(i)}">v${i + 1}</span>
      <span>(${v.origin.x.toFixed(2)}, ${v.origin.y.toFixed(2)})</span>
      <button class="btn-delete" data-index="${i}" title="Delete vector">\u00d7</button>
    </div>
  `,
    )
    .join("");
}

export function setupPanelEvents(
  panel: HTMLDivElement,
  handlers: {
    onSnapToggle: () => void;
    onAddVector: () => void;
    onReset: () => void;
    onDeleteVector: (index: number) => void;
  },
): () => void {
  function onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;

    if (target.id === "btn-snap") {
      handlers.onSnapToggle();
      return;
    }
    if (target.id === "btn-add") {
      handlers.onAddVector();
      return;
    }
    if (target.id === "btn-reset") {
      handlers.onReset();
      return;
    }
    if (target.classList.contains("btn-delete")) {
      const index = parseInt(target.dataset.index || "", 10);
      if (!isNaN(index)) {
        handlers.onDeleteVector(index);
      }
    }
  }

  panel.addEventListener("click", onClick);
  return () => panel.removeEventListener("click", onClick);
}
