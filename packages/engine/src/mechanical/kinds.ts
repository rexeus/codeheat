export type MechanicalKind =
  | "ignored"
  | "renames"
  | "whitespace"
  | "reverts"
  | "duplicates";

export type MechanicalCounts = Readonly<Record<MechanicalKind, number>>;

export const countKinds = (
  kinds: Iterable<MechanicalKind>,
): MechanicalCounts => {
  const counts = {
    ignored: 0,
    renames: 0,
    whitespace: 0,
    reverts: 0,
    duplicates: 0,
  };
  for (const kind of kinds) {
    counts[kind] += 1;
  }
  return counts;
};
