import type { Territory } from "../report/territory.js";

export const chainsOf = (
  nodes: ReadonlyArray<Pick<Territory, "id" | "parent">>,
): ((id: string) => ReadonlySet<string>) => {
  const parents = new Map(nodes.map(({ id, parent }) => [id, parent]));
  const known = new Map<string, ReadonlySet<string>>();
  return (id) => {
    const cached = known.get(id);
    if (cached !== undefined) {
      return cached;
    }
    const chain = new Set<string>();
    for (
      let at: string | null | undefined = id;
      at !== null && at !== undefined && !chain.has(at);
      at = parents.get(at)
    ) {
      chain.add(at);
    }
    known.set(id, chain);
    return chain;
  };
};
