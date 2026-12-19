import { copyFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const packageRoot = path.resolve(import.meta.dirname, "..");
const repositoryRoot = path.resolve(packageRoot, "../..");
const blobBase = "https://github.com/rexeus/codeheat/blob/main/";

const RELATIVE_LINK = /\]\((?!https?:|#|mailto:)([^)\s]+)\)/gu;

await copyFile(
  path.join(repositoryRoot, "LICENSE"),
  path.join(packageRoot, "LICENSE"),
);

const source = await readFile(path.join(repositoryRoot, "README.md"), "utf8");
const readme = source.replaceAll(
  RELATIVE_LINK,
  (_, target: string) => `](${new URL(target, blobBase).href})`,
);
await writeFile(path.join(packageRoot, "README.md"), readme);
console.log("Wrote LICENSE and README.md for the npm package.");
