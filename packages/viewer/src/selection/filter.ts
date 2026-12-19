import picomatch from "picomatch/posix";

export type PathMatcher = (path: string) => boolean;

const GLOB_METACHARACTERS = /[*?[\]{}()!]/u;

const substringMatcher = (input: string): PathMatcher => {
  const needle = input.toLowerCase();
  return (path) => path.toLowerCase().includes(needle);
};

export const createPathMatcher = (input: string): PathMatcher | null => {
  const text = input.trim();
  if (text === "") {
    return null;
  }
  if (!GLOB_METACHARACTERS.test(text)) {
    return substringMatcher(text);
  }
  return picomatch(text, { dot: true, matchBase: !text.includes("/") });
};
