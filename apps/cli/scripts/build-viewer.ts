import { spawnSync } from "node:child_process";

const build = spawnSync(
  "turbo run build --filter=@codeheat/viewer --output-logs=errors-only",
  { shell: true, stdio: ["inherit", 2, "inherit"] },
);

process.exitCode = build.status ?? 1;
