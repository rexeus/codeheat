import type { LanguageAdapter, SourceImports } from "./language-adapter.js";
import { modulesInAst } from "./typescript-ast.js";
import { scanDependencies } from "./typescript-dependencies.js";
import { exportedSymbols } from "./typescript-symbols.js";
import type { StaticExports, StaticImports } from "./typescript-symbols.js";

type ParsedModule = {
  readonly errors: ReadonlyArray<unknown>;
  readonly module: {
    readonly staticImports: StaticImports;
    readonly staticExports: StaticExports;
    readonly dynamicImports: ReadonlyArray<{
      readonly moduleRequest: { readonly start: number; readonly end: number };
    }>;
  };
  readonly program: unknown;
};

export type ParseModule = (
  filename: string,
  source: string,
  options?: { readonly lang?: "jsx" },
) => ParsedModule;

const EXTENSIONS = ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"];
const TYPESCRIPT_EXTENSIONS = new Set(["ts", "tsx", "mts", "cts"]);
const PLAIN_JAVASCRIPT = /\.(?:js|mjs|cjs)$/u;
const MENTIONS_AST_ONLY =
  /\brequire\s*[(.]|\bimport\.meta\b|\bnew\s+URL\s*\(|\bexport\s*=|\bexport\s+import\b|\bexports\b/u;
const MENTIONS_IMPORT_CALL = /\bimport\s*\(/u;
const MENTIONS_EXPORT = /export/u;
const MENTIONS_MODULE = /\b(?:import|require|from)\b|\bnew\s+URL\b/u;
const PLAIN_LITERAL = /^(["'`])([^"'`$\\]*)\1$/u;

const extensionOf = (file: string): string =>
  file.slice(file.lastIndexOf(".") + 1).toLowerCase();

const unique = (specifiers: ReadonlyArray<string>): ReadonlyArray<string> => [
  ...new Set(specifiers),
];

const mayHandOn = (module: ParsedModule["module"]): boolean =>
  (module.staticImports.length > 0 || module.dynamicImports.length > 0) &&
  module.staticExports.some(({ entries }) =>
    entries.some(({ moduleRequest }) => moduleRequest === null),
  );

const needsAst = (
  parsed: ParsedModule,
  file: string,
  source: string,
): boolean =>
  MENTIONS_AST_ONLY.test(source) ||
  mayHandOn(parsed.module) ||
  (TYPESCRIPT_EXTENSIONS.has(extensionOf(file)) &&
    MENTIONS_IMPORT_CALL.test(source));

const reexportedBindings = (module: ParsedModule["module"]): Array<string> => {
  const specifierOf = new Map(
    module.staticImports.flatMap(({ moduleRequest, entries }) =>
      entries.map(
        ({ localName }) => [localName.value, moduleRequest.value] as const,
      ),
    ),
  );
  return module.staticExports.flatMap(({ entries }) =>
    entries.flatMap(({ moduleRequest, localName }) => {
      const specifier =
        moduleRequest === null && localName.name !== null
          ? specifierOf.get(localName.name)
          : undefined;
      return specifier === undefined ? [] : [specifier];
    }),
  );
};

const sourceImports = (
  parsed: ParsedModule,
  file: string,
  source: string,
): SourceImports => {
  const { staticImports, staticExports, dynamicImports } = parsed.module;
  const dynamic = dynamicImports.map(
    ({ moduleRequest }) =>
      PLAIN_LITERAL.exec(
        source.slice(moduleRequest.start, moduleRequest.end).trim(),
      )?.[2],
  );
  const imported = new Map(
    staticImports.flatMap(({ moduleRequest, entries }) =>
      entries.map(
        ({ localName }) => [localName.value, moduleRequest.value] as const,
      ),
    ),
  );
  const fromAst = needsAst(parsed, file, source)
    ? modulesInAst(parsed.program, imported)
    : { specifiers: [], computed: false, handedOn: [] };
  return {
    imports: unique([
      ...staticImports.map(({ moduleRequest }) => moduleRequest.value),
      ...dynamic.filter((specifier) => specifier !== undefined),
      ...fromAst.specifiers,
    ]),
    reexports: unique([
      ...staticExports.flatMap(({ entries }) =>
        entries.flatMap(({ moduleRequest }) =>
          moduleRequest === null ? [] : [moduleRequest.value],
        ),
      ),
      ...reexportedBindings(parsed.module),
      ...fromAst.handedOn,
    ]),
    computed: fromAst.computed || dynamic.includes(undefined),
  };
};

const parseWithJsxFallback = (
  parse: ParseModule,
  file: string,
  source: string,
): ParsedModule => {
  const parsed = parse(file, source);
  return parsed.errors.length > 0 && PLAIN_JAVASCRIPT.test(file)
    ? parse(file, source, { lang: "jsx" })
    : parsed;
};

const readParsed = <A>(
  parse: ParseModule,
  file: string,
  source: string,
  read: (parsed: ParsedModule) => A,
): A | undefined => {
  try {
    const parsed = parseWithJsxFallback(parse, file, source);
    return parsed.errors.length === 0 ? read(parsed) : undefined;
  } catch {
    return undefined;
  }
};

export const typescriptAdapter = (parse: ParseModule): LanguageAdapter => ({
  extensions: EXTENSIONS,
  imports: (file, source) =>
    readParsed(parse, file, source, (parsed) =>
      sourceImports(parsed, file, source),
    ),
  dependencies: (_file, source) => scanDependencies(source),
  exports: (file, source) =>
    readParsed(parse, file, source, (parsed) =>
      exportedSymbols(parsed.module, () => parsed.program, source),
    ),
  canReexport: (source) =>
    MENTIONS_EXPORT.test(source) && MENTIONS_MODULE.test(source),
});
