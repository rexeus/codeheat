import { Option, Schema } from "effect";

import { pomDescription } from "./pom-description.js";
import { tomlDescription } from "./toml-description.js";

const MAX_MANIFEST_TEXT = 65_536;

const DescribedManifest = Schema.Struct({ description: Schema.String });

const packageDescription = (text: string): string | undefined => {
  try {
    const parsed: unknown = JSON.parse(text);
    return Option.getOrUndefined(
      Option.map(
        Schema.decodeUnknownOption(DescribedManifest)(parsed),
        ({ description }) => description,
      ),
    );
  } catch {
    return undefined;
  }
};

export const manifestDescription = (
  name: string,
  text: string,
): string | undefined => {
  if (name === "package.json") {
    return packageDescription(text);
  }
  if (name === "Cargo.toml" || name === "pyproject.toml") {
    return tomlDescription(text.slice(0, MAX_MANIFEST_TEXT));
  }
  return name === "pom.xml"
    ? pomDescription(text.slice(0, MAX_MANIFEST_TEXT))
    : undefined;
};
