import type { Report } from "@codeheat/engine";

import type { Territory } from "./territory-index.js";

export type Standing =
  | { readonly kind: "leaks"; readonly containment: number }
  | { readonly kind: "holds"; readonly containment: number }
  | { readonly kind: "unjudged"; readonly reason: string };

const unjudged = (reason: string): Standing => ({ kind: "unjudged", reason });

const whyUnjudged = (
  territory: Territory,
  { maxCommitFiles, minModuleCommits }: Report["thresholds"],
): Standing => {
  if (territory.kind === "tests") {
    return unjudged("test code");
  }
  if (territory.kind === "other") {
    return unjudged("leftover files");
  }
  if (territory.changes === 0 && territory.heatShare > 0) {
    return unjudged(`only in changes of over ${maxCommitFiles} files`);
  }
  if ((territory.fit?.containment ?? null) === null) {
    return unjudged("no counted changes");
  }
  if (territory.changes < minModuleCommits) {
    return unjudged("too few changes");
  }
  return (territory.fit?.partner ?? null) === null
    ? unjudged("no partner to leak to")
    : unjudged("not judged");
};

export const standingOf = (
  territory: Territory,
  { verdict, thresholds }: Pick<Report, "verdict" | "thresholds">,
): Standing => {
  const containment = territory.fit?.containment ?? null;
  if (containment === null || !verdict.judged.includes(territory.id)) {
    return whyUnjudged(territory, thresholds);
  }
  return verdict.leaking.includes(territory.id)
    ? { kind: "leaks", containment }
    : { kind: "holds", containment };
};
