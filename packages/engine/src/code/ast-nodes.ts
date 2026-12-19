import { Predicate } from "effect";

export type Node = { readonly [key: PropertyKey]: unknown };

export const plainString = (node: unknown): string | undefined => {
  if (!Predicate.isObject(node)) {
    return undefined;
  }
  if (node["type"] === "Literal" && typeof node["value"] === "string") {
    return node["value"];
  }
  const { quasis, expressions } = node;
  const first: unknown = Array.isArray(quasis) ? quasis[0] : undefined;
  if (
    node["type"] !== "TemplateLiteral" ||
    !Array.isArray(expressions) ||
    expressions.length > 0 ||
    !Predicate.isObject(first) ||
    !Predicate.isObject(first["value"])
  ) {
    return undefined;
  }
  const cooked = first["value"]["cooked"];
  return typeof cooked === "string" ? cooked : undefined;
};

export const isNamed = (node: unknown, type: string, name: string): boolean =>
  Predicate.isObject(node) && node["type"] === type && node["name"] === name;

export const isMember = (
  node: unknown,
  object: string,
  property: string,
): boolean =>
  Predicate.isObject(node) &&
  node["type"] === "MemberExpression" &&
  isNamed(node["object"], "Identifier", object) &&
  isNamed(node["property"], "Identifier", property);

export const requiredModule = (node: unknown): string | undefined => {
  if (
    !Predicate.isObject(node) ||
    node["type"] !== "CallExpression" ||
    !isNamed(node["callee"], "Identifier", "require")
  ) {
    return undefined;
  }
  const args = node["arguments"];
  return Array.isArray(args) ? plainString(args[0]) : undefined;
};

export const isImportMeta = (node: unknown): boolean =>
  Predicate.isObject(node) &&
  node["type"] === "MetaProperty" &&
  isNamed(node["meta"], "Identifier", "import");

export const isUrlOfImportMeta = (node: Node): boolean => {
  const args = node["arguments"];
  return (
    node["type"] === "NewExpression" &&
    isNamed(node["callee"], "Identifier", "URL") &&
    Array.isArray(args) &&
    Predicate.isObject(args[1]) &&
    args[1]["type"] === "MemberExpression" &&
    isImportMeta(args[1]["object"])
  );
};

export const walk = (
  root: unknown,
  visit: (node: Node) => void,
  descend: (node: Node) => boolean = () => true,
): void => {
  const pending: Array<unknown> = [root];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (Array.isArray(node)) {
      for (const element of node as ReadonlyArray<unknown>) {
        pending.push(element);
      }
    } else if (Predicate.isObject(node)) {
      visit(node);
      for (const child of descend(node) ? Object.values(node) : []) {
        pending.push(child);
      }
    }
  }
};
