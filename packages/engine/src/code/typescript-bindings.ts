import { Predicate } from "effect";

import { plainString, walk } from "./ast-nodes.js";
import type { Node } from "./ast-nodes.js";
import { moduleReferences } from "./typescript-references.js";

export type Bindings = Map<string, Set<string>>;

export const asList = (value: unknown): ReadonlyArray<unknown> =>
  Array.isArray(value) ? (value as ReadonlyArray<unknown>) : [];

export const bindingNames = (pattern: unknown): ReadonlyArray<string> => {
  if (!Predicate.isObject(pattern)) {
    return [];
  }
  switch (pattern["type"]) {
    case "Identifier":
      return typeof pattern["name"] === "string" ? [pattern["name"]] : [];
    case "ObjectPattern":
      return asList(pattern["properties"]).flatMap((property) =>
        bindingNames(
          Predicate.isObject(property) && property["type"] === "Property"
            ? property["value"]
            : property,
        ),
      );
    case "ArrayPattern":
      return asList(pattern["elements"]).flatMap((element) =>
        bindingNames(element),
      );
    case "RestElement":
      return bindingNames(pattern["argument"]);
    case "AssignmentPattern":
      return bindingNames(pattern["left"]);
    default:
      return [];
  }
};

export const declarationOf = (statement: Node): Node =>
  Predicate.isObject(statement["declaration"])
    ? statement["declaration"]
    : statement;

export const declaratorsOf = (statement: Node): ReadonlyArray<Node> => {
  const declaration = declarationOf(statement);
  return declaration["type"] === "VariableDeclaration"
    ? asList(declaration["declarations"]).filter((value) =>
        Predicate.isObject(value),
      )
    : [];
};

export const importEqualsOf = (statement: Node): Node | undefined => {
  const declaration = declarationOf(statement);
  return declaration["type"] === "TSImportEqualsDeclaration"
    ? declaration
    : undefined;
};

const leftmostName = (reference: unknown): string | undefined => {
  let node = reference;
  while (Predicate.isObject(node) && node["type"] === "TSQualifiedName") {
    node = node["left"];
  }
  return Predicate.isObject(node) && typeof node["name"] === "string"
    ? node["name"]
    : undefined;
};

const importEqualsModules = (
  reference: unknown,
  bindings: Bindings,
): ReadonlyArray<string> => {
  if (!Predicate.isObject(reference)) {
    return [];
  }
  if (reference["type"] === "TSExternalModuleReference") {
    return [plainString(reference["expression"])].filter(
      (module) => module !== undefined,
    );
  }
  return [...(bindings.get(leftmostName(reference) ?? "") ?? [])];
};

const bind = (
  bindings: Bindings,
  names: ReadonlyArray<string>,
  modules: ReadonlyArray<string>,
): void => {
  for (const name of names) {
    const known = bindings.get(name) ?? new Set<string>();
    for (const module of modules) {
      known.add(module);
    }
    if (known.size > 0) {
      bindings.set(name, known);
    }
  }
};

const NOT_TOP_LEVEL = new Set([
  "ArrowFunctionExpression",
  "FunctionExpression",
  "FunctionDeclaration",
  "ClassExpression",
  "ClassDeclaration",
]);

const WRAPPERS = new Set([
  "ParenthesizedExpression",
  "TSAsExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
  "TSSatisfiesExpression",
]);

const targetNames = (target: unknown): ReadonlyArray<string> => {
  let node = target;
  while (
    Predicate.isObject(node) &&
    (WRAPPERS.has(String(node["type"])) || node["type"] === "MemberExpression")
  ) {
    node =
      node["type"] === "MemberExpression" ? node["object"] : node["expression"];
  }
  if (!Predicate.isObject(node)) {
    return [];
  }
  switch (node["type"]) {
    case "Identifier":
      return typeof node["name"] === "string" ? [node["name"]] : [];
    case "ObjectPattern":
      return asList(node["properties"]).flatMap((property) =>
        targetNames(
          Predicate.isObject(property) && property["type"] === "Property"
            ? property["value"]
            : property,
        ),
      );
    case "ArrayPattern":
      return asList(node["elements"]).flatMap((element) =>
        targetNames(element),
      );
    case "RestElement":
      return targetNames(node["argument"]);
    case "AssignmentPattern":
      return targetNames(node["left"]);
    default:
      return [];
  }
};

const bindAssignments = (statement: Node, bindings: Bindings): void => {
  walk(
    statement,
    (node) => {
      if (node["type"] === "AssignmentExpression") {
        bind(
          bindings,
          targetNames(node["left"]),
          moduleReferences(node["right"], bindings),
        );
      }
    },
    (node) => !NOT_TOP_LEVEL.has(String(node["type"])),
  );
};

const hoistFunctions = (
  body: ReadonlyArray<Node>,
  bindings: Bindings,
): void => {
  for (const statement of body) {
    const declaration = declarationOf(statement);
    if (declaration["type"] === "FunctionDeclaration") {
      bind(
        bindings,
        bindingNames(declaration["id"]),
        moduleReferences(declaration, bindings),
      );
    }
  }
};

const bindStatement = (statement: Node, bindings: Bindings): void => {
  const equals = importEqualsOf(statement);
  if (equals !== undefined) {
    bind(
      bindings,
      bindingNames(equals["id"]),
      importEqualsModules(equals["moduleReference"], bindings),
    );
  }
  for (const declarator of declaratorsOf(statement)) {
    bind(
      bindings,
      bindingNames(declarator["id"]),
      moduleReferences(declarator["init"], bindings),
    );
  }
  const declaration = declarationOf(statement);
  if (declaration["type"] === "ClassDeclaration") {
    bind(
      bindings,
      bindingNames(declaration["id"]),
      moduleReferences(declaration, bindings),
    );
  }
};

export const topLevelBindings = (
  body: ReadonlyArray<Node>,
  imported: ReadonlyMap<string, string>,
): Bindings => {
  const bindings: Bindings = new Map(
    [...imported].map(([name, module]) => [name, new Set([module])]),
  );
  hoistFunctions(body, bindings);
  for (const statement of body) {
    bindStatement(statement, bindings);
    bindAssignments(statement, bindings);
  }
  return bindings;
};
