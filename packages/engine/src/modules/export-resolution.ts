import type { SourceExports } from "../code/language-adapter.js";

type Binding = SourceExports["names"][number]["binding"];

export type Resolution =
  | {
      readonly kind: "binding";
      readonly id: string;
      readonly exact: boolean;
    }
  | { readonly kind: "ambiguous" }
  | { readonly kind: "missing" }
  | { readonly kind: "unknown" };

export type ExportWorld = {
  readonly loaded: ReadonlyMap<string, SourceExports>;
  readonly fileOf: (from: string, specifier: string) => string | undefined;
};

const MISSING: Resolution = { kind: "missing" };
const AMBIGUOUS: Resolution = { kind: "ambiguous" };
const UNKNOWN: Resolution = { kind: "unknown" };

const binding = (id: string, exact: boolean): Resolution => ({
  kind: "binding",
  id,
  exact,
});

const combine = (results: ReadonlyArray<Resolution>): Resolution => {
  const found = results.filter(({ kind }) => kind !== "missing");
  const bindings = found.filter((result) => result.kind === "binding");
  const exactIds = new Set(
    bindings.filter(({ exact }) => exact).map(({ id }) => id),
  );
  if (found.some(({ kind }) => kind === "ambiguous") || exactIds.size > 1) {
    return AMBIGUOUS;
  }
  if (found.some(({ kind }) => kind === "unknown")) {
    return UNKNOWN;
  }
  const [first] = bindings;
  if (first === undefined) {
    return MISSING;
  }
  if (bindings.every(({ id }) => id === first.id)) {
    return binding(
      first.id,
      bindings.every(({ exact }) => exact),
    );
  }
  return bindings.every(({ exact }) => exact) ? AMBIGUOUS : UNKNOWN;
};

const resolveBinding = (
  world: ExportWorld,
  file: string,
  { binding: origin }: { readonly binding: Binding },
  seen: Set<string>,
): Resolution => {
  if ("local" in origin) {
    return binding(`${file}#${origin.local}`, true);
  }
  if (!origin.specifier.startsWith(".")) {
    return binding(`ext:${origin.specifier}#${origin.name}`, true);
  }
  const target = world.fileOf(file, origin.specifier);
  if (target === undefined) {
    return binding(`${file}\0${origin.specifier}#${origin.name}`, false);
  }
  return origin.name === "*"
    ? binding(`${target}#*`, true)
    : resolveExport(world, target, origin.name, seen);
};

export const resolveExport = (
  world: ExportWorld,
  file: string,
  name: string,
  seen: Set<string> = new Set(),
): Resolution => {
  const key = `${file}\0${name}`;
  if (seen.has(key)) {
    return MISSING;
  }
  const listed = world.loaded.get(file);
  if (listed === undefined) {
    return binding(`${file}#${name}`, false);
  }
  seen.add(key);
  const own = listed.names.find((exported) => exported.name === name);
  if (own !== undefined) {
    return resolveBinding(world, file, own, seen);
  }
  if (name === "default") {
    return MISSING;
  }
  return combine(
    listed.forwarded.map((specifier) => {
      const target = world.fileOf(file, specifier);
      return target === undefined
        ? UNKNOWN
        : resolveExport(world, target, name, seen);
    }),
  );
};
