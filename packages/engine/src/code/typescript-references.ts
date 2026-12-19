import { Predicate } from "effect";

import { isUrlOfImportMeta, plainString, requiredModule } from "./ast-nodes.js";
import type { Node } from "./ast-nodes.js";

const asList = (value: unknown): ReadonlyArray<unknown> =>
  Array.isArray(value) ? (value as ReadonlyArray<unknown>) : [];

const FUNCTIONS = new Set([
  "ArrowFunctionExpression",
  "FunctionExpression",
  "FunctionDeclaration",
]);
const CLASSES = new Set(["ClassExpression", "ClassDeclaration"]);

const KEYED = new Set([
  "Property",
  "PropertyDefinition",
  "MethodDefinition",
  "TSPropertySignature",
  "TSMethodSignature",
]);
const SPELLED: ReadonlyMap<string, ReadonlyArray<string>> = new Map([
  ["JSXMemberExpression", ["property"]],
  ["TSQualifiedName", ["right"]],
  ["TSTypeParameter", ["name"]],
  ["TSMappedType", ["key"]],
  ["MetaProperty", ["meta", "property"]],
  ["JSXAttribute", ["name"]],
  ["LabeledStatement", ["label"]],
  ["BreakStatement", ["label"]],
  ["ContinueStatement", ["label"]],
  ["ClassDeclaration", ["implements"]],
  ["ClassExpression", ["implements"]],
]);

const PARAMETER_LISTS: ReadonlyMap<string, string> = new Map([
  ["TSFunctionType", "params"],
  ["TSConstructorType", "params"],
  ["TSMethodSignature", "params"],
  ["TSCallSignatureDeclaration", "params"],
  ["TSConstructSignatureDeclaration", "params"],
  ["TSIndexSignature", "parameters"],
]);

const isIntrinsicTag = (name: unknown): boolean =>
  Predicate.isObject(name) &&
  name["type"] === "JSXIdentifier" &&
  /^[a-z]/u.test(String(name["name"]));

const spellingOnly = (node: Node): ReadonlyArray<string> => {
  const type = String(node["type"]);
  if (KEYED.has(type)) {
    return node["computed"] === true ? [] : ["key"];
  }
  if (type === "MemberExpression") {
    return node["computed"] === true ? [] : ["property"];
  }
  if (type === "JSXOpeningElement" || type === "JSXClosingElement") {
    return isIntrinsicTag(node["name"]) ? ["name"] : [];
  }
  return SPELLED.get(type) ?? [];
};

const loadedModule = (node: Node): string | undefined => {
  switch (node["type"]) {
    case "ImportExpression":
      return plainString(node["source"]);
    case "TSExternalModuleReference":
      return plainString(node["expression"]);
    case "TSImportType":
      return plainString(node["source"]);
    case "NewExpression": {
      const args = node["arguments"];
      return isUrlOfImportMeta(node) && Array.isArray(args)
        ? plainString(args[0])
        : undefined;
    }
    default:
      return requiredModule(node);
  }
};

type Pending = { readonly node: unknown; readonly nested: boolean };

const runsLater = (node: Node, key: string): boolean =>
  FUNCTIONS.has(String(node["type"])) ||
  (CLASSES.has(String(node["type"])) && key === "body");

const modulesAt = (
  node: Node,
  nested: boolean,
  locals: ReadonlyMap<string, Iterable<string>>,
): ReadonlyArray<string> => {
  const isName =
    node["type"] === "Identifier" || node["type"] === "JSXIdentifier";
  const named =
    !nested && isName && typeof node["name"] === "string"
      ? locals.get(node["name"])
      : undefined;
  return [loadedModule(node), ...(named ?? [])].filter(
    (module) => module !== undefined,
  );
};

const withoutParameterNames = (parameters: unknown): unknown =>
  asList(parameters).map((parameter) =>
    Predicate.isObject(parameter) && parameter["type"] === "Identifier"
      ? parameter["typeAnnotation"]
      : parameter,
  );

const childrenOf = (node: Node, nested: boolean): ReadonlyArray<Pending> => {
  const skipped = spellingOnly(node);
  const parameterList = PARAMETER_LISTS.get(String(node["type"]));
  return Object.entries(node)
    .filter(([key]) => !skipped.includes(key))
    .map(([key, child]) => ({
      node: key === parameterList ? withoutParameterNames(child) : child,
      nested: nested || runsLater(node, key),
    }));
};

export const moduleReferences = (
  root: unknown,
  locals: ReadonlyMap<string, Iterable<string>>,
): ReadonlyArray<string> => {
  const found = new Set<string>();
  const pending: Array<Pending> = [{ node: root, nested: false }];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const { node, nested } = next;
    if (Array.isArray(node)) {
      for (const element of node as ReadonlyArray<unknown>) {
        pending.push({ node: element, nested });
      }
    } else if (Predicate.isObject(node)) {
      for (const module of modulesAt(node, nested, locals)) {
        found.add(module);
      }
      pending.push(...childrenOf(node, nested));
    }
  }
  return [...found];
};
