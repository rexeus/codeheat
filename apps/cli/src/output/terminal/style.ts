import { Config, Effect, Option, Stdio } from "effect";

export type Style = {
  readonly bold: (text: string) => string;
  readonly dim: (text: string) => string;
  readonly heat: (score: number, text: string) => string;
};

const paint = (code: number, text: string): string =>
  `\u001B[${code}m${text}\u001B[0m`;

const heatCode = (score: number): number => {
  if (score >= 0.66) {
    return 31;
  }
  return score >= 0.33 ? 33 : 32;
};

export const makeStyle = (color: boolean): Style =>
  color
    ? {
        bold: (text) => paint(1, text),
        dim: (text) => paint(2, text),
        heat: (score, text) => paint(heatCode(score), text),
      }
    : { bold: (text) => text, dim: (text) => text, heat: (_, text) => text };

export const shouldUseColor: Effect.Effect<boolean, never, Stdio.Stdio> =
  Effect.gen(function* () {
    const stdio = yield* Stdio.Stdio;
    const isTerminal = yield* stdio.stdoutIsTerminal;
    const noColor = yield* Config.String("NO_COLOR").pipe(
      Config.option,
      Effect.orElseSucceed(() => Option.none<string>()),
    );
    return isTerminal && Option.isNone(noColor);
  });
