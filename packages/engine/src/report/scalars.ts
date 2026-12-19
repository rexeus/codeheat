import { Schema } from "effect";

export const Count = Schema.Natural;
export const UnitInterval = Schema.Finite.check(
  Schema.isBetween({ minimum: 0, maximum: 1 }),
);
export const UnitDelta = Schema.Finite.check(
  Schema.isBetween({ minimum: -1, maximum: 1 }),
);
