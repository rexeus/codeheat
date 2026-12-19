import { roundReported } from "../report/precision.js";
import type { Territories, Territory } from "../report/territory.js";
import { attachTests } from "./attach-tests.js";
import { evidenceOf } from "./evidence.js";
import type { EvidenceInput } from "./evidence.js";
import { fileLeaves } from "./file-leaves.js";
import { flatten } from "./flatten-tree.js";
import type { FlatNode } from "./flatten-tree.js";
import { growTree } from "./grow-tree.js";
import { NO_MEASURE, measureNodes } from "./node-measures.js";
import type { NodeMeasure } from "./node-measures.js";
import type { TreeNode } from "./part.js";
import { isTerritoryKind, recommendedOf, shownOf } from "./recommend.js";

export type TerritoryInput = EvidenceInput & {
  readonly packages: ReadonlySet<string>;
};

export type TerritoryDraft = Omit<Territory, "description"> & {
  readonly members: ReadonlyArray<string>;
  readonly lead: string | undefined;
};

export type TerritoryTree = {
  readonly recommended: Territories["recommended"];
  readonly details: Territories["details"];
  readonly nodes: ReadonlyArray<TerritoryDraft>;
  readonly territoryOf: ReadonlyMap<string, string>;
};

const NOTHING: TerritoryTree = {
  recommended: 0,
  details: [],
  nodes: [],
  territoryOf: new Map(),
};

const roleOf = ({ kind }: Pick<Territory, "kind">): number => {
  if (isTerritoryKind(kind)) {
    return 0;
  }
  return kind === "tests" ? 1 : 2;
};

const leadOf = ({ node, kind }: FlatNode): string | undefined => {
  const where = node.part.path === "" ? "the repository root" : node.part.path;
  if (kind === "tests") {
    return "test code";
  }
  if (node.part.kind === "more") {
    return `${node.part.members.length} smaller folders in ${where}`;
  }
  return kind === "other" ? `other files in ${where}` : undefined;
};

const membersOf = (
  flat: ReadonlyArray<FlatNode>,
  leaves: ReadonlyMap<string, number>,
): ReadonlyArray<ReadonlyArray<string>> => {
  const members: Array<Array<string>> = flat.map(() => []);
  for (const [file, leaf] of leaves) {
    for (
      let at: number | null = leaf;
      at !== null;
      at = flat[at]?.parent ?? null
    ) {
      members[at]?.push(file);
    }
  }
  return members;
};

const draftsOf = (
  flat: ReadonlyArray<FlatNode>,
  measures: ReadonlyArray<NodeMeasure>,
  members: ReadonlyArray<ReadonlyArray<string>>,
): ReadonlyArray<TerritoryDraft> => {
  const idOf = new Map(flat.map(({ node, id }) => [node, id]));
  const totalHeat = measures[0]?.heat ?? 0;
  return flat.map((entry, index) => {
    const measure = measures[index] ?? NO_MEASURE;
    const { node } = entry;
    return {
      id: entry.id,
      path: node.part.path === "" ? "." : node.part.path,
      kind: entry.kind,
      parent: entry.parent === null ? null : (flat[entry.parent]?.id ?? null),
      children: node.children.flatMap((child) => idOf.get(child) ?? []),
      files: measure.files,
      testFiles: measure.testFiles,
      changes: measure.changes,
      heatShare: totalHeat === 0 ? 0 : roundReported(measure.heat / totalHeat),
      splitReason: node.reason ?? null,
      fit: null,
      members: members[index] ?? [],
      lead: leadOf(entry),
    };
  });
};

const idsAt = (visible: ReadonlyArray<TerritoryDraft>): ReadonlyArray<string> =>
  visible
    .toSorted(
      (a, b) =>
        roleOf(a) - roleOf(b) ||
        b.heatShare - a.heatShare ||
        b.files - a.files ||
        a.path.localeCompare(b.path),
    )
    .map(({ id }) => id);

export const buildTerritories = (input: TerritoryInput): TerritoryTree => {
  if (input.files.length === 0) {
    return NOTHING;
  }
  const attachment = attachTests(input.files.map(({ path }) => path));
  const evidence = evidenceOf(input, attachment);
  const grown = growTree(
    attachment.units,
    evidence,
    input.packages,
    attachment.placedIn,
  );
  const flat = flatten(grown.root, input.packages);
  const leaves = fileLeaves(flat, attachment);
  const nodes = draftsOf(
    flat,
    measureNodes(
      flat.map(({ parent }) => parent),
      leaves,
      input.files,
      input.changes,
    ),
    membersOf(flat, leaves),
  );
  const draftOf = new Map<TreeNode, TerritoryDraft>(
    flat.flatMap(({ node }, index): Array<[TreeNode, TerritoryDraft]> => {
      const draft = nodes[index];
      return draft === undefined ? [] : [[node, draft]];
    }),
  );
  const shown = shownOf(flat, evidence);
  const visible = grown.details.map((level) =>
    level.flatMap((node) => draftOf.get(node) ?? []),
  );
  return {
    recommended: recommendedOf(
      visible.map((drafts) => drafts.flatMap(({ id }) => shown.get(id) ?? [])),
    ),
    details: visible.map((drafts, at) => ({
      level: at + 1,
      ids: idsAt(drafts),
    })),
    nodes,
    territoryOf: new Map(
      [...leaves].map(([file, leaf]) => [file, flat[leaf]?.id ?? ""]),
    ),
  };
};
