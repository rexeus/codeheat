const DESCRIBING_TABLES = new Set(["package", "project", "tool.poetry"]);
const MAX_KEY_LINE = 256;
const MAX_VALUE = 16_384;

const unescapeBasic = (value: string): string =>
  value.replaceAll(/\\\r?\n\s*/gu, "").replaceAll(/\\(["\\])/gu, "$1");

const stringOf = (entry: string): string | undefined => {
  const multiline = /^\s*description\s*=\s*"""\r?\n?([\s\S]*?)"""/u.exec(
    entry,
  )?.[1];
  const literalMultiline = /^\s*description\s*=\s*'''\r?\n?([\s\S]*?)'''/u.exec(
    entry,
  )?.[1];
  const basic = /^\s*description\s*=\s*"((?:[^"\\]|\\.)*)"/u.exec(entry)?.[1];
  const literal = /^\s*description\s*=\s*'([^']*)'/u.exec(entry)?.[1];
  if (multiline !== undefined) {
    return unescapeBasic(multiline);
  }
  if (literalMultiline !== undefined) {
    return literalMultiline;
  }
  return basic === undefined ? literal : unescapeBasic(basic);
};

const tableOf = (line: string): string | undefined => {
  const header = line.trimStart();
  return header.startsWith("[")
    ? (/^\[([^[\]]+)\]/u.exec(header.slice(0, MAX_KEY_LINE))?.[1]?.trim() ?? "")
    : undefined;
};

export const tomlDescription = (text: string): string | undefined => {
  let table = "";
  let offset = 0;
  for (const line of text.split("\n")) {
    const opened = tableOf(line);
    table = opened ?? table;
    if (
      opened === undefined &&
      DESCRIBING_TABLES.has(table) &&
      /^\s*description\s*=/u.test(line.slice(0, MAX_KEY_LINE))
    ) {
      const found = stringOf(text.slice(offset, offset + MAX_VALUE));
      if (found !== undefined) {
        return found;
      }
    }
    offset += line.length + 1;
  }
  return undefined;
};
