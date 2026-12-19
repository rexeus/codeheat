import {
  hashOfMode,
  modeFromHash,
  parseColorMode,
} from "../color/color-mode.js";
import type { ColorMode } from "../color/color-mode.js";

const NO_COMPARISON_HINT =
  "Needs a report made with: codeheat analyze --compare <duration>";

export const mountModeSwitch = (
  app: HTMLElement,
  group: HTMLFieldSetElement,
  hasComparison: boolean,
): void => {
  const show = (mode: ColorMode): void => {
    app.dataset["mode"] = mode;
    for (const input of group.querySelectorAll("input")) {
      input.checked = input.value === mode;
    }
  };
  for (const input of group.querySelectorAll("input")) {
    if (input.value === "change" && !hasComparison) {
      input.disabled = true;
      input.parentElement?.setAttribute("title", NO_COMPARISON_HINT);
    }
  }
  show(modeFromHash(window.location.hash, hasComparison));
  window.addEventListener("hashchange", () => {
    show(modeFromHash(window.location.hash, hasComparison));
  });
  group.addEventListener("change", ({ target }) => {
    const mode =
      target instanceof HTMLInputElement ? parseColorMode(target.value) : null;
    if (mode === null) {
      return;
    }
    show(mode);
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", pathname + search + hashOfMode(mode));
  });
};
