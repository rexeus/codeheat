import { describe, expect, it } from "vitest";

import { rankInput as input, territories } from "../testing/rank-input.js";
import { rankEntryPoints } from "./rank-entry-points.js";

const reach = (territory: string) => ({
  territory,
  sharedChanges: 8,
  share: 0.2,
});

const mirrored = () => {
  const base = territories();
  return {
    ...base,
    nodes: base.nodes.map((node) =>
      node.id === "a" || node.id === "b"
        ? Object.assign({}, node, {
            fit: node.fit && {
              ...node.fit,
              partner: reach(node.id === "a" ? "b" : "a"),
            },
          })
        : node,
    ),
  };
};

const unit = (weakestShare: number) => ({
  modules: ["a", "b", "c"],
  sharedCommits: 10,
  weakestShare,
  reason: "",
});

const summary = (entries: ReturnType<typeof rankEntryPoints>) =>
  entries.map(({ kind, territories: ids, findings }) => [
    kind,
    ids,
    findings.map(({ territories: of }) => of.join("+")),
  ]);

describe("rankEntryPoints tells one story once", () => {
  it("lists two territories that leak into each other as one entry, scored as both", () => {
    const ranked = rankEntryPoints(input({ territories: mirrored() }));

    expect(
      ranked.map(({ kind, territories: ids, score }) => [kind, ids, score]),
    ).toStrictEqual([
      ["boundary", ["a", "b"], 0.2833],
      ["boundary", ["c"], 0.1167],
      ["boundary", ["d"], 0.1],
      ["boundary", ["e"], 0.0833],
      ["boundary", ["f"], 0.0667],
    ]);
    expect(summary(ranked)[0]).toStrictEqual([
      "boundary",
      ["a", "b"],
      ["a+b", "a", "b"],
    ]);
  });

  it("makes the boundaries of the members of a higher ranked clique findings of the clique", () => {
    const ranked = rankEntryPoints(
      input({ territories: mirrored(), cliques: [unit(0.8)] }),
    );

    expect(summary(ranked).slice(0, 2)).toStrictEqual([
      ["clique", ["a", "b", "c"], ["a+b+c", "a+b", "a", "b", "c"]],
      ["boundary", ["d"], ["d"]],
    ]);
  });

  it("makes the clique a finding of the boundary that outranks it", () => {
    const ranked = rankEntryPoints(
      input({ territories: mirrored(), cliques: [unit(0.3)] }),
    );

    expect(summary(ranked).slice(0, 3)).toStrictEqual([
      ["boundary", ["a", "b"], ["a+b", "a", "b", "a+b+c"]],
      ["boundary", ["c"], ["c"]],
      ["boundary", ["d"], ["d"]],
    ]);
  });
  it("keeps a larger clique as its own entry beside the boundary that outranks it", () => {
    const ranked = rankEntryPoints(
      input({
        territories: mirrored(),
        cliques: [{ ...unit(0.3), modules: ["a", "b", "c", "d"] }],
      }),
    );

    expect(summary(ranked).slice(0, 3)).toStrictEqual([
      ["boundary", ["a", "b"], ["a+b", "a", "b"]],
      ["clique", ["a", "b", "c", "d"], ["a+b+c+d", "c", "d"]],
      ["boundary", ["e"], ["e"]],
    ]);
  });
});
