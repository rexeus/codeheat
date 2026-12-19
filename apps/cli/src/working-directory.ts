import { Context } from "effect";

export const WorkingDirectory = Context.Reference<string>(
  "codeheat/WorkingDirectory",
  { defaultValue: () => process.cwd() },
);
