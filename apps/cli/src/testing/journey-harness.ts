import { NodeServices } from "@effect/platform-node";
import {
  ConfigProvider,
  Console,
  Effect,
  Layer,
  Runtime,
  Stdio,
  identity,
} from "effect";

import { runCli } from "../cli.js";
import { LanguageAdapters } from "../languages/language-adapters.js";
import { WorkingDirectory } from "../working-directory.js";

export type JourneyOptions = {
  readonly args: ReadonlyArray<string>;
  readonly cwd?: string;
  readonly env?: Record<string, string>;
  readonly stdoutIsTerminal?: boolean;
  readonly languageAdapters?: typeof LanguageAdapters.Service;
};

export type JourneyResult = {
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number;
};

export const journey = (
  options: JourneyOptions,
): Effect.Effect<JourneyResult> =>
  Effect.gen(function* () {
    const stdout: Array<string> = [];
    const stderr: Array<string> = [];
    const captured: Console.Console = {
      ...globalThis.console,
      log: (...values) => {
        stdout.push(values.map(String).join(" "));
      },
      error: (...values) => {
        stderr.push(values.map(String).join(" "));
      },
    };
    const environment = Layer.mergeAll(
      NodeServices.layer,
      Stdio.layerTest({
        stdoutIsTerminal: Effect.succeed(options.stdoutIsTerminal ?? false),
      }),
      Layer.succeed(
        ConfigProvider.ConfigProvider,
        ConfigProvider.fromEnvRecord(options.env ?? {}),
      ),
    );
    const exit = yield* runCli(options.args).pipe(
      Effect.provideService(Console.Console, captured),
      Effect.provideService(WorkingDirectory, options.cwd ?? process.cwd()),
      options.languageAdapters === undefined
        ? identity
        : Effect.provideService(LanguageAdapters, options.languageAdapters),
      Effect.provide(environment),
      Effect.exit,
    );
    let exitCode = 0;
    Runtime.defaultTeardown(exit, (code) => {
      exitCode = code;
    });
    return { stdout: stdout.join("\n"), stderr: stderr.join("\n"), exitCode };
  });
