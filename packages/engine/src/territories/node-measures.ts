export type TerritoryFile = {
  readonly path: string;
  readonly loc: number;
  readonly complexity: { readonly total: number };
  readonly changes: number;
  readonly test: boolean;
};

export type NodeMeasure = {
  readonly files: number;
  readonly testFiles: number;
  readonly changes: number;
  readonly heat: number;
};

const lineage = (
  index: number,
  parents: ReadonlyArray<number | null>,
): ReadonlyArray<number> => {
  const chain: Array<number> = [];
  for (let at: number | null = index; at !== null; at = parents[at] ?? null) {
    chain.push(at);
  }
  return chain;
};

const nodesHolding = (
  paths: Iterable<string>,
  leafOf: ReadonlyMap<string, number>,
  parents: ReadonlyArray<number | null>,
): ReadonlySet<number> => {
  const held = new Set<number>();
  for (const path of paths) {
    const leaf = leafOf.get(path);
    for (const index of leaf === undefined ? [] : lineage(leaf, parents)) {
      if (held.has(index)) {
        break;
      }
      held.add(index);
    }
  }
  return held;
};

export const NO_MEASURE: NodeMeasure = {
  files: 0,
  testFiles: 0,
  changes: 0,
  heat: 0,
};

type Counting = { -readonly [Key in keyof NodeMeasure]: NodeMeasure[Key] };

const update = (
  measures: ReadonlyArray<Counting>,
  nodes: Iterable<number>,
  change: (measure: Counting) => void,
): void => {
  for (const index of nodes) {
    const measure = measures[index];
    if (measure !== undefined) {
      change(measure);
    }
  }
};

export const measureNodes = (
  parents: ReadonlyArray<number | null>,
  leafOf: ReadonlyMap<string, number>,
  files: ReadonlyArray<TerritoryFile>,
  changes: ReadonlyArray<ReadonlyArray<string>>,
): ReadonlyArray<NodeMeasure> => {
  const measures: Array<Counting> = parents.map(() => ({ ...NO_MEASURE }));
  for (const file of files) {
    update(measures, nodesHolding([file.path], leafOf, parents), (measure) => {
      measure.files += 1;
      measure.testFiles += file.test ? 1 : 0;
      measure.heat += file.changes * (file.loc + file.complexity.total);
    });
  }
  for (const paths of changes) {
    update(measures, nodesHolding(paths, leafOf, parents), (measure) => {
      measure.changes += 1;
    });
  }
  return measures;
};
