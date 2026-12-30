/**
 * The marks of the ACP registry's agents that ship with oren, drawn as part of
 * the page like every bundled mark: nothing to load, so nothing to wait for or
 * to come up blank. The data is made by scripts/generate-registry-icons.ts.
 */
import { createElement } from "react";

import type { Icon } from "../../components/Icons";
import registryIcons from "./registryIcons.json";

export interface ShippedMark {
  readonly viewBox: string;
  /** The SVG's content, in `currentColor`. */
  readonly body: string;
}

/** `https://cdn.agentclientprotocol.com/registry/v1/latest/<id>.svg` */
const REGISTRY_ICON = /^https:\/\/cdn\.agentclientprotocol\.com\/registry\/[^?#]*\/([^/?#]+)\.svg$/;

const MARKS = new Map(Object.entries(registryIcons as Readonly<Record<string, ShippedMark>>));
const ICONS = new Map<string, Icon>();

/** The mark of a registry agent; undefined for one newer than this oren. One component per agent, so a redraw keeps it. */
export function shippedMark(registryId: string): Icon | undefined {
  const made = ICONS.get(registryId);
  if (made) return made;
  const mark = MARKS.get(registryId);
  if (!mark) return undefined;
  const ShippedIcon: Icon = (props) =>
    createElement("svg", { ...props, viewBox: mark.viewBox, dangerouslySetInnerHTML: { __html: mark.body } });
  ICONS.set(registryId, ShippedIcon);
  return ShippedIcon;
}

/** The same, by the icon URL the registry gives. */
export function shippedMarkFor(url: string): Icon | undefined {
  const id = REGISTRY_ICON.exec(url)?.[1];
  return id === undefined ? undefined : shippedMark(id);
}
