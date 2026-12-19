const SHOWN_NAMES = 3;

const listed = (names: ReadonlyArray<string>): string => {
  const shown = names.slice(0, SHOWN_NAMES);
  const more = names.length - shown.length;
  const all = more > 0 ? [...shown, `${more} more`] : shown;
  if (all.length <= 2) {
    return all.join(" and ");
  }
  return `${all.slice(0, -1).join(", ")}, and ${all.at(-1) ?? ""}`;
};

export const boundaryVerdict = (eroding: boolean): string =>
  eroding
    ? "The boundary does not hold, and it holds less than it used to: changes here keep reaching into other territories."
    : "The boundary does not hold: changes here keep reaching into other territories.";

export const boundaryMove = (path: string, partner: string): string =>
  `Move a boundary: bring what changes together with ${path} into one territory, or give the part they share a home of its own; start with ${partner}.`;

export const boundaryPairVerdict = (
  a: string,
  b: string,
  eroding: boolean,
): string =>
  `The boundary between ${a} and ${b} does not hold${eroding ? ", and it holds less than it used to" : ""}: changes in one keep reaching into the other.`;

export const boundaryPairMove = (a: string, b: string): string =>
  `Move a boundary: redraw the boundary between ${a} and ${b}, or give what they share a home of its own.`;

export const HOTSPOT_VERDICT =
  "Chronic hotspot: the same files stay among the hottest quarter after quarter.";

export const hotspotMove = (files: ReadonlyArray<string>): string =>
  `Split a hotspot: break ${listed(files)} into parts that each change for one reason.`;

export const CLIQUE_VERDICT =
  "These territories change as one unit across their boundaries.";

export const cliqueMove = (paths: ReadonlyArray<string>): string =>
  `Extract a shared abstraction: find what ${listed(paths)} all change for and give it one home that they use, or redraw the boundaries around it.`;

export const COPIES_VERDICT = "These files are copies that change in lockstep.";

export const COPIES_MOVE =
  "Extract a shared abstraction: replace the copies with one shared implementation, or generate them from one source.";

export const HUB_VERDICT =
  "Many files depend on this file, and it keeps changing.";

export const hubMove = (path: string): string =>
  `Break up a hub: split what keeps changing in ${path} from what many files rely on, so that a change no longer ripples into its dependents.`;

export const COUPLING_VERDICT =
  "These files keep changing together across territories, and no import links them.";

export const couplingMove = (a: string, b: string): string =>
  `Centralize a contract: the files ${a} and ${b} agree on something that neither shows to the other; define it once, in a place both use.`;
