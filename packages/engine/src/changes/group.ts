import { MAX_COMMIT_FILES } from "../coupling/coupling.js";
import { pullRequestOf, ticketOf } from "./keys.js";
import type { LogicalChange } from "./logical-change.js";
import { Partition } from "./partition.js";
import { subjectKindOf } from "./subject-kind.js";

export type Candidate = {
  readonly sha: string;
  readonly subject: string;
  readonly time: number;
  readonly files: Uint32Array;
  readonly previousLives: Uint32Array;
  readonly size: number;
};

export type GroupedBy = "pr" | "ticket" | "mixed" | "commit";

export type Grouping = {
  readonly changes: ReadonlyArray<LogicalChange>;
  readonly by: GroupedBy;
  readonly largest: number;
};

const SPAN = 14 * 24 * 60 * 60;
const MAX_GROUP_COMMITS = 30;

const groupBy = (
  candidates: ReadonlyArray<Candidate>,
  keyOf: (candidate: Candidate) => string | undefined,
): ReadonlyArray<ReadonlyArray<number>> => {
  const groups = new Map<string, Array<number>>();
  for (const [index, candidate] of candidates.entries()) {
    const key = keyOf(candidate);
    if (key !== undefined) {
      const members = groups.get(key) ?? [];
      members.push(index);
      groups.set(key, members);
    }
  }
  return [...groups.values()];
};

const timeOf = (candidates: ReadonlyArray<Candidate>, index: number): number =>
  candidates[index]?.time ?? 0;

const splitBySpan = (
  group: ReadonlyArray<number>,
  candidates: ReadonlyArray<Candidate>,
): ReadonlyArray<ReadonlyArray<number>> => {
  const spans: Array<Array<number>> = [];
  let start = 0;
  for (const index of group.toSorted(
    (a, b) => timeOf(candidates, a) - timeOf(candidates, b),
  )) {
    const current = spans.at(-1);
    if (current === undefined || timeOf(candidates, index) - start > SPAN) {
      spans.push([index]);
      start = timeOf(candidates, index);
    } else {
      current.push(index);
    }
  }
  return spans;
};

const pullRequests = (
  candidates: ReadonlyArray<Candidate>,
  merges: ReadonlyMap<string, string>,
): ReadonlyArray<ReadonlyArray<number>> =>
  [
    ...groupBy(candidates, ({ subject }) => pullRequestOf(subject)).flatMap(
      (group) => splitBySpan(group, candidates),
    ),
    ...groupBy(candidates, ({ sha, subject }) =>
      pullRequestOf(subject) === undefined ? merges.get(sha) : undefined,
    ),
  ].filter((group) => group.length <= MAX_GROUP_COMMITS);

const tickets = (
  candidates: ReadonlyArray<Candidate>,
): ReadonlyArray<ReadonlyArray<number>> =>
  groupBy(candidates, ({ subject }) => ticketOf(subject)).flatMap((group) =>
    splitBySpan(group, candidates),
  );

const touchedBy = (
  members: ReadonlyArray<number>,
  candidates: ReadonlyArray<Candidate>,
) => {
  const live = new Set<number>();
  const all = new Set<number>();
  for (const { files, previousLives } of members.flatMap(
    (index) => candidates[index] ?? [],
  )) {
    for (const id of files) {
      live.add(id);
      all.add(id);
    }
    for (const id of previousLives) {
      all.add(id);
    }
  }
  return { live, size: all.size };
};

const changeOf = (
  members: ReadonlyArray<number>,
  candidates: ReadonlyArray<Candidate>,
): LogicalChange => {
  const single =
    members.length === 1 ? candidates[members[0] ?? -1] : undefined;
  if (single !== undefined) {
    return {
      files: single.files,
      size: single.size,
      subjectKind: subjectKindOf([single.subject]),
    };
  }
  const { live, size } = touchedBy(members, candidates);
  return {
    files: Uint32Array.from(live),
    size,
    subjectKind: subjectKindOf(
      members.map((index) => candidates[index]?.subject ?? ""),
    ),
  };
};

const byOf = (pullRequestGroups: boolean, ticketGroups: boolean): GroupedBy => {
  if (pullRequestGroups && ticketGroups) {
    return "mixed";
  }
  if (pullRequestGroups) {
    return "pr";
  }
  return ticketGroups ? "ticket" : "commit";
};

const isOneChange = (
  members: ReadonlyArray<number>,
  candidates: ReadonlyArray<Candidate>,
): boolean =>
  members.length <= MAX_GROUP_COMMITS &&
  touchedBy(members, candidates).size <= MAX_COMMIT_FILES;

const settle = (
  candidates: ReadonlyArray<Candidate>,
  sharingPullRequest: ReadonlyArray<ReadonlyArray<number>>,
): ReadonlyArray<{
  readonly changes: ReadonlyArray<ReadonlyArray<number>>;
  readonly widened: boolean;
  readonly hasPullRequest: boolean;
}> => {
  const byPullRequest = new Partition(candidates.length);
  byPullRequest.joinAll(sharingPullRequest);
  const withTickets = new Partition(candidates.length);
  withTickets.joinAll(sharingPullRequest);
  withTickets.joinAll(tickets(candidates));
  const partsOf = new Map<number, Array<ReadonlyArray<number>>>();
  for (const part of byPullRequest.sets()) {
    const root = withTickets.rootOf(part[0] ?? 0);
    partsOf.set(root, [...(partsOf.get(root) ?? []), part]);
  }
  return withTickets.sets().map((wide) => {
    const parts = partsOf.get(withTickets.rootOf(wide[0] ?? 0)) ?? [];
    const widened = parts.length > 1 && isOneChange(wide, candidates);
    return {
      changes: widened ? [wide] : parts,
      widened,
      hasPullRequest: parts.some((part) => part.length > 1),
    };
  });
};

export const groupChanges = (
  candidates: ReadonlyArray<Candidate>,
  merges: ReadonlyMap<string, string>,
): Grouping => {
  const settled = settle(candidates, pullRequests(candidates, merges));
  const sets = settled.flatMap(({ changes }) => changes);
  return {
    changes: sets.map((members) => changeOf(members, candidates)),
    by: byOf(
      settled.some(({ hasPullRequest }) => hasPullRequest),
      settled.some(({ widened }) => widened),
    ),
    largest: sets.reduce((most, members) => Math.max(most, members.length), 0),
  };
};
