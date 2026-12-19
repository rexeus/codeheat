import type { Territory } from "../report/territory.js";
import type { FlatNode } from "./flatten-tree.js";
import { MIN_VISIBLE_HEAT, directoriesOf, heatOf } from "./part.js";
import type { Evidence, Part } from "./part.js";

const RECOMMENDED_MAX_TERRITORIES = 25;

export type Shown = {
  readonly kind: Territory["kind"];
  readonly parent: string | null;
  readonly share: number;
  readonly hidden: number;
};

export const isTerritoryKind = (kind: Territory["kind"]): boolean =>
  kind === "package" || kind === "folder" || kind === "group";

const folderBelow = (base: string, file: string): string | undefined => {
  const relative = base === "" ? file : file.slice(base.length + 1);
  const slash = relative.indexOf("/");
  return slash < 0
    ? undefined
    : `${base === "" ? "" : `${base}/`}${relative.slice(0, slash)}`;
};

const hiddenShare = (part: Part, evidence: Evidence): number => {
  if (evidence.totalHeat === 0) {
    return 0;
  }
  const folders = new Map<string, Array<string>>();
  for (const file of part.files) {
    const folder = folderBelow(part.base, file);
    if (folder !== undefined) {
      const inside = folders.get(folder) ?? [];
      inside.push(file);
      folders.set(folder, inside);
    }
  }
  return (
    Math.max(
      0,
      ...[...folders].map(([folder, files]) =>
        heatOf(evidence, files, [folder]),
      ),
    ) / evidence.totalHeat
  );
};

export const shownOf = (
  flat: ReadonlyArray<FlatNode>,
  evidence: Evidence,
): ReadonlyMap<string, Shown> =>
  new Map(
    flat.map(({ id, kind, parent, node }) => [
      id,
      {
        kind,
        parent: parent === null ? null : (flat[parent]?.id ?? null),
        share:
          evidence.totalHeat === 0
            ? 0
            : heatOf(evidence, node.part.files, directoriesOf(node.part)) /
              evidence.totalHeat,
        hidden: kind === "other" ? hiddenShare(node.part, evidence) : 0,
      },
    ]),
  );

const hidesHotterFolder = (visible: ReadonlyArray<Shown>): boolean =>
  visible.some((bucket) => {
    const siblings = visible.filter(
      (node) => node.parent === bucket.parent && isTerritoryKind(node.kind),
    );
    return (
      siblings.length > 0 &&
      bucket.hidden >= MIN_VISIBLE_HEAT &&
      bucket.hidden > Math.min(...siblings.map(({ share }) => share))
    );
  });

export const recommendedOf = (
  details: ReadonlyArray<ReadonlyArray<Shown>>,
): number => {
  const fits = details.map(
    (visible) =>
      visible.filter(({ kind }) => isTerritoryKind(kind)).length <=
      RECOMMENDED_MAX_TERRITORIES,
  );
  const cleanFit = details.findLastIndex(
    (visible, at) => fits[at] === true && !hidesHotterFolder(visible),
  );
  return 1 + Math.max(0, cleanFit >= 0 ? cleanFit : fits.lastIndexOf(true));
};
