import { Predicate } from "effect";

import type { Node } from "./ast-nodes.js";
import {
  asList,
  bindingNames,
  declarationOf,
  declaratorsOf,
  importEqualsOf,
  topLevelBindings,
} from "./typescript-bindings.js";
import { moduleReferences } from "./typescript-references.js";

const NOT_VALUES = new Set([
  "TSInterfaceDeclaration",
  "TSEnumDeclaration",
  "TSModuleDeclaration",
]);

const typeAliasParts = (declaration: Node): ReadonlyArray<unknown> =>
  declaration["type"] === "TSTypeAliasDeclaration"
    ? [declaration["typeAnnotation"], declaration["typeParameters"]]
    : [];

const nameNode = (name: string): Node => ({ type: "Identifier", name });

const declaredValue = (declaration: unknown): ReadonlyArray<unknown> =>
  Predicate.isObject(declaration) &&
  (declaration["type"] === "FunctionDeclaration" ||
    declaration["type"] === "ClassDeclaration")
    ? [declaration].concat(
        bindingNames(declaration["id"]).map((name) => nameNode(name)),
      )
    : [declaration];

const exportedExpressions = (statement: Node): ReadonlyArray<unknown> => {
  switch (statement["type"]) {
    case "ExportNamedDeclaration": {
      if (statement["source"] !== null && statement["source"] !== undefined) {
        return [];
      }
      const declaration = declarationOf(statement);
      return [
        ...declaratorsOf(statement).flatMap(({ init, id }) =>
          [init].concat(bindingNames(id).map((name) => nameNode(name))),
        ),
        importEqualsOf(statement)?.["moduleReference"],
        ...typeAliasParts(declaration),
        ...(declaration["type"] === "FunctionDeclaration" ||
        declaration["type"] === "ClassDeclaration"
          ? declaredValue(declaration)
          : []),
        ...asList(statement["specifiers"]).map((specifier) =>
          Predicate.isObject(specifier) ? specifier["local"] : undefined,
        ),
      ];
    }
    case "ExportDefaultDeclaration":
      return declaredValue(statement["declaration"]);
    case "TSExportAssignment":
      return [statement["expression"]];
    default:
      return [];
  }
};

export const handedOn = (
  body: ReadonlyArray<unknown>,
  imported: ReadonlyMap<string, string>,
  assigned: ReadonlyArray<unknown>,
): ReadonlyArray<string> => {
  const statements = body.filter((value) => Predicate.isObject(value));
  const bindings = topLevelBindings(statements, imported);
  const roots = [
    ...statements.flatMap((statement) => exportedExpressions(statement)),
    ...assigned,
  ];
  const found = new Set<string>();
  for (const root of roots) {
    if (Predicate.isObject(root) && !NOT_VALUES.has(String(root["type"]))) {
      for (const module of moduleReferences(root, bindings)) {
        found.add(module);
      }
    }
  }
  return [...found];
};
