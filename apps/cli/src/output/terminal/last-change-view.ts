import type { Report } from "@codeheat/engine";

import { day } from "./format.js";

export const lastChangeLines = ({
  window,
}: Pick<Report, "window">): ReadonlyArray<string> =>
  window.realCommits === 0 && window.lastCommitAt !== null
    ? [
        `No counted changes in this window; the newest commit of the repository was on ${day(window.lastCommitAt)}.`,
      ]
    : [];
