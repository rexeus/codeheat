import { Predicate } from "effect";

import {
  isImportMeta,
  isMember,
  isNamed,
  isUrlOfImportMeta,
  plainString,
  requiredModule,
  walk,
} from "./ast-nodes.js";
import type { Node } from "./ast-nodes.js";
import { handedOn } from "./typescript-exports.js";

const isExportHelper = (callee: unknown): boolean => {
  const name = Predicate.isObject(callee)
    ? (callee["property"] ?? callee)
    : undefined;
  return (
    Predicate.isObject(name) &&
    (name["name"] === "__exportStar" || name["name"] === "__export")
  );
};

const exportedByCall = (node: Node): ReadonlyArray<unknown> => {
  const args: ReadonlyArray<unknown> = Array.isArray(node["arguments"])
    ? (node["arguments"] as ReadonlyArray<unknown>)
    : [];
  if (node["type"] !== "CallExpression") {
    return [];
  }
  if (isMember(node["callee"], "Object", "assign")) {
    return isExportsObject(args[0]) ? args.slice(1) : [];
  }
  return isExportHelper(node["callee"])
    ? args.filter((argument) => !isExportsObject(argument))
    : [];
};

export type AstModules = {
  readonly specifiers: ReadonlyArray<string>;
  readonly computed: boolean;
  readonly handedOn: ReadonlyArray<string>;
};

type Finding = { readonly specifier: string } | { readonly computed: true };

const isBundlerLoader = (callee: unknown): boolean =>
  isMember(callee, "require", "context") ||
  (Predicate.isObject(callee) &&
    callee["type"] === "MemberExpression" &&
    isImportMeta(callee["object"]) &&
    Predicate.isObject(callee["property"]) &&
    String(callee["property"]["name"]).startsWith("glob"));

const isExportsObject = (node: unknown): boolean =>
  isNamed(node, "Identifier", "exports") || isMember(node, "module", "exports");

const isExportsAssignment = (node: Node): boolean => {
  const target = node["left"];
  return (
    node["type"] === "AssignmentExpression" &&
    (isExportsObject(target) ||
      (Predicate.isObject(target) &&
        target["type"] === "MemberExpression" &&
        isExportsObject(target["object"])))
  );
};

const moduleFinding = (module: string | undefined): Finding =>
  module === undefined ? { computed: true } : { specifier: module };

const findingOf = (node: Node): Finding | undefined => {
  const args = node["arguments"];
  const first: unknown = Array.isArray(args) ? args[0] : undefined;
  const reference = node["moduleReference"];
  if (node["type"] === "CallExpression") {
    if (isBundlerLoader(node["callee"])) {
      return { computed: true };
    }
    return isNamed(node["callee"], "Identifier", "require")
      ? moduleFinding(requiredModule(node))
      : undefined;
  }
  if (isUrlOfImportMeta(node)) {
    return moduleFinding(plainString(first));
  }
  if (
    node["type"] === "TSImportEqualsDeclaration" &&
    Predicate.isObject(reference) &&
    reference["type"] === "TSExternalModuleReference"
  ) {
    return moduleFinding(plainString(reference["expression"]));
  }
  return node["type"] === "TSImportType"
    ? moduleFinding(plainString(node["source"]))
    : undefined;
};

export const modulesInAst = (
  program: unknown,
  imported: ReadonlyMap<string, string>,
): AstModules => {
  const specifiers: Array<string> = [];
  const assigned: Array<unknown> = [];
  let computed = false;
  walk(program, (node) => {
    const finding = findingOf(node);
    if (finding !== undefined && "specifier" in finding) {
      specifiers.push(finding.specifier);
    } else if (finding !== undefined) {
      computed = true;
    }
    if (isExportsAssignment(node)) {
      assigned.push(node["right"]);
    }
    assigned.push(...exportedByCall(node));
  });
  const body: unknown = Predicate.isObject(program) ? program["body"] : [];
  return {
    specifiers,
    computed,
    handedOn: handedOn(Array.isArray(body) ? body : [], imported, assigned),
  };
};

const definesExport = (node: Node): boolean => {
  const args = node["arguments"];
  return (
    node["type"] === "CallExpression" &&
    isMember(node["callee"], "Object", "defineProperty") &&
    Array.isArray(args) &&
    isExportsObject(args[0])
  );
};

export const exportsOutsideRecord = (program: unknown): boolean => {
  let found = false;
  walk(
    program,
    (node) => {
      found =
        found ||
        node["type"] === "TSExportAssignment" ||
        isExportsAssignment(node) ||
        definesExport(node) ||
        exportedByCall(node).length > 0;
    },
    () => !found,
  );
  return found;
};
