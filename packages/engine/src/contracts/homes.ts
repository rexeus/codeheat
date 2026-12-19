import type { ModuleRef } from "../modules/detect.js";

const parentOf = (path: string): string => {
  const cut = path.lastIndexOf("/");
  return cut === -1 ? "." : path.slice(0, cut);
};

const directoriesAbove = (path: string): ReadonlyArray<string> => {
  const parts = path.split("/").slice(0, -1);
  return [".", ...parts.map((_, index) => parts.slice(0, index + 1).join("/"))];
};

const enclosingModule = (
  directory: string,
  byPath: ReadonlyMap<string, ModuleRef>,
): ModuleRef | undefined => {
  for (let current = directory; current !== "."; current = parentOf(current)) {
    const module = byPath.get(current);
    if (module !== undefined) {
      return module;
    }
  }
  return directory === "." ? byPath.get(".") : undefined;
};

export const contractHomes = (
  contracts: ReadonlyArray<string>,
  modules: ReadonlyMap<string, ModuleRef>,
): ReadonlyMap<string, ModuleRef> => {
  if (contracts.length === 0) {
    return new Map();
  }
  const byPath = new Map([...modules.values()].map((ref) => [ref.path, ref]));
  const codeDirectories = new Set(
    [...modules.keys()].flatMap((file) => directoriesAbove(file)),
  );
  return new Map(
    contracts.map((contract) => {
      const module = enclosingModule(parentOf(contract), byPath);
      const directory =
        directoriesAbove(contract).find(
          (candidate) => !codeDirectories.has(candidate),
        ) ?? parentOf(contract);
      return [contract, module ?? { path: directory, kind: "directory" }];
    }),
  );
};
