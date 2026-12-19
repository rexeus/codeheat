import { byId, svgFactory } from "../render/dom.js";

export type IconName =
  | "flame"
  | "link"
  | "leak"
  | "target"
  | "shield"
  | "scale"
  | "worse"
  | "better"
  | "steady"
  | "hub"
  | "copies"
  | "unit";

export const icon = (name: IconName): SVGElement => {
  const make = svgFactory(byId("icons", SVGSVGElement));
  const svg = make("svg", { class: "icon", "aria-hidden": "true" });
  svg.append(make("use", { href: `#icon-${name}` }));
  return svg;
};
