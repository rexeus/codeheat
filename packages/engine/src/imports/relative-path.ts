const SOURCE_FOR_RUNTIME_EXTENSION: ReadonlyMap<
  string,
  ReadonlyArray<string>
> = new Map([
  [".js", [".ts", ".tsx", ".d.ts"]],
  [".jsx", [".tsx"]],
  [".mjs", [".mts", ".d.mts"]],
  [".cjs", [".cts", ".d.cts"]],
]);
const APPENDED_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".d.ts",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
];
const CODE_EXTENSIONS = new Set([
  ...APPENDED_EXTENSIONS.map((e) => e.slice(1)),
  "vue",
  "svelte",
  "astro",
  "mdx",
]);

export const joinPath = (
  directory: string,
  relative: string,
): string | undefined => {
  const segments = directory === "." ? [] : directory.split("/");
  for (const segment of relative.split("/")) {
    if (segment === "..") {
      if (segments.pop() === undefined) {
        return undefined;
      }
    } else if (segment !== "." && segment !== "") {
      segments.push(segment);
    }
  }
  return segments.join("/");
};

export const directoryOf = (file: string): string =>
  file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : ".";

export const isRelative = (specifier: string): boolean =>
  specifier === "." ||
  specifier === ".." ||
  specifier.startsWith("./") ||
  specifier.startsWith("../");

export const withoutQuery = (specifier: string): string =>
  specifier.replace(/[?#].*$/u, "");

const CODE_FILE_NAME = /\.(?:d\.)?(?:[cm]?[jt]s|[jt]sx)$/u;

export const namesOf = (paths: Iterable<string>): ReadonlySet<string> => {
  const names = new Set<string>();
  for (const path of paths) {
    const segments = path.split("/");
    const file = segments.pop() ?? "";
    for (const segment of segments) {
      names.add(segment);
    }
    if (CODE_FILE_NAME.test(file)) {
      names.add(file.replace(CODE_FILE_NAME, ""));
    }
  }
  return names;
};

export const isAssetPath = (path: string): boolean => {
  const dot = path.lastIndexOf(".");
  return (
    dot > path.lastIndexOf("/") + 1 &&
    !CODE_EXTENSIONS.has(path.slice(dot + 1).toLowerCase())
  );
};

export const candidateStages = (
  base: string,
  importerIsTypeScript: boolean,
): ReadonlyArray<ReadonlyArray<string>> => {
  const extensionStart = base.lastIndexOf(".");
  const sources =
    importerIsTypeScript && extensionStart > base.lastIndexOf("/")
      ? (SOURCE_FOR_RUNTIME_EXTENSION.get(base.slice(extensionStart)) ?? [])
      : [];
  return [
    [...sources.map((source) => base.slice(0, extensionStart) + source), base],
    APPENDED_EXTENSIONS.map((appended) => base + appended),
    APPENDED_EXTENSIONS.map((appended) => `${base}/index${appended}`),
  ];
};

export const isTypeScriptFile = (file: string): boolean =>
  /\.[cm]?tsx?$/u.test(file);
