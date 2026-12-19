import { Console, Effect } from "effect";
import type { Stdio } from "effect";

import { renderJson } from "./json.js";
import { makeStyle, shouldUseColor } from "./terminal/style.js";
import type { Style } from "./terminal/style.js";

export const printResult = <A>(
  value: A,
  json: boolean,
  render: (value: A, style: Style) => string,
): Effect.Effect<void, never, Stdio.Stdio> =>
  json
    ? Console.log(renderJson(value))
    : shouldUseColor.pipe(
        Effect.flatMap((color) => Console.log(render(value, makeStyle(color)))),
      );
