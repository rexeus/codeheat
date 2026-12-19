export type Graph = ReadonlyMap<string, ReadonlyArray<string>>;

export type PullRequestMerges = ReadonlyMap<string, "branch" | "integration">;

type Branch = {
  readonly tip: string;
  readonly owner: string | undefined;
  readonly integration: boolean;
};

const firstParentLine = (graph: Graph, tip: string): ReadonlyArray<string> => {
  const line = new Set<string>();
  for (
    let commit: string | undefined = tip;
    commit !== undefined && !line.has(commit);
    commit = graph.get(commit)?.[0]
  ) {
    line.add(commit);
  }
  return [...line];
};

const mergedBranches = (
  graph: Graph,
  commit: string,
  kind: "branch" | "integration" | undefined,
  enclosing: string | undefined,
): ReadonlyArray<Branch> =>
  (graph.get(commit) ?? []).slice(1).map((tip, index) => ({
    tip,
    owner: kind === undefined ? enclosing : `${commit}/${index + 1}`,
    integration: kind === "integration",
  }));

const directCommits = (
  graph: Graph,
  { tip }: Branch,
  onLine: ReadonlySet<string>,
  seen: ReadonlySet<string>,
): ReadonlyArray<string> => {
  const commits: Array<string> = [];
  for (
    let commit: string | undefined = tip;
    commit !== undefined &&
    graph.has(commit) &&
    !onLine.has(commit) &&
    !seen.has(commit);
    commit = graph.get(commit)?.[0]
  ) {
    commits.push(commit);
  }
  return commits;
};

type Walk = {
  readonly graph: Graph;
  readonly onLine: ReadonlySet<string>;
  readonly seen: Set<string>;
  readonly mergeOf: Map<string, string>;
  readonly pullRequests: PullRequestMerges;
  readonly squashed: ReadonlySet<string>;
};

const claim = (walk: Walk, branch: Branch): ReadonlyArray<Branch> => {
  const { graph, pullRequests, squashed, seen, mergeOf } = walk;
  const commits = directCommits(graph, branch, walk.onLine, seen);
  const isIntegration =
    branch.integration ||
    commits.some((commit) => pullRequests.has(commit) || squashed.has(commit));
  const owner = isIntegration ? undefined : branch.owner;
  for (const commit of commits) {
    seen.add(commit);
    if (owner !== undefined) {
      mergeOf.set(commit, owner);
    }
  }
  return commits
    .toReversed()
    .flatMap((commit) =>
      mergedBranches(graph, commit, pullRequests.get(commit), owner),
    );
};

export const mergesOf = (
  graph: Graph,
  tip: string,
  pullRequests: PullRequestMerges,
  squashed: ReadonlySet<string>,
): ReadonlyMap<string, string> => {
  const line = firstParentLine(graph, tip);
  const walk: Walk = {
    graph,
    onLine: new Set(line),
    seen: new Set(),
    mergeOf: new Map(),
    pullRequests,
    squashed,
  };
  for (const merge of line.toReversed()) {
    let level = mergedBranches(
      graph,
      merge,
      pullRequests.get(merge),
      undefined,
    );
    while (level.length > 0) {
      level = level.flatMap((branch) => claim(walk, branch));
    }
  }
  return walk.mergeOf;
};
