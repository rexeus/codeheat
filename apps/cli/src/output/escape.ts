const UNSAFE = String.raw`\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069`;

const NEEDS_ESCAPE = new RegExp(
  String.raw`\\+(?=u[0-9a-f]{4}|[${UNSAFE}])|[${UNSAFE}]`,
  "gu",
);

export const escapeForTerminal = (text: string): string =>
  text.replaceAll(NEEDS_ESCAPE, (match) =>
    match.startsWith("\\")
      ? match + match
      : `\\u${(match.codePointAt(0) ?? 0).toString(16).padStart(4, "0")}`,
  );
