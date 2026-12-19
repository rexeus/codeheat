import type { EntryPoint } from "../report/entry-point.js";
import type { FileStats } from "../report/report.js";
import type { Territory } from "../report/territory.js";
import { chainsOf } from "./ancestry.js";

const concernedBy = ({ territories, findings }: EntryPoint): string[] => [
  ...territories,
  ...findings.flatMap((finding) => finding.territories),
];

export const entryPointsOfFiles = (
  files: ReadonlyArray<Pick<FileStats, "path" | "territory">>,
  entryPoints: ReadonlyArray<EntryPoint>,
  nodes: ReadonlyArray<Pick<Territory, "id" | "parent">>,
): ReadonlyMap<string, ReadonlyArray<EntryPoint>> => {
  const chainOf = chainsOf(nodes);
  return new Map(
    files.map(({ path, territory }) => [
      path,
      entryPoints.filter((entry) =>
        entry.files.length > 0
          ? entry.files.includes(path)
          : concernedBy(entry).some((id) => chainOf(territory).has(id)),
      ),
    ]),
  );
};
