import type { Report } from "@codeheat/engine";

type Territories = Report["territories"];

export type Territory = Territories["nodes"][number];

export type TerritoryIndex = {
  readonly recommended: readonly Territory[];
  readonly byId: ReadonlyMap<string, Territory>;
  readonly visibleOf: (id: string) => Territory | undefined;
};

export const indexTerritories = ({
  recommended,
  details,
  nodes,
}: Territories): TerritoryIndex => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const ids = details.find(({ level }) => level === recommended)?.ids ?? [];
  const visible = new Map(
    ids.flatMap((id) => {
      const node = byId.get(id);
      return node === undefined ? [] : [[id, node] as const];
    }),
  );
  const visibleOf = (id: string): Territory | undefined => {
    let current = byId.get(id);
    while (current !== undefined && !visible.has(current.id)) {
      current = current.parent === null ? undefined : byId.get(current.parent);
    }
    return current;
  };
  return { recommended: [...visible.values()], byId, visibleOf };
};

export const isRealTerritory = ({ kind }: Territory): boolean =>
  kind === "package" || kind === "folder" || kind === "group";

export const NO_REAL_TERRITORY =
  "No real territory: only test code or leftover files changed.";

const bucketName = (description: string): string => {
  const cut = description.indexOf(";");
  return cut === -1 ? description : description.slice(0, cut);
};

export type NameParts = { readonly dir: string; readonly base: string };

const parentOf = (path: string): string =>
  path.slice(0, path.lastIndexOf("/") + 1);

const groupParts = (path: string): NameParts => {
  const paths = path.split(" + ");
  const [first] = paths;
  const dir = first === undefined ? "" : parentOf(first);
  if (dir === "" || !paths.every((member) => parentOf(member) === dir)) {
    return { dir: "", base: path };
  }
  return {
    dir,
    base: paths.map((member) => member.slice(dir.length)).join(" + "),
  };
};

const splitParts = (path: string): NameParts => {
  const dir = parentOf(path);
  return { dir, base: path.slice(dir.length) };
};

const PARTS: Record<Territory["kind"], (territory: Territory) => NameParts> = {
  package: ({ path }) => splitParts(path),
  folder: ({ path }) => splitParts(path),
  group: ({ path }) => groupParts(path),
  tests: ({ path }) => ({ dir: "", base: `tests in ${path}` }),
  other: ({ description }) => ({ dir: "", base: bucketName(description) }),
};

export const territoryNameParts = (territory: Territory): NameParts =>
  PARTS[territory.kind](territory);

export const territoryName = (territory: Territory): string => {
  const { dir, base } = territoryNameParts(territory);
  return `${dir}${base}`;
};
