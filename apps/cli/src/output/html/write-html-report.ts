import type { Report } from "@codeheat/engine";
import { renderReportHtml } from "@codeheat/viewer";
import { Console, Effect, FileSystem, Path } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import { escapeForTerminal } from "../escape.js";
import { HtmlWriteFailed } from "./html-write-failed.js";
import { openCommand } from "./open-command.js";

const openInBrowser = (file: string) =>
  Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const { command, args } = openCommand(process.platform, file);
    const handle = yield* spawner.spawn(
      ChildProcess.make(command, args, {
        stdin: "ignore",
        stdout: "ignore",
        stderr: "ignore",
      }),
    );
    yield* Effect.asVoid(handle.unref);
  }).pipe(Effect.scoped, Effect.ignore);

export const writeHtmlReport = (options: {
  readonly report: Report;
  readonly file: string;
  readonly cwd: string;
  readonly open: boolean;
}) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const paths = yield* Path.Path;
    const target = paths.resolve(options.cwd, options.file);
    yield* fs
      .writeFileString(target, renderReportHtml(options.report))
      .pipe(
        Effect.mapError(
          (error) =>
            new HtmlWriteFailed({ path: target, reason: error.message }),
        ),
      );
    yield* Console.error(`codeheat: wrote ${escapeForTerminal(target)}`);
    if (options.open) {
      yield* openInBrowser(target);
    }
  });
