import type { Partner } from "../coupling/partners.js";
import { isTestPath } from "../modules/test-path.js";

export const HUB_MIN_BREADTH = 10;
export const HUB_MIN_REVISIONS = 5;
export const HUB_TOP_SHARE = 0.05;

export const MIN_HIDDEN_PROBABILITY = 0.5;

export const isHubCandidate = (path: string, changes: number): boolean =>
  changes >= HUB_MIN_REVISIONS && !isTestPath(path);

export type ReasonFacts = {
  readonly revisions: number;
  readonly revisionRank: number;
  readonly complexity: number;
  readonly complexityRank: number;
  readonly of: number;
  readonly partners: ReadonlyArray<Partner>;
  readonly breadth: number;
  readonly breadthRank: number | undefined;
  readonly candidates: number;
  readonly interfaceLeakage: number | undefined;
};

const isHub = (facts: ReasonFacts): boolean =>
  facts.breadthRank !== undefined &&
  facts.breadth >= HUB_MIN_BREADTH &&
  facts.breadthRank <= Math.ceil(facts.candidates * HUB_TOP_SHARE);

const percentOf = (probability: number): number =>
  Math.round(probability * 100);

const describePartner = (
  partners: ReadonlyArray<Partner>,
): ReadonlyArray<string> => {
  const strongest = partners.find(({ testPair }) => !testPair);
  if (strongest === undefined) {
    return [];
  }
  const percent = percentOf(strongest.probability);
  const isHidden =
    strongest.imports === "none" &&
    strongest.probability >= MIN_HIDDEN_PROBABILITY;
  const partner =
    strongest.kind === "contract"
      ? `the contract ${strongest.path}`
      : strongest.path;
  return [
    isHidden
      ? `changes with ${partner} in ${percent}% of its changes without an import between them`
      : `co-changes with ${partner} in ${percent}% of its changes`,
  ];
};

export const describeFile = (facts: ReasonFacts): ReadonlyArray<string> => {
  const reasons: Array<string> = [];
  if (facts.revisions > 0) {
    const commits = facts.revisions === 1 ? "commit" : "commits";
    reasons.push(
      `changed in ${facts.revisions} ${commits} (#${facts.revisionRank} of ${facts.of})`,
    );
  }
  if (facts.complexity > 0) {
    reasons.push(
      `indentation complexity ${facts.complexity} (#${facts.complexityRank} of ${facts.of})`,
    );
  }
  reasons.push(...describePartner(facts.partners));
  if (isHub(facts)) {
    reasons.push(`changes together with ${facts.breadth} different files`);
  }
  if (facts.interfaceLeakage !== undefined) {
    reasons.push(
      `interface changed in ${percentOf(facts.interfaceLeakage)}% of its module's implementation commits`,
    );
  }
  return reasons;
};
