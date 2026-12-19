import type { FileStats } from "@codeheat/engine";

import { buildTree } from "../layout/hierarchy.js";
import type { DirectoryNode, TreeNode } from "../layout/hierarchy.js";
import { groupName } from "./territory-groups.js";
import type { Group } from "./territory-groups.js";

const interiorOf = (tree: DirectoryNode): readonly TreeNode[] => {
  let node = tree;
  for (;;) {
    const [only] = node.children;
    if (node.children.length !== 1 || only?.kind !== "directory") {
      return node.children;
    }
    node = only;
  }
};

const groupNode = (
  group: Group,
  keep: ReadonlySet<string>,
  population: readonly FileStats[],
): DirectoryNode => ({
  kind: "directory",
  name: groupName(group),
  path: `territory:${group.territory.id}`,
  children: interiorOf(buildTree(group.files, keep, population)),
});

export const buildGroupedTree = (
  groups: readonly Group[],
  keep: ReadonlySet<string>,
): DirectoryNode => {
  const population = groups.flatMap(({ files }) => files);
  return {
    kind: "directory",
    name: "",
    path: "",
    children: groups.map((group) => groupNode(group, keep, population)),
  };
};

export const buildZoomTree = (
  group: Group,
  keep: ReadonlySet<string>,
): DirectoryNode => ({
  kind: "directory",
  name: groupName(group),
  path: `territory:${group.territory.id}`,
  children: interiorOf(buildTree(group.files, keep)),
});
