import { withoutHtml, withoutImages, withoutLinks } from "./markup.js";

const README_LINES = 120;
const MAX_PARAGRAPH = 2048;
const MIN_WORDS = 3;

const NOT_PROSE =
  /^(?:#|>|\||\+-|[-*+]\s|\d+[.)]\s|={3,}|-{3,}|\[[^\]]+\]:\s|<|\.\.(?:\s|$)|:[\w-]+:)/u;

const withoutMarkup = (text: string): string =>
  withoutHtml(withoutLinks(withoutImages(text), true)).replaceAll(
    /`|\*|__/gu,
    "",
  );

const onlyLinks = (text: string): boolean =>
  withoutHtml(withoutLinks(withoutImages(text), false)).replaceAll(
    /[\s|·•,.\-–—:/]+/gu,
    "",
  ) === "";

const INSTRUCTION =
  /^(?:see|after|run(?!\s+time\b)|to|before|please|refer to|make sure|note(?::|\s+that\b))(?=[\s:,]|$)/iu;

const FILE_PATH = /[\w.@~-]+\/[\w./@~-]*\.[A-Za-z][A-Za-z0-9]{0,7}\b/gu;

const CAPITALIZED = /^\p{Lu}/u;

const namesPath = (sentence: string): boolean =>
  [...sentence.matchAll(FILE_PATH)].some(([word]) =>
    word.split("/").some((segment) => !CAPITALIZED.test(segment)),
  );

const isInstruction = (sentence: string): boolean =>
  INSTRUCTION.test(sentence) || namesPath(sentence);

const SENTENCE_END = /[.!?](?=\s+[A-Z0-9"'([]|$)/gu;
const ABBREVIATION = /(?:^|\s)(?:e\.g|i\.e|etc|vs|approx|incl)\.$/iu;

const firstSentence = (text: string): string => {
  for (const { index } of text.matchAll(SENTENCE_END)) {
    const sentence = text.slice(0, index + 1);
    if (!ABBREVIATION.test(sentence)) {
      return sentence;
    }
  }
  return text;
};

const sentenceOf = (lines: ReadonlyArray<string>): string | undefined => {
  const [first, second] = lines;
  if (
    first === undefined ||
    NOT_PROSE.test(first.trimStart()) ||
    /^(?: {4}|\t)/u.test(first) ||
    /^(?:=+|-+)$/u.test(second?.trim() ?? "")
  ) {
    return undefined;
  }
  const raw = lines
    .map((line) => line.trim())
    .join(" ")
    .slice(0, MAX_PARAGRAPH);
  const sentence = onlyLinks(raw)
    ? ""
    : firstSentence(withoutMarkup(raw).trim());
  return sentence.split(/\s+/u).length < MIN_WORDS ||
    sentence.endsWith(":") ||
    !/\p{L}{2,}/u.test(sentence) ||
    isInstruction(sentence)
    ? undefined
    : sentence;
};

const withoutFrontMatter = (
  lines: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  if (lines[0]?.trim() !== "---") {
    return lines;
  }
  const end = lines.findIndex(
    (line, index) => index > 0 && line.trim() === "---",
  );
  return end < 0 ? lines : lines.slice(end + 1);
};

export const readmeSentence = (text: string): string | undefined => {
  const lines = withoutFrontMatter(
    text.slice(0, README_LINES * MAX_PARAGRAPH).split(/\r?\n/u),
  ).slice(0, README_LINES);
  let paragraph: Array<string> = [];
  let length = 0;
  let fence: string | undefined;
  for (const raw of lines) {
    const line = raw.slice(0, MAX_PARAGRAPH);
    const marker = /^\s*(```|~~~)/u.exec(line)?.[1];
    if (fence !== undefined) {
      fence = marker === fence ? undefined : fence;
      continue;
    }
    fence = marker;
    if (line.trim() === "" || marker !== undefined) {
      const found = sentenceOf(paragraph);
      if (found !== undefined) {
        return found;
      }
      paragraph = [];
      length = 0;
    } else if (length < MAX_PARAGRAPH) {
      paragraph.push(line);
      length += line.length;
    }
  }
  return sentenceOf(paragraph);
};
