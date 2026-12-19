export type SourceImports = {
  readonly imports: ReadonlyArray<string>;
  readonly reexports: ReadonlyArray<string>;
  readonly computed: boolean;
};

export type ExportedName = {
  readonly name: string;
  readonly binding:
    | { readonly local: string }
    | { readonly specifier: string; readonly name: string };
};

export type SourceExports = {
  readonly names: ReadonlyArray<ExportedName>;
  readonly forwarded: ReadonlyArray<string>;
};

export type LanguageAdapter = {
  readonly extensions: ReadonlyArray<string>;
  readonly imports: (file: string, source: string) => SourceImports | undefined;
  readonly dependencies: (
    file: string,
    source: string,
  ) => ReadonlyArray<string> | undefined;
  readonly exports: (file: string, source: string) => SourceExports | undefined;
  readonly canReexport: (source: string) => boolean;
};

export const adapterFor = (
  adapters: ReadonlyArray<LanguageAdapter>,
  path: string,
): LanguageAdapter | undefined => {
  const dot = path.lastIndexOf(".");
  if (dot <= path.lastIndexOf("/") + 1) {
    return undefined;
  }
  const extension = path.slice(dot + 1).toLowerCase();
  return adapters.find((adapter) => adapter.extensions.includes(extension));
};
