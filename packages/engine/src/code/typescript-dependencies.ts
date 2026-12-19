const STRING_OR_COMMENT =
  /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|([(,=:[!&|?{};]\s*\/(?![/*])(?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[a-z]*)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/gu;

const FROM_STATEMENT =
  /^[ \t]*(?:import|export)\b[^'";`]*?\bfrom\s*(["'])([^"'\n]+)\1/gmu;

const BARE_IMPORT = /^[ \t]*import\s*(["'])([^"'\n]+)\1/gmu;

const LOAD_CALL = /\b(?:require|import)\s*\(\s*(["'])([^"'\n]+)\1\s*\)/gu;

const withoutComments = (source: string): string =>
  source.replaceAll(
    STRING_OR_COMMENT,
    (_, quoted: string | undefined, pattern: string | undefined) =>
      quoted ?? pattern ?? " ",
  );

export const scanDependencies = (source: string): ReadonlyArray<string> => {
  const text = withoutComments(source);
  const specifiers = new Set<string>();
  for (const pattern of [FROM_STATEMENT, BARE_IMPORT, LOAD_CALL]) {
    for (const [, , specifier] of text.matchAll(pattern)) {
      if (specifier !== undefined) {
        specifiers.add(specifier);
      }
    }
  }
  return [...specifiers];
};
