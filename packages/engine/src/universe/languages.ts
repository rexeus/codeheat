const SOURCE_EXTENSIONS: ReadonlySet<string> = new Set([
  "ts",
  "tsx",
  "mts",
  "cts",
  "js",
  "jsx",
  "mjs",
  "cjs",
  "vue",
  "svelte",
  "astro",
  "c",
  "h",
  "cc",
  "cpp",
  "cxx",
  "hpp",
  "hh",
  "rs",
  "go",
  "zig",
  "java",
  "kt",
  "kts",
  "scala",
  "groovy",
  "cs",
  "fs",
  "py",
  "rb",
  "php",
  "pl",
  "lua",
  "r",
  "jl",
  "sh",
  "bash",
  "zsh",
  "ps1",
  "ex",
  "exs",
  "erl",
  "hs",
  "ml",
  "clj",
  "elm",
  "swift",
  "m",
  "mm",
  "dart",
  "sol",
  "sql",
  "html",
  "css",
  "scss",
  "less",
  "tf",
]);

export const isSourceLanguage = (path: string): boolean => {
  const extensionStart = path.lastIndexOf(".");
  return (
    extensionStart > path.lastIndexOf("/") + 1 &&
    SOURCE_EXTENSIONS.has(path.slice(extensionStart + 1).toLowerCase())
  );
};

const INDENTATION_SIGNIFICANT_EXTENSIONS: ReadonlySet<string> = new Set([
  "py",
  "pyi",
  "pyw",
  "pyx",
  "pxd",
  "bzl",
  "star",
  "fs",
  "fsi",
  "fsx",
  "hs",
  "lhs",
  "elm",
  "purs",
  "idr",
  "scala",
  "sc",
  "nim",
  "nims",
  "mojo",
  "gd",
  "coffee",
  "litcoffee",
  "yaml",
  "yml",
  "haml",
  "pug",
  "jade",
  "slim",
  "sass",
  "styl",
  "mk",
  "mak",
  "make",
]);

const INDENTATION_SIGNIFICANT_FILE_NAMES: ReadonlySet<string> = new Set([
  "Makefile",
  "makefile",
  "GNUmakefile",
  "Makefile.am",
  "Makefile.in",
  "BUILD",
  "BUILD.bazel",
  "WORKSPACE",
  "WORKSPACE.bazel",
  "Tiltfile",
  "Snakefile",
  "SConstruct",
  "SConscript",
]);

export const isIndentationSignificant = (path: string): boolean => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const extensionStart = name.lastIndexOf(".");
  return (
    INDENTATION_SIGNIFICANT_FILE_NAMES.has(name) ||
    (extensionStart > 0 &&
      INDENTATION_SIGNIFICANT_EXTENSIONS.has(
        name.slice(extensionStart + 1).toLowerCase(),
      ))
  );
};
