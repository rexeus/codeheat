import type { Coupling } from "@codeheat/engine";

export type Partner = {
  readonly path: string;
  readonly sharedCommits: number;
  readonly degree: number;
  readonly distance: number;
  readonly testPair: boolean;
  readonly kind: "code" | "contract";
  readonly crossesModule: boolean;
  readonly imports: "file→partner" | "partner→file" | "both" | "none" | null;
  readonly hidden: boolean;
};

export type PartnerIndex = ReadonlyMap<string, readonly Partner[]>;

const importsSeenFrom = (
  imports: Coupling["imports"],
  fromA: boolean,
): Partner["imports"] => {
  if (imports === "a→b" || imports === "b→a") {
    return (imports === "a→b") === fromA ? "file→partner" : "partner→file";
  }
  return imports;
};

export const indexPartners = (couplings: readonly Coupling[]): PartnerIndex => {
  const index = new Map<string, Partner[]>();
  const add = (path: string, partner: Partner): void => {
    const partners = index.get(path);
    if (partners === undefined) {
      index.set(path, [partner]);
    } else {
      partners.push(partner);
    }
  };
  for (const { a, b, imports, kinds, ...measures } of couplings) {
    const hidden = imports === "none" && !measures.testPair;
    add(a, {
      path: b,
      kind: kinds.b,
      ...measures,
      imports: importsSeenFrom(imports, true),
      hidden,
    });
    add(b, {
      path: a,
      kind: kinds.a,
      ...measures,
      imports: importsSeenFrom(imports, false),
      hidden,
    });
  }
  for (const partners of index.values()) {
    partners.sort((left, right) => right.degree - left.degree);
  }
  return index;
};
