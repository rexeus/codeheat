import type { ExportedName, SourceExports } from "./language-adapter.js";
import { exportsOutsideRecord } from "./typescript-ast.js";

type Position = number | null;

export type StaticExports = ReadonlyArray<{
  readonly entries: ReadonlyArray<{
    readonly start: number;
    readonly moduleRequest: {
      readonly value: string;
      readonly start: number;
    } | null;
    readonly importName: {
      readonly kind: string;
      readonly name: string | null;
      readonly start: Position;
    };
    readonly exportName: {
      readonly kind: string;
      readonly name: string | null;
    };
    readonly localName: { readonly name: string | null };
  }>;
}>;

export type StaticImports = ReadonlyArray<{
  readonly moduleRequest: { readonly value: string };
  readonly entries: ReadonlyArray<{
    readonly importName: {
      readonly kind: string;
      readonly name: string | null;
      readonly start: Position;
    };
    readonly localName: { readonly value: string };
  }>;
}>;

type Entry = StaticExports[number]["entries"][number];
type Binding = ExportedName["binding"];
type ImportedBinding = Extract<Binding, { specifier: string }>;

const MENTIONS_UNLISTED_EXPORT = /\bexports\b|\bexport\s*=|__export/u;

const DEFAULT_BINDING = "*default*";

const importedName = ({
  kind,
  name,
}: Entry["importName"]): string | undefined => {
  if (kind === "Default") {
    return "default";
  }
  if (kind === "NamespaceObject") {
    return "*";
  }
  return kind === "Name" && name !== null ? name : undefined;
};

type Imports = {
  readonly byLocal: ReadonlyMap<string, ImportedBinding>;
  readonly byPosition: ReadonlyMap<number, ImportedBinding>;
};

const readImports = (imports: StaticImports): Imports => {
  const bound = imports.flatMap(({ moduleRequest, entries }) =>
    entries.flatMap(({ importName, localName }) => {
      const name = importedName(importName);
      return name === undefined
        ? []
        : [
            {
              local: localName.value,
              position: importName.start,
              binding: { specifier: moduleRequest.value, name },
            },
          ];
    }),
  );
  return {
    byLocal: new Map(bound.map(({ local, binding }) => [local, binding])),
    byPosition: new Map(
      bound.flatMap(({ position, binding }) =>
        position === null ? [] : [[position, binding] as const],
      ),
    ),
  };
};

const bindingOf = (
  { moduleRequest, importName, exportName, localName }: Entry,
  imports: Imports,
): Binding | undefined => {
  const folded =
    importName.start === null
      ? undefined
      : imports.byPosition.get(importName.start);
  if (moduleRequest !== null && folded !== undefined) {
    return folded;
  }
  if (moduleRequest !== null) {
    const name = importName.kind === "All" ? "*" : importedName(importName);
    return name === undefined
      ? undefined
      : { specifier: moduleRequest.value, name };
  }
  const local =
    localName.name ?? (exportName.kind === "Default" ? DEFAULT_BINDING : null);
  return local === null ? undefined : (imports.byLocal.get(local) ?? { local });
};

export const exportedSymbols = (
  record: {
    readonly staticImports: StaticImports;
    readonly staticExports: StaticExports;
  },
  program: () => unknown,
  source: string,
): SourceExports | undefined => {
  if (
    MENTIONS_UNLISTED_EXPORT.test(source) &&
    exportsOutsideRecord(program())
  ) {
    return undefined;
  }
  const imports = readImports(record.staticImports);
  const entries = record.staticExports.flatMap((exported) => exported.entries);
  const forwarded = new Set<string>();
  const names = new Map<string, ExportedName>();
  for (const entry of entries) {
    const star = entry.importName.kind === "AllButDefault";
    if (star && entry.moduleRequest !== null) {
      forwarded.add(entry.moduleRequest.value);
      continue;
    }
    const name =
      entry.exportName.kind === "Default" ? "default" : entry.exportName.name;
    const binding = star ? undefined : bindingOf(entry, imports);
    if (name === null || binding === undefined) {
      return undefined;
    }
    names.set(name, names.get(name) ?? { name, binding });
  }
  return { names: [...names.values()], forwarded: [...forwarded] };
};
