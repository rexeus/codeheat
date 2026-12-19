import { MIN_SHARED_COMMITS } from "../coupling/coupling.js";
import type { PropagationCost } from "../report/change-radius.js";
import { roundReported } from "../report/precision.js";
import type { Coupling } from "../report/report.js";

export const PROPAGATION_DEPTH = 3;

export type ReachFile = {
  readonly path: string;
  readonly changes: number;
  readonly test: boolean;
};

const adjacencyOf = (
  index: ReadonlyMap<string, number>,
  couplings: ReadonlyArray<Coupling>,
): ReadonlyArray<ReadonlyArray<number>> => {
  const adjacent = Array.from(index, () => new Array<number>());
  for (const { a, b } of couplings) {
    const from = index.get(a);
    const to = index.get(b);
    if (from !== undefined && to !== undefined) {
      adjacent[from]?.push(to);
      adjacent[to]?.push(from);
    }
  }
  return adjacent;
};

const expand = (
  frontier: ReadonlyArray<number>,
  adjacent: ReadonlyArray<ReadonlyArray<number>>,
  visited: Int32Array,
  start: number,
): Array<number> => {
  const next: Array<number> = [];
  for (const file of frontier) {
    for (const neighbor of adjacent[file] ?? []) {
      if (visited[neighbor] !== start) {
        visited[neighbor] = start;
        next.push(neighbor);
      }
    }
  }
  return next;
};

const reachFrom = (
  start: number,
  adjacent: ReadonlyArray<ReadonlyArray<number>>,
  depth: number,
  visited: Int32Array,
): number => {
  visited[start] = start;
  let frontier = [start];
  let reached = 0;
  for (let hop = 0; hop < depth && frontier.length > 0; hop += 1) {
    frontier = expand(frontier, adjacent, visited, start);
    reached += frontier.length;
  }
  return reached;
};

export const propagationCost = (
  files: Iterable<ReachFile>,
  couplings: ReadonlyArray<Coupling>,
  depth: number = PROPAGATION_DEPTH,
): PropagationCost | null => {
  const index = new Map<string, number>();
  for (const { path, changes, test } of files) {
    if (!test && changes >= MIN_SHARED_COMMITS) {
      index.set(path, index.size);
    }
  }
  if (index.size < 2) {
    return null;
  }
  const adjacent = adjacencyOf(index, couplings);
  const visited = new Int32Array(index.size).fill(-1);
  let shares = 0;
  for (let start = 0; start < index.size; start += 1) {
    shares += reachFrom(start, adjacent, depth, visited) / (index.size - 1);
  }
  return { cost: roundReported(shares / index.size), files: index.size };
};
