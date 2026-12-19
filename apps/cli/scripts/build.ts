import { chmod } from "node:fs/promises";
import path from "node:path";

import { rolldown } from "rolldown";

const packageRoot = path.resolve(import.meta.dirname, "..");
const outfile = path.join(packageRoot, "dist/codeheat.js");

const bundle = await rolldown({
  input: path.join(packageRoot, "src/bin.ts"),
  platform: "node",
  external: ["oxc-parser"],
});
try {
  await bundle.write({ file: outfile, format: "esm", minify: true });
} finally {
  await bundle.close();
}
await chmod(outfile, 0o755);
console.log(`Built ${path.relative(packageRoot, outfile)}.`);
