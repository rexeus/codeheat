const finderOf = (text: string, needle: string): ((from: number) => number) => {
  let found = -2;
  return (from) => {
    if (found === -1 || found >= from) {
      return found;
    }
    found = text.indexOf(needle, from);
    return found;
  };
};

type Closers = {
  readonly close: (from: number) => number;
  readonly paren: (from: number) => number;
  readonly reference: (from: number) => number;
};

const closersOf = (text: string): Closers => ({
  close: finderOf(text, "]"),
  paren: finderOf(text, ")"),
  reference: finderOf(text, "]"),
});

const bracketed = (
  text: string,
  open: number,
  { close, paren, reference }: Closers,
): { readonly end: number; readonly textEnd: number } | undefined => {
  const textEnd = close(open + 1);
  const next = textEnd < 0 ? "" : text.charAt(textEnd + 1);
  if (next !== "(" && next !== "[") {
    return undefined;
  }
  const targetEnd = next === "(" ? paren(textEnd + 2) : reference(textEnd + 2);
  return targetEnd < 0 ? undefined : { end: targetEnd + 1, textEnd };
};

const replaceConstructs = (
  text: string,
  opener: string,
  skip: number,
  keep: (inner: string) => string,
): string => {
  const closers = closersOf(text);
  const parts: Array<string> = [];
  let copied = 0;
  for (
    let start = text.indexOf(opener);
    start >= 0;
    start = text.indexOf(opener, start + skip)
  ) {
    const construct = bracketed(text, start + skip - 1, closers);
    if (construct !== undefined) {
      parts.push(
        text.slice(copied, start),
        keep(text.slice(start + skip, construct.textEnd)),
      );
      copied = construct.end;
      start = construct.end - skip;
    }
  }
  parts.push(text.slice(copied));
  return parts.join("");
};

export const withoutImages = (text: string): string =>
  replaceConstructs(text, "![", 2, () => "");

export const withoutLinks = (text: string, keepText: boolean): string =>
  replaceConstructs(text, "[", 1, (inner) => (keepText ? inner : ""));

export const withoutHtml = (text: string): string => {
  const close = finderOf(text, ">");
  const parts: Array<string> = [];
  let copied = 0;
  for (
    let start = text.indexOf("<");
    start >= 0;
    start = text.indexOf("<", copied)
  ) {
    const end = close(start + 1);
    if (end < 0) {
      break;
    }
    parts.push(text.slice(copied, start));
    copied = end + 1;
  }
  parts.push(text.slice(copied));
  return parts.join("");
};
