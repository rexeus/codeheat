const ENTITY = /&(#x[\da-f]+|#\d+|lt|gt|amp|quot|apos);/giu;
const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  lt: "<",
  gt: ">",
  amp: "&",
  quot: '"',
  apos: "'",
};
const LAST_CODE_POINT = 0x10_ff_ff;

const referencedCharacter = (reference: string): string | undefined => {
  const code = Math.trunc(
    Number(
      reference.startsWith("#x")
        ? `0${reference.slice(1)}`
        : reference.slice(1),
    ),
  );
  return code > 0 && code <= LAST_CODE_POINT
    ? String.fromCodePoint(code)
    : undefined;
};

const decodeEntities = (text: string): string =>
  text.replaceAll(ENTITY, (whole, name: string) => {
    const lower = name.toLowerCase();
    return (
      (lower.startsWith("#")
        ? referencedCharacter(lower)
        : NAMED_ENTITIES[lower]) ?? whole
    );
  });

type Tag = {
  readonly name: string;
  readonly closing: boolean;
  readonly empty: boolean;
  readonly end: number;
};

const NON_TAGS = [
  ["<!--", "-->"],
  ["<![CDATA[", "]]>"],
  ["<?", "?>"],
  ["<!", ">"],
] as const;

const nextTag = (
  text: string,
  start: number,
): Tag | { readonly skipTo: number } | undefined => {
  const open = text.indexOf("<", start);
  if (open < 0) {
    return undefined;
  }
  const nonTag = NON_TAGS.find(([opening]) => text.startsWith(opening, open));
  const closeAt = text.indexOf(nonTag?.[1] ?? ">", open + 1);
  if (closeAt < 0) {
    return undefined;
  }
  if (nonTag !== undefined) {
    return { skipTo: closeAt + nonTag[1].length };
  }
  const inside = text.slice(open + 1, closeAt);
  return {
    name: /^\/?\s*([^\s/>]+)/u.exec(inside)?.[1] ?? "",
    closing: inside.startsWith("/"),
    empty: inside.endsWith("/"),
    end: closeAt + 1,
  };
};

const depthChange = ({ closing, empty }: Tag): number => {
  if (empty) {
    return 0;
  }
  return closing ? -1 : 1;
};

const bodyFrom = (text: string, at: number): string | undefined => {
  const close = text.indexOf("</description>", at);
  return close < 0
    ? undefined
    : decodeEntities(
        text.slice(at, close).replaceAll(/<!\[CDATA\[([\s\S]*?)\]\]>/gu, "$1"),
      );
};

export const pomDescription = (text: string): string | undefined => {
  let depth = 0;
  let at = 0;
  for (
    let step = nextTag(text, at);
    step !== undefined;
    step = nextTag(text, at)
  ) {
    if ("skipTo" in step) {
      at = step.skipTo;
      continue;
    }
    at = step.end;
    if (!step.closing && step.name === "description" && depth === 1) {
      return step.empty ? undefined : bodyFrom(text, at);
    }
    depth += depthChange(step);
  }
  return undefined;
};
