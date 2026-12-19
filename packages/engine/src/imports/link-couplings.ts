import type { Coupling } from "../report/report.js";
import type { ImportGraph } from "./import-graph.js";

const relation = (
  forward: boolean,
  backward: boolean,
): Exclude<Coupling["imports"], null> => {
  if (forward && backward) {
    return "both";
  }
  if (forward) {
    return "a→b";
  }
  return backward ? "b→a" : "none";
};

const importsOf = (
  { a, b }: Coupling,
  { links, reach }: ImportGraph,
): Coupling["imports"] => {
  const from = links.get(a);
  const to = links.get(b);
  if (from === undefined || to === undefined) {
    return null;
  }
  const forward = reach(a);
  const backward = reach(b);
  const found = relation(forward.files.has(b), backward.files.has(a));
  const everythingKnown =
    from.complete && to.complete && forward.known && backward.known;
  return found === "none" && !everythingKnown ? null : found;
};

export const linkCouplings = (
  graph: ImportGraph,
  couplings: ReadonlyArray<Coupling>,
): ReadonlyArray<Coupling> =>
  couplings.map((coupling) => ({
    ...coupling,
    imports: importsOf(coupling, graph),
  }));
