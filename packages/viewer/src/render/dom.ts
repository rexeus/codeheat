import { splitPath } from "./format.js";

type Child = Node | string;

export const h = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: readonly Child[]
): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
};

export const withFlags = (text: string): (Node | string)[] =>
  text
    .split(/(--[a-z]+)/u)
    .map((part, index) => (index % 2 === 1 ? h("span", "flag", part) : part));

export const byId = <T extends Element>(
  id: string,
  type: abstract new () => T,
): T => {
  const element = document.querySelector(`#${id}`);
  if (!(element instanceof type)) {
    throw new TypeError(`The page has no <${type.name}> with id "${id}".`);
  }
  return element;
};

export type SvgFactory = (
  tag: string,
  attributes?: Readonly<Record<string, string | number>>,
) => SVGElement;

export const svgFactory =
  (root: SVGSVGElement): SvgFactory =>
  (tag, attributes = {}) => {
    const element = document.createElementNS(root.namespaceURI, tag);
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, String(value));
    }
    if (!(element instanceof SVGElement)) {
      throw new TypeError(`<${tag}> is not an SVG element.`);
    }
    return element;
  };

export const pathLabel = (path: string): HTMLElement => {
  const { dir, name } = splitPath(path);
  return h(
    "span",
    "path",
    h("span", "path-dir", dir),
    h("strong", "path-name", name),
  );
};

export const section = (
  title: string,
  ...content: readonly Node[]
): HTMLElement => h("section", "panel-section", h("h3", "", title), ...content);
