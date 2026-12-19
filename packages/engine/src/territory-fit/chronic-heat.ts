import { roundReported } from "../report/precision.js";
import type { FileStats } from "../report/report.js";
import type { TerritoryFit } from "../report/territory-fit.js";
import type { Territory } from "../report/territory.js";

export type ChronicHeat = Pick<
  TerritoryFit,
  "chronicFiles" | "acuteFiles" | "chronicShare"
>;

type Tally = {
  chronic: number;
  acute: number;
  heat: number;
  chronicHeat: number;
};

export const chronicHeat = (
  nodes: ReadonlyArray<Pick<Territory, "id" | "parent">>,
  files: ReadonlyArray<
    Pick<FileStats, "territory" | "test" | "heat" | "changes" | "loc"> & {
      readonly complexity: Pick<FileStats["complexity"], "total">;
    }
  >,
): ReadonlyMap<string, ChronicHeat> => {
  const parents = new Map(nodes.map(({ id, parent }) => [id, parent]));
  const tallies = new Map<string, Tally>();
  for (const file of files) {
    if (file.test) {
      continue;
    }
    const heat = file.changes * (file.loc + file.complexity.total);
    for (
      let id: string | null | undefined = file.territory;
      id !== null && id !== undefined;
      id = parents.get(id)
    ) {
      const own = tallies.get(id) ?? {
        chronic: 0,
        acute: 0,
        heat: 0,
        chronicHeat: 0,
      };
      own.heat += heat;
      own.chronic += file.heat?.kind === "chronic" ? 1 : 0;
      own.acute += file.heat?.kind === "acute" ? 1 : 0;
      own.chronicHeat += file.heat?.kind === "chronic" ? heat : 0;
      tallies.set(id, own);
    }
  }
  return new Map(
    [...tallies].map(([id, own]) => [
      id,
      {
        chronicFiles: own.chronic,
        acuteFiles: own.acute,
        chronicShare: roundReported(
          own.heat === 0 ? 0 : own.chronicHeat / own.heat,
        ),
      },
    ]),
  );
};
