/**
 * Text edited where it shows, on the canvas, as Puck edits fields marked
 * `contentEditable`: the plugin has none of the blocks' code, so it can't
 * tell where a block puts a field's text. Instead the block is drawn with a
 * marker in place of each such field's value, and the marker, wherever it
 * comes out in the drawn HTML, becomes the element the text is edited in. A
 * block that changes its text before showing it (cutting it short, say) loses
 * the marker, and that field is edited in the sidebar only.
 */
import type { Field } from "./fields.js";
import { cleanRichText, hasControlCharacter, isSafeAddress, normalizedAddress } from "./rich-text.js";

/** The field types that can be edited in place. */
const IN_PLACE_TYPES = new Set(["text", "textarea", "richtext"]);

/** A field edited in place: its name, and whether it's one line, several, or rich text. */
export interface InPlaceField {
  name: string;
  type: "text" | "textarea" | "richtext";
  label: string;
}

/** The block's fields marked `contentEditable`, which Puck edits in place too. */
export function inPlaceFields(fields: Record<string, unknown>): InPlaceField[] {
  return (Object.entries(fields) as [string, Field & { contentEditable?: boolean }][])
    .filter(([, field]) => field.contentEditable === true && IN_PLACE_TYPES.has(field.type))
    .map(([name, field]) => ({ name, type: field.type as InPlaceField["type"], label: field.label ?? name }));
}

/** Made up anew each time the plugin loads, so no page can hold one already. */
const NONCE = Math.random().toString(36).slice(2, 10);

/** The marker drawn in place of a field's value: letters and digits only, which no renderer escapes or splits. */
export function marker(index: number): string {
  return `gfinplace${index}x${NONCE}`;
}

/** The block's props as they're drawn, with each field edited in place as its marker. */
export function withMarkers(props: Record<string, unknown>, fields: readonly InPlaceField[]): Record<string, unknown> {
  const drawn = { ...props };
  fields.forEach((field, index) => {
    if (props[field.name] === undefined || typeof props[field.name] === "string") drawn[field.name] = marker(index);
  });
  return drawn;
}

/** A field's value as plain text, for attributes, where the drawing put it in one. */
export function plainText(field: InPlaceField, value: unknown, doc: Document): string {
  const text = typeof value === "string" ? value : "";
  if (field.type !== "richtext") return text;
  const template = doc.createElement("template");
  template.innerHTML = text;
  return template.content.textContent ?? "";
}

/** Attributes a field's text never goes into: event handlers, styles and frames' pages, which would run or load it. */
function runsText(name: string): boolean {
  return /^on/.test(name) || name === "style" || name === "srcdoc";
}

/** Attributes that hold an address, which takes a field's text only where it makes one a page may have. */
const ADDRESS_ATTRIBUTES = new Set([
  "href",
  "xlink:href",
  "src",
  "srcset",
  "imagesrcset",
  "action",
  "formaction",
  "poster",
  "data",
  "cite",
  "background",
  "ping",
]);

/** Elements whose text browsers don't read as the page's: styles, scripts, and ones whose text is their own. */
const RAW_TEXT = new Set(["style", "script", "title", "textarea", "noscript", "iframe", "noembed", "noframes", "xmp", "template"]);

/**
 * An address with no scheme of its own (`images/a.png`, `?page=2`), which the
 * page's address is the start of, so it can't run anything. Browsers read `\`
 * as `/`, so one starting with either is left to `isSafeAddress()`.
 */
function isRelativeAddress(address: string): boolean {
  const trimmed = normalizedAddress(address);
  if (/^[\\/]/.test(trimmed) || hasControlCharacter(trimmed)) return false;
  const end = trimmed.search(/[/?#\\]/);
  return !(end === -1 ? trimmed : trimmed.slice(0, end)).includes(":");
}

/** Whether an address may stay in an attribute: one a page may have, or one with no scheme of its own. */
function keptAddress(address: string): boolean {
  return isSafeAddress(address) || isRelativeAddress(address);
}

/** HTML's ASCII whitespace, which separates a `srcset` candidate's address from its descriptors. */
const isSpace = (char: string) => char === " " || char === "\t" || char === "\n" || char === "\f" || char === "\r";

/**
 * A `srcset` with only the candidates whose address may stay, each with its
 * width or density as written. It's read as HTML reads it, in one pass: an
 * address runs to the next whitespace, commas included, less any commas it
 * ends with; its descriptors run to the next comma outside brackets. A link's
 * `imagesrcset` is read the same way.
 */
function srcsetWithKeptAddresses(srcset: string): string {
  const kept: string[] = [];
  let at = 0;
  while (at < srcset.length) {
    while (at < srcset.length && (isSpace(srcset.charAt(at)) || srcset.charAt(at) === ",")) at += 1;
    if (at >= srcset.length) break;
    const start = at;
    while (at < srcset.length && !isSpace(srcset.charAt(at))) at += 1;
    let url = srcset.slice(start, at);
    let descriptors = "";
    if (url.endsWith(",")) {
      // Commas ending the address end the candidate too, with no descriptors.
      url = url.replace(/,+$/, "");
    } else {
      const from = at;
      // Inside brackets a comma is the descriptors' own, as HTML reads them; the first `)` ends the brackets,
      // however many `(` came before, so the next comma ends the candidate.
      let inParens = false;
      while (at < srcset.length && (srcset.charAt(at) !== "," || inParens)) {
        if (srcset.charAt(at) === "(") inParens = true;
        else if (srcset.charAt(at) === ")") inParens = false;
        at += 1;
      }
      descriptors = srcset.slice(from, at).trimEnd();
    }
    if (url && keptAddress(url)) kept.push(`${normalizedAddress(url)}${descriptors}`);
  }
  return kept.join(", ");
}

/** A field's marker in the drawn HTML, and the text it stands for. */
export interface Fill {
  marker: string;
  text: string;
}

/**
 * An attribute's value with each field's text where the drawing put its
 * marker: the block filtered its addresses while the markers stood in for the
 * text, so an address is checked again once all the text is in it, and left
 * empty where it isn't one a page may have, such as `javascript:`, and what
 * runs or styles the page never takes the text at all.
 */
export function attributeWithText(name: string, value: string, fills: readonly Fill[]): string {
  const lower = name.toLowerCase();
  const runs = runsText(lower);
  let filled = value;
  for (const { marker, text } of fills) filled = filled.split(marker).join(runs ? "" : text);
  if (runs || !ADDRESS_ATTRIBUTES.has(lower)) return filled;
  if (lower === "srcset" || lower === "imagesrcset") return srcsetWithKeptAddresses(filled);
  return keptAddress(filled) ? normalizedAddress(filled) : "";
}

/** The element a marker could be edited in, where it's all its text node holds: its parent, while it holds nothing else, but never `root`. */
function wholeElement(node: Text, marker: string, root: Element): Element | null {
  let element = node.parentElement;
  if (!element || element === root || node.data.trim() !== marker) return null;
  if (onlyChild(element, node)) {
    // As high as it goes while each holds only the one before, so rich text replaces every wrapper around it.
    while (element.parentElement && element.parentElement !== root && onlyChild(element.parentElement, element)) {
      element = element.parentElement;
    }
    return element;
  }
  return null;
}

/** Whether `child` is all `parent` holds, apart from spaces. */
function onlyChild(parent: Element, child: Node): boolean {
  return [...parent.childNodes].every(
    (node) => node === child || (node.nodeType === 3 && (node as Text).data.trim() === ""),
  );
}

/**
 * Finds each field's marker in the drawn HTML under `root` and makes the
 * first of each the element its text is edited in, with the value in it:
 * attributes the marker went into, and any other copies of it, get the value
 * as plain text. Returns the elements, by field.
 */
export function placeInPlace(
  root: Element,
  fields: readonly InPlaceField[],
  values: Record<string, unknown>,
): Map<string, HTMLElement> {
  const doc = root.ownerDocument;
  const markers = fields.map((field, index) => ({ field, marker: marker(index), text: plainText(field, values[field.name], doc) }));
  const placed = new Map<string, HTMLElement>();
  if (markers.length === 0) return placed;

  for (const element of root.querySelectorAll("*")) {
    for (const attribute of [...element.attributes]) {
      const fills = markers.filter(({ marker }) => attribute.value.includes(marker));
      if (fills.length > 0) element.setAttribute(attribute.name, attributeWithText(attribute.name, attribute.value, fills));
    }
  }

  const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  const texts: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node as Text);
  for (const node of texts) {
    // What runs or styles the page, or that browsers read as text of its own, never takes the text: markers there
    // are taken out, as an attribute that runs takes nothing (`attributeWithText()`).
    if (RAW_TEXT.has(node.parentElement?.tagName.toLowerCase() ?? "")) {
      for (const { marker } of markers) node.data = node.data.split(marker).join("");
      continue;
    }
    for (const { field, marker, text } of markers) {
      if (!node.data.includes(marker)) continue;
      const whole = placed.has(field.name) ? null : wholeElement(node, marker, root);
      if (whole) {
        placed.set(field.name, editable(whole as HTMLElement, field, values[field.name]));
        break;
      }
      if (placed.has(field.name) || field.type === "richtext") {
        // A copy of the text, or rich text that shares its element with other words: shown, not edited here.
        node.data = node.data.split(marker).join(text);
        continue;
      }
      // One line or several among other words: edited in an element of its own, in the same place.
      const [before, ...rest] = node.data.split(marker);
      const span = doc.createElement("span");
      node.data = before ?? "";
      node.after(span, doc.createTextNode(rest.join(text)));
      placed.set(field.name, editable(span, field, values[field.name]));
      break;
    }
  }
  return placed;
}

/** Makes an element the one a field is edited in. */
function editable(element: HTMLElement, field: InPlaceField, value: unknown): HTMLElement {
  element.setAttribute("contenteditable", field.type === "richtext" ? "true" : "plaintext-only");
  element.setAttribute("data-gf-field", field.name);
  element.setAttribute("data-placeholder", field.label);
  element.setAttribute("aria-label", field.label);
  if (field.type !== "text") element.setAttribute("aria-multiline", "true");
  element.classList.add("gf-in-place", `gf-in-place-${field.type}`);
  writeValue(element, field, value);
  return element;
}

/** What's in an element a field is edited in, as the field keeps it. */
export function readValue(element: HTMLElement, field: InPlaceField): string {
  if (field.type === "richtext") return element.innerHTML;
  const lines: string[] = [];
  const read = (node: Node) => {
    if (node.nodeType === 3) lines.push((node as Text).data);
    else if (node.nodeName === "BR") lines.push("\n");
    else for (const child of node.childNodes) read(child);
  };
  read(element);
  const text = lines.join("");
  // A last line break a browser adds to keep an empty last line open isn't the text's.
  return field.type === "text" ? text.replace(/\n/g, " ") : text.replace(/\n$/, "");
}

/** Puts a field's value in the element it's edited in. */
export function writeValue(element: HTMLElement, field: InPlaceField, value: unknown): void {
  const text = typeof value === "string" ? value : "";
  // Cleaned as typed rich text is, since what's stored may have been written anywhere, such as by a collaborator.
  if (field.type === "richtext") element.innerHTML = cleanRichText(text, element.ownerDocument, { keepEmpty: true });
  else element.textContent = text;
}

/**
 * Elements a drawing never keeps in the editor: what styles, runs, frames, or
 * changes the frame's page rather than the block, and SVG's animations, which
 * can set a link's address to a script's.
 */
const ACTIVE =
  "style, link, meta, base, script, object, embed, iframe, frame, frameset, portal, form, animate, set, animateMotion, animateTransform";

/** Whether an address would run a script where it's followed or loaded: `javascript:` or `vbscript:`, or a `data:` page. */
function runsScript(address: string): boolean {
  const trimmed = normalizedAddress(address).toLowerCase();
  return /^(javascript|vbscript):/.test(trimmed) || (trimmed.startsWith("data:") && !trimmed.startsWith("data:image/"));
}

/**
 * Whether an inline style could do more than style the block: escapes and
 * comments that could spell anything, placing it over the editor
 * (`position: fixed` or `sticky`), and old browsers' scripts in CSS.
 */
function stylesBeyondBlock(style: string): boolean {
  if (/\\|\/\*|expression\s*\(|javascript:|-moz-binding|behavior\s*:/i.test(style)) return true;
  // Any position but the plain keywords that keep it in the canvas, however it's spelled (`var()` included).
  return style.split(";").some((declaration) => {
    const colon = declaration.indexOf(":");
    if (colon < 0 || declaration.slice(0, colon).trim().toLowerCase() !== "position") return false;
    return !CANVAS_POSITIONS.has(declaration.slice(colon + 1).trim().toLowerCase());
  });
}

/** Positions a drawn block may use: unlike fixed and sticky, none of them takes it out of the canvas. */
const CANVAS_POSITIONS = new Set(["static", "relative", "absolute"]);

/**
 * A block's drawing as the editor shows it, cleaned before it's in the page
 * (in a `<template>`'s content, where nothing loads or runs): without
 * elements that would style, run, or frame anything in the editor's own page
 * rather than the block (a `<style>` could restyle Gutenberg's controls),
 * `on…` attributes, frames' own documents (`srcdoc`), addresses that run a
 * script, and inline styles that could place the block over the editor
 * (fixed, sticky, or any position other than a plain keyword that keeps it
 * in the canvas). Gives the places for its slots by slot: the first for each of the
 * block's own slots, never a slot it hasn't. The admin panel
 * takes out places the block's own markup made before drawing its own
 * (`drawBlock()`), which only it can tell apart.
 */
export function cleanDrawn(
  root: Element | DocumentFragment,
  slotElement: string,
  slots: readonly string[],
): Map<string, Element> {
  for (const element of [...root.querySelectorAll(ACTIVE)]) element.remove();
  const elements = [...(root instanceof Element ? [root] : []), ...root.querySelectorAll("*")];
  for (const element of elements) {
    for (const attribute of [...element.attributes]) {
      const name = attribute.name.toLowerCase();
      if (
        name.startsWith("on") ||
        name === "srcdoc" ||
        (ADDRESS_ATTRIBUTES.has(name) && runsScript(attribute.value)) ||
        (name === "style" && stylesBeyondBlock(attribute.value))
      ) {
        element.removeAttribute(attribute.name);
      }
    }
  }
  const places = new Map<string, Element>();
  for (const place of root.querySelectorAll(`${slotElement}[data-slot]`)) {
    const slot = place.getAttribute("data-slot") ?? "";
    if (slots.includes(slot) && !places.has(slot)) places.set(slot, place);
  }
  return places;
}

/**
 * Puts a block's drawing in `element`, cleaned first in a template's content,
 * where nothing it holds loads or runs, so no part of it is in the page before
 * `cleanDrawn()` has taken out what it takes out. Gives its slots' places.
 */
export function drawInto(
  element: Element,
  html: string,
  slotElement: string,
  slots: readonly string[],
): Map<string, Element> {
  const template = element.ownerDocument.createElement("template");
  template.innerHTML = html;
  const places = cleanDrawn(template.content, slotElement, slots);
  element.replaceChildren(template.content);
  return places;
}
