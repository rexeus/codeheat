const CONTRACT_EXTENSIONS: ReadonlySet<string> = new Set([
  "tsp",
  "proto",
  "graphql",
  "gql",
  "avsc",
  "thrift",
  "smithy",
]);

const JSON_SCHEMA_NAME = /\.schema\.json$/iu;

const API_DESCRIPTION_NAME =
  /^(?:openapi|asyncapi|swagger)\.(?:.+\.)?(?:ya?ml|json)$/iu;

const extensionOf = (name: string): string => {
  const extensionStart = name.lastIndexOf(".");
  return extensionStart > 0 ? name.slice(extensionStart + 1).toLowerCase() : "";
};

export const isContractFile = (path: string): boolean => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  return (
    CONTRACT_EXTENSIONS.has(extensionOf(name)) ||
    JSON_SCHEMA_NAME.test(name) ||
    API_DESCRIPTION_NAME.test(name)
  );
};
