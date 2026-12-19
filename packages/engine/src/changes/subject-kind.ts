export type SubjectKind = "fix" | "convention" | "other";

const FIX_TYPE = /^(fix|hotfix|bugfix|revert)(\(.+\))?!?:/iu;
const CONVENTIONAL_TYPE =
  /^(feat|docs|style|refactor|perf|tests?|build|ci|chore)(\(.+\))?!?:/iu;
const REVERT = /^Revert "/u;
const FIX_WORDS: ReadonlySet<string> = new Set([
  "fix",
  "fixes",
  "fixed",
  "fixing",
  "bug",
  "bugfix",
  "hotfix",
]);
const FIRST_WORD = /^[a-z]+/iu;
const SCOPED_FIX = /^[a-z][a-z0-9._/-]*:\s*(fix|fixes|fixed)\b/u;
const BUG_TICKET = /^bug[\s#-]*\d/iu;

const isFix = (subject: string): boolean =>
  FIX_TYPE.test(subject) ||
  REVERT.test(subject) ||
  (FIX_WORDS.has((FIRST_WORD.exec(subject)?.[0] ?? "").toLowerCase()) &&
    !BUG_TICKET.test(subject)) ||
  (SCOPED_FIX.test(subject) && !CONVENTIONAL_TYPE.test(subject));

const kindOfSubject = (subject: string): SubjectKind => {
  if (isFix(subject)) {
    return "fix";
  }
  return CONVENTIONAL_TYPE.test(subject) ? "convention" : "other";
};

export const subjectKindOf = (subjects: ReadonlyArray<string>): SubjectKind => {
  const kinds = subjects.map((subject) => kindOfSubject(subject));
  const fixes = kinds.filter((kind) => kind === "fix").length;
  const conventional = kinds.filter((kind) => kind !== "other").length;
  if (fixes * 2 > kinds.length) {
    return "fix";
  }
  return conventional * 2 > kinds.length ? "convention" : "other";
};
