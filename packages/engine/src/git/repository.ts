import { Effect, FileSystem, Path } from "effect";
import type { ChildProcessSpawner } from "effect/process";

import { GitCommandFailed, NotAGitRepository } from "./git-errors.js";
import type { GitError } from "./git-errors.js";
import { Git } from "./git.js";

const FATAL_EXIT_CODE = 128;
const NOT_A_REPOSITORY = /not a git repository|must be run in a work tree/iu;
const UNRESOLVED_EXIT_CODE = 1;

const notARepository = (
  directory: string,
  failure: GitCommandFailed,
): GitError =>
  failure.exitCode === FATAL_EXIT_CODE && NOT_A_REPOSITORY.test(failure.stderr)
    ? new NotAGitRepository({ path: directory })
    : failure;

export const repositoryRoot = (
  directory: string,
): Effect.Effect<
  string,
  GitError,
  ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem
> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const git = yield* Git;
    const exists = yield* fs
      .exists(directory)
      .pipe(Effect.orElseSucceed(() => false));
    if (!exists) {
      return yield* new NotAGitRepository({ path: directory });
    }
    const output = yield* git
      .text(["rev-parse", "--show-toplevel"])
      .pipe(
        Effect.catchTag("GitCommandFailed", (failure) =>
          Effect.fail(notARepository(directory, failure)),
        ),
      );
    return output.trim();
  }).pipe(Effect.provide(Git.layer(directory)));

export const repositoryScope = (
  root: string,
  cwd: string,
  scope: string,
): Effect.Effect<
  string,
  NotAGitRepository,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const absolute = path.resolve(cwd, scope);
    const resolved = yield* fs
      .realPath(absolute)
      .pipe(Effect.orElseSucceed(() => absolute));
    const relative = path.relative(root, resolved);
    const segments = relative.split(path.sep);
    if (segments[0] === ".." || path.isAbsolute(relative)) {
      return yield* new NotAGitRepository({ path: absolute });
    }
    return relative === "" ? "." : segments.join("/");
  });

export type Head = {
  readonly commit: string;
  readonly committedAt: number;
};

const hasNoCommits: Effect.Effect<boolean, GitError, Git> = Effect.gen(
  function* () {
    const git = yield* Git;
    const output = yield* git
      .text(["rev-parse", "--verify", "--quiet", "HEAD"])
      .pipe(
        Effect.catchTag(
          "GitCommandFailed",
          (failure): Effect.Effect<string, GitCommandFailed> =>
            failure.exitCode === UNRESOLVED_EXIT_CODE
              ? Effect.succeed("")
              : Effect.fail(failure),
        ),
      );
    return output.trim() === "";
  },
);

const HEAD_ARGS = [
  "log",
  "-1",
  "--no-show-signature",
  "--format=%H %ct",
  "HEAD",
];

export const readHead: Effect.Effect<Head | null, GitError, Git> = Effect.gen(
  function* () {
    const git = yield* Git;
    const output = yield* git.text(HEAD_ARGS).pipe(
      Effect.map((text): string | null => text),
      Effect.catchTag("GitCommandFailed", (failure) =>
        hasNoCommits.pipe(
          Effect.flatMap((empty): Effect.Effect<null, GitCommandFailed> =>
            empty ? Effect.succeed(null) : Effect.fail(failure),
          ),
        ),
      ),
    );
    if (output === null) {
      return null;
    }
    const [commit = "", seconds = ""] = output.trim().split(" ");
    if (commit === "" || seconds === "" || !Number.isFinite(Number(seconds))) {
      return yield* new GitCommandFailed({
        args: HEAD_ARGS,
        exitCode: 0,
        stderr: `unexpected output: ${output.slice(0, 200)}`,
      });
    }
    return { commit, committedAt: Number(seconds) };
  },
);

export const readOldestCommitTime: Effect.Effect<number | null, GitError, Git> =
  Effect.gen(function* () {
    const git = yield* Git;
    const args = [
      "log",
      "--max-parents=0",
      "--no-show-signature",
      "--format=%ct",
    ];
    const output = yield* git.text(args);
    const times = output
      .split("\n")
      .filter((line) => line !== "")
      .map(Number);
    if (times.some((time) => !Number.isFinite(time))) {
      return yield* new GitCommandFailed({
        args,
        exitCode: 0,
        stderr: `unexpected output: ${output.slice(0, 200)}`,
      });
    }
    return times.length === 0 ? null : Math.min(...times);
  });

const SHALLOW_FILE_ARGS = ["rev-parse", "--git-path", "shallow"];

export const readShallowBoundary = (
  root: string,
): Effect.Effect<
  ReadonlySet<string> | undefined,
  GitError,
  Git | FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const git = yield* Git;
    const shallow = yield* git.text(["rev-parse", "--is-shallow-repository"]);
    if (shallow.trim() !== "true") {
      return undefined;
    }
    const file = path.resolve(
      root,
      (yield* git.text(SHALLOW_FILE_ARGS)).trim(),
    );
    const content = yield* fs.readFileString(file).pipe(
      Effect.mapError(
        (error) =>
          new GitCommandFailed({
            args: SHALLOW_FILE_ARGS,
            exitCode: -1,
            stderr: error.message,
          }),
      ),
    );
    return new Set(content.split("\n").filter((line) => line !== ""));
  });
