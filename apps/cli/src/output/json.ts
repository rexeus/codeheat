const RAW_SEPARATORS = /[\u007F-\u009F\u2028\u2029]/gu;

export const renderJson = (value: unknown): string =>
  JSON.stringify(value).replaceAll(
    RAW_SEPARATORS,
    (character) =>
      `\\u${(character.codePointAt(0) ?? 0).toString(16).padStart(4, "0")}`,
  );
