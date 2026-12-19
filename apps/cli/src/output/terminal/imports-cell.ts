import type { Coupling } from "@codeheat/engine";

import type { Style } from "./style.js";
import { plain } from "./table.js";
import type { Cell } from "./table.js";

export const importsCell = (
  { imports }: Pick<Coupling, "imports">,
  style: Style,
): Cell =>
  imports === "none"
    ? { text: "hidden", paint: style.bold }
    : plain(imports ?? "-");
