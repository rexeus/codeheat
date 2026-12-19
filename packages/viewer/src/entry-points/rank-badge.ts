import { h } from "../render/dom.js";
import { TOP_ENTRY_POINTS } from "./entry-views.js";

export const rankBadge = (rank: number): HTMLElement => {
  const badge = h("span", "rank-badge", String(rank));
  badge.dataset["top"] = String(rank <= TOP_ENTRY_POINTS);
  return badge;
};
