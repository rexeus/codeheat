import { execFileSync } from "node:child_process";

/**
 * @param {NodeJS.ProcessEnv} [extra] variables added on top of the cleaned parent environment
 * @returns {NodeJS.ProcessEnv}
 */
export const isolatedGitEnv = (extra = {}) => {
  const localNames = execFileSync("git", ["rev-parse", "--local-env-vars"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter((name) => name !== "");
  const env = { ...process.env, ...extra };
  for (const name of localNames) {
    delete env[name];
  }
  return env;
};
