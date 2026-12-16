/**
 * Text edited in place, against the starter's own blocks as Goodfellow draws
 * them: each field marked `contentEditable` comes out of the drawing as an
 * element of its own, wherever the block puts it, holding its value.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { GoodfellowConfig } from "@goodfellow-cms/core";
import { describeSite } from "@goodfellow-cms/react";
import type { ComponentData } from "@puckeditor/core";
import { describe, expect, it } from "vitest";
import {
  attributeWithText,
  cleanDrawn,
  drawInto,
  inPlaceFields,
  placeInPlace,
  readValue,
  withMarkers,
  writeValue,
} from "../src/in-place.js";
import { siteDir } from "../sites.js";
import { siteDrawer } from "./draw.js";

const root = siteDir("starter");
const config = ((await import(join(root, "goodfellow.config.tsx"))) as { default: GoodfellowConfig }).default;
const description = describeSite(config);
const draw = await siteDrawer(config, root);

/** A block drawn with its in-place fields as markers, then placed, as the editor does. */
async function placed(type: string, props: Record<string, unknown>) {
  const fields = inPlaceFields(description.blocks[type]?.fields ?? {});
  const full = { ...description.blocks[type]?.defaultProps, ...props, id: `${type}-1` };
  const html = await draw({ type, props: withMarkers(full, fields) } as ComponentData);
  const element = document.createElement("div");
  element.innerHTML = html;
  return { element, fields, editing: placeInPlace(element, fields, full) };
}


/** The `contain` the editor's stylesheet gives a drawn block: the last in its own rules, without comments. */
function effectiveContain(css: string): string | undefined {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let found: string | undefined;
  for (const rule of bare.matchAll(/(?:^|[}\s])\.gf-block-html\s*\{([^}]*)\}/g)) {
    for (const declaration of (rule[1] ?? "").split(";")) {
      const match = /^\s*contain\s*:\s*(.*?)\s*(?:!important\s*)?$/i.exec(declaration);
      if (match) found = match[1]?.toLowerCase();
    }
  }
  return found;
}
describe("text edited in place", () => {
  it("is the heading itself, holding its text", async () => {
    const { element, editing, fields } = await placed("Heading", { text: "Welcome", level: "h2" });
    const heading = editing.get("text");
    expect(heading?.tagName).toBe("H2");
    expect(heading?.getAttribute("contenteditable")).toBe("plaintext-only");
    expect(heading?.textContent).toBe("Welcome");
    expect(element.innerHTML).not.toMatch(/gfinplace/);
    heading && (heading.textContent = "Welcome back");
    expect(heading && fields[0] && readValue(heading, fields[0])).toBe("Welcome back");
  });

  it("is rich text's whole element, so its paragraphs and lists keep the site's styles", async () => {
    const html = "<p>One <strong>two</strong></p><ul><li>Three</li></ul>";
    const { editing } = await placed("Text", { content: html });
    const text = editing.get("content");
    expect(text?.classList.contains("gf-text")).toBe(true);
    expect(text?.getAttribute("contenteditable")).toBe("true");
    expect(text?.innerHTML).toBe(html);
  });

  it("cleans rich text as it's put in place, whoever wrote it", () => {
    const element = document.createElement("div");
    writeValue(element, { name: "content", type: "richtext", label: "Text" }, '<p>ok</p><img src=x onerror="alert(1)">');
    expect(element.innerHTML).toBe("<p>ok</p>");
  });

  it("is a button's label, inside its link", async () => {
    const { editing } = await placed("Button", { label: "Read more", href: "/about" });
    const label = editing.get("label");
    expect(label?.textContent).toBe("Read more");
    // Goodfellow 0.10 ends links to the site's pages with "/", as its builds serve them.
    expect(label?.closest("a")?.getAttribute("href")).toBe("/about/");
  });

  it("is each of a quote's two parts", async () => {
    const { editing } = await placed("Pullquote", { quote: "Line one\nLine two", citation: "Someone" });
    expect(editing.get("quote")?.textContent).toBe("Line one\nLine two");
    expect(editing.get("citation")?.textContent).toBe("Someone");
  });

  it("shows empty text as what it's for, so it can still be filled in", async () => {
    const { editing } = await placed("Heading", { text: "" });
    expect(editing.get("text")?.textContent).toBe("");
    expect(editing.get("text")?.getAttribute("data-placeholder")).toBe("Text");
  });

  it("puts the value back wherever else the block used the text, such as an attribute", () => {
    const element = document.createElement("div");
    const fields = [{ name: "text", type: "text", label: "Text" }] as const;
    const marker = (withMarkers({ text: "x" }, fields).text as string) ?? "";
    element.innerHTML = `<section aria-label="${marker}"><h2>${marker}</h2><p>About ${marker}.</p></section>`;
    const editing = placeInPlace(element, fields, { text: "Our parish" });
    expect(element.querySelector("section")?.getAttribute("aria-label")).toBe("Our parish");
    expect(editing.get("text")?.tagName).toBe("H2");
    expect(element.querySelector("p")?.textContent).toBe("About Our parish.");
  });

  it("never puts the text where it would run, and puts it in an address only where it makes a safe one", () => {
    const element = document.createElement("div");
    const fields = [{ name: "text", type: "text", label: "Text" }] as const;
    const marker = (withMarkers({ text: "x" }, fields).text as string) ?? "";
    // A block that put its text in these after its own address checks ran on the marker.
    element.innerHTML = `<a href="${marker}" onclick="${marker}" style="${marker}" title="${marker}">${marker}</a><iframe srcdoc="${marker}" src="/pages/${marker}"></iframe>`;
    placeInPlace(element, fields, { text: "javascript:alert(1)" });
    const link = element.querySelector("a");
    expect(link?.getAttribute("href")).toBe("");
    expect(link?.getAttribute("onclick")).toBe("");
    expect(link?.getAttribute("style")).toBe("");
    expect(link?.getAttribute("title")).toBe("javascript:alert(1)");
    expect(element.querySelector("iframe")?.getAttribute("srcdoc")).toBe("");
    // The page's own address with the text in it is still one a page may have.
    expect(element.querySelector("iframe")?.getAttribute("src")).toBe("/pages/javascript:alert(1)");
    expect(attributeWithText("href", marker, [{ marker, text: " https://example.org/\n" }])).toBe("https://example.org/");
    expect(attributeWithText("HREF", marker, [{ marker, text: "\tjavascript:x" }])).toBe("");
    expect(attributeWithText("onmouseover", `a${marker}`, [{ marker, text: "x" }])).toBe("a");
  });

  it("reads an address as browsers do, control characters at its ends included, and puts no text in a style", () => {
    const element = document.createElement("div");
    const fields = [{ name: "text", type: "text", label: "Text" }] as const;
    const marker = (withMarkers({ text: "x" }, fields).text as string) ?? "";
    for (const text of ["\u0001//evil.example/p", "\u001f\\\\evil.example/p", "a\u0000b:x"]) {
      expect(attributeWithText("href", marker, [{ marker, text }]), JSON.stringify(text)).toBe("");
    }
    element.innerHTML = `<style>p::after { content: "${marker}" }</style><p>${marker}</p>`;
    placeInPlace(element, fields, { text: "} body { background: url(https://evil.example/) } p {" });
    expect(element.querySelector("style")?.textContent).toBe('p::after { content: "" }');
  });

  it("shows a drawing without what would style or run in the editor's page, and only its own slots' first places", () => {
    const element = document.createElement("div");
    element.innerHTML = [
      '<style>.components-button { display: none }</style><link rel="stylesheet" href="https://evil.example/a.css">',
      '<img src="/media/a.jpg" onerror="alert(1)" alt=""><iframe srcdoc="<p>x</p>"></iframe><iframe src="javascript:parent.x()"></iframe>',
      '<a id="script" href=" java\tscript:x()">a</a><a id="page" href="/about">b</a><img id="pixel" src="data:image/png;base64,AA==" alt="">',
      '<form action="https://evil.example"><input></form><svg><a><animate attributeName="href" to="javascript:x()"/></a></svg>',
      '<div id="cover" style="position: fixed; inset: 0"></div><div id="spelled" style="posit\\ion: fixed"></div>',
      '<div id="varied" style="--p: fixed; position: var(--p); inset: 0"></div><div id="loud" style="position: FIXED !important"></div>',
      '<div id="placed" style="position: relative; top: 1px"></div>',
      '<div id="styled" style="color: red; padding: 1rem"></div>',
      // Two places for one slot, and one for a slot the block hasn't.
      '<gf-slot data-slot="content" id="first"></gf-slot><gf-slot data-slot="content" id="second"></gf-slot>',
      '<gf-slot data-slot="other"></gf-slot>',
    ].join("");
    const places = cleanDrawn(element, "gf-slot", ["content"]);
    expect(element.querySelector("style, link")).toBeNull();
    expect(element.querySelector("img")?.hasAttribute("onerror")).toBe(false);
    expect(element.querySelector("iframe, form, animate")).toBeNull();
    expect(element.querySelector("#script")?.hasAttribute("href")).toBe(false);
    expect(element.querySelector("#page")?.getAttribute("href")).toBe("/about");
    expect(element.querySelector("#pixel")?.getAttribute("src")).toBe("data:image/png;base64,AA==");
    expect(element.querySelector("#cover")?.hasAttribute("style")).toBe(false);
    expect(element.querySelector("#spelled")?.hasAttribute("style")).toBe(false);
    expect(element.querySelector("#varied")?.hasAttribute("style")).toBe(false);
    expect(element.querySelector("#loud")?.hasAttribute("style")).toBe(false);
    expect(element.querySelector("#placed")?.getAttribute("style")).toBe("position: relative; top: 1px");
    expect(element.querySelector("#styled")?.getAttribute("style")).toBe("color: red; padding: 1rem");
    expect([...places.keys()]).toEqual(["content"]);
    expect(places.get("content")?.id).toBe("first");
  });

  it("places whatever a drawing's classes place from the drawn block, which holds it in its own layout", () => {
    // Classes the site's styles make fixed, such as additional CSS classes, can't be told apart from the rest, so
    // the editor's stylesheet makes the drawn block the containing block and stacking context of all it holds.
    expect(effectiveContain(readFileSync(join(import.meta.dirname, "../src/editor.css"), "utf8"))).toMatch(
      /^(?:strict|content|(?:[a-z-]+\s+)*layout(?:\s+[a-z-]+)*)$/,
    );
    // What it reads: the last `contain` of the block's own rules, comments left out.
    expect(effectiveContain(".gf-block-html { /* contain: layout; */ }")).toBeUndefined();
    expect(effectiveContain(".gf-block-html { contain: layout; contain: none; }")).toBe("none");
    expect(effectiveContain(".gf-block-html { contain: layout; }\n.gf-block-html { contain: none }")).toBe("none");
    expect(effectiveContain(".gf-block-html { contain: layout; }\n.gf-block-html p { contain: none }")).toBe("layout");
  });

  it("draws a block into the page only once its drawing is clean", async () => {
    const element = document.createElement("div");
    document.body.append(element);
    const added: string[] = [];
    const watcher = new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) added.push((node as Element).outerHTML ?? "");
    });
    watcher.observe(element, { childList: true, subtree: true });
    const places = drawInto(
      element,
      '<link rel="stylesheet" href="https://evil.example/a.css"><img src="/media/a.png" onerror="alert(1)"><gf-slot data-slot="content"></gf-slot>',
      "gf-slot",
      ["content"],
    );
    await Promise.resolve();
    watcher.disconnect();
    element.remove();
    expect([...places.keys()]).toEqual(["content"]);
    expect(element.querySelector("link")).toBeNull();
    expect(added.join("")).not.toMatch(/<link|onerror/);
    expect(added.join("")).toContain("<gf-slot");
  });

  it("checks an address once all its fields' text is in it, and keeps addresses with no scheme of their own", () => {
    const fields = [
      { name: "start", type: "text", label: "Start" },
      { name: "rest", type: "text", label: "Rest" },
    ] as const;
    const drawn = withMarkers({ start: "", rest: "" }, fields);
    const element = document.createElement("div");
    // Checked as each marker was replaced, the first link would have been blanked while the second marker was in it.
    element.innerHTML = `<a href="${drawn.start}${drawn.rest}">a</a><img src="images/${drawn.rest}.png" alt=""><a href="?page=${drawn.rest}">b</a>`;
    placeInPlace(element, fields, { start: "", rest: "https://a.example/" });
    const links = element.querySelectorAll("a");
    expect(links[0]?.getAttribute("href")).toBe("https://a.example/");
    expect(element.querySelector("img")?.getAttribute("src")).toBe("images/https://a.example/.png");
    expect(links[1]?.getAttribute("href")).toBe("?page=https://a.example/");

    const unsafe = document.createElement("div");
    unsafe.innerHTML = `<a href="${drawn.start}${drawn.rest}">a</a><img src="${drawn.rest}/a.png" alt="">`;
    placeInPlace(unsafe, fields, { start: "java", rest: "script:alert(1)" });
    expect(unsafe.querySelector("a")?.getAttribute("href")).toBe("");
    expect(unsafe.querySelector("img")?.getAttribute("src")).toBe("");

    expect(attributeWithText("href", "?page=2", [])).toBe("?page=2");
    // A srcset is a list of addresses, each checked on its own, with its width or density kept.
    const marker = "\u{F0000}m\u{F0000}";
    expect(attributeWithText("srcset", `small.png 1x, ${marker} 2x`, [{ marker, text: "https://example.org/large.png" }])).toBe(
      "small.png 1x, https://example.org/large.png 2x",
    );
    expect(attributeWithText("SRCSET", `a.png 640w, ${marker} 1280w, b.png 1920w`, [{ marker, text: "javascript:x" }])).toBe(
      "a.png 640w, b.png 1920w",
    );
    // An address runs to the next whitespace, commas and all, as HTML reads it.
    expect(attributeWithText("srcset", `${marker} 2x`, [{ marker, text: "https://images.example/a,b:c.png" }])).toBe(
      "https://images.example/a,b:c.png 2x",
    );
    expect(attributeWithText("srcset", `a.png,, ${marker} 2x,b.png 3x`, [{ marker, text: "javascript:alert(1)" }])).toBe(
      "a.png, b.png 3x",
    );
    expect(attributeWithText("srcset", "a.png (x, y) 1x, b.png 2x", [])).toBe("a.png (x, y) 1x, b.png 2x");
    // The first ")" ends the brackets, as HTML reads them, so the comma after it starts the next candidate.
    const gif = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
    expect(attributeWithText("srcset", `${marker} 2x`, [{ marker, text: `safe.png ((x), ${gif}` }])).toBe("safe.png ((x)");
    // A preload link's image candidates are read as srcset's are.
    expect(attributeWithText("imagesrcset", marker, [{ marker, text: `${gif} 2x` }])).toBe("");
    expect(attributeWithText("imagesrcset", `${marker} 1x, b.png 2x`, [{ marker, text: "javascript:x" }])).toBe("b.png 2x");
    expect(attributeWithText("href", "\\\\evil.example/", [])).toBe("");
  });

  it("is an element of its own among other words, and leaves out a block that changes its text", () => {
    const element = document.createElement("div");
    const fields = [
      { name: "name", type: "text", label: "Name" },
      { name: "lost", type: "text", label: "Lost" },
    ] as const;
    const drawn = withMarkers({ name: "", lost: "" }, fields);
    element.innerHTML = `<p>By ${drawn.name}, today</p><p>${String(drawn.lost).toUpperCase()}</p>`;
    const editing = placeInPlace(element, fields, { name: "Ann", lost: "x" });
    expect(editing.get("name")?.tagName).toBe("SPAN");
    expect(element.querySelector("p")?.textContent).toBe("By Ann, today");
    expect(editing.has("lost")).toBe(false);
  });

  it("is only the fields Puck edits in place too", () => {
    expect(inPlaceFields(description.blocks.Heading?.fields ?? {}).map((field) => field.name)).toEqual(["text"]);
    expect(inPlaceFields(description.blocks.Image?.fields ?? {})).toEqual([]);
  });
});
