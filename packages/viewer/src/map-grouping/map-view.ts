import type { FileStats, Report } from "@codeheat/engine";

import { buildTree } from "../layout/hierarchy.js";
import type { DirectoryNode } from "../layout/hierarchy.js";
import { buildGroupedTree, buildZoomTree } from "./grouped-tree.js";
import { groupFilesAt, visibleAt } from "./territory-groups.js";
import type { Group } from "./territory-groups.js";

type Territories = Report["territories"];

export type Grouping = "territories" | "folders";

export type MapView = {
  readonly grouping: Grouping;
  readonly detail: number;
  readonly zoom: string | null;
};

export const initialView = (territories: Territories): MapView => ({
  grouping: territories.details.length === 0 ? "folders" : "territories",
  detail: territories.recommended,
  zoom: null,
});

export const withGrouping = (view: MapView, grouping: Grouping): MapView => ({
  ...view,
  grouping,
  zoom: grouping === "folders" ? null : view.zoom,
});

export const withDetail = (
  view: MapView,
  detail: number,
  territories: Territories,
): MapView => ({
  ...view,
  detail,
  zoom:
    view.zoom !== null && visibleAt(territories, detail).has(view.zoom)
      ? view.zoom
      : null,
});

export const zoomedTo = (
  view: MapView,
  id: string,
  territories: Territories,
): MapView => {
  const levels = [
    view.detail,
    territories.recommended,
    ...territories.details.map(({ level }) => level),
  ];
  const detail = levels.find((level) => visibleAt(territories, level).has(id));
  return detail === undefined
    ? view
    : { grouping: "territories", detail, zoom: id };
};

export const zoomedOut = (view: MapView): MapView => ({ ...view, zoom: null });

export type MapTree = {
  readonly root: DirectoryNode;
  readonly zoomed: Group | null;
  readonly contains: (path: string) => boolean;
};

export const treeOf = (
  view: MapView,
  territories: Territories,
  files: readonly FileStats[],
  keep: ReadonlySet<string>,
): MapTree => {
  if (view.grouping === "folders") {
    const all = new Set(files.map(({ path }) => path));
    return {
      root: buildTree(files, keep),
      zoomed: null,
      contains: (path) => all.has(path),
    };
  }
  const groups = groupFilesAt(territories, files, view.detail);
  const zoomed = groups.find(({ territory }) => territory.id === view.zoom);
  if (zoomed === undefined) {
    const grouped = new Set(
      groups.flatMap((group) => group.files.map(({ path }) => path)),
    );
    return {
      root: buildGroupedTree(groups, keep),
      zoomed: null,
      contains: (path) => grouped.has(path),
    };
  }
  const inside = new Set(zoomed.files.map(({ path }) => path));
  return {
    root: buildZoomTree(zoomed, keep),
    zoomed,
    contains: (path) => inside.has(path),
  };
};
