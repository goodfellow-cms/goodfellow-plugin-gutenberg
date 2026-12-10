/** HTML pasted onto the canvas becomes the site's blocks, through Goodfellow's own conversion. */
import { join } from "node:path";
import type { GoodfellowConfig } from "@goodfellow-cms/core";
import { describeSite } from "@goodfellow-cms/react";
import { describe, expect, it } from "vitest";
import { fromGutenberg } from "../src/convert.js";
import { isIntoText, pastedBlocks } from "../src/paste.js";
import { registerBlocks } from "../src/register.js";
import { siteDir } from "../sites.js";

const config = ((await import(join(siteDir("starter"), "goodfellow.config.tsx"))) as { default: GoodfellowConfig })
  .default;
const description = describeSite(config);
const edit = () => null;
const names = registerBlocks(description, { edit, slotEdit: edit });

describe("pasting", () => {
  it("makes headings, text and pictures the site's blocks", () => {
    const blocks = pastedBlocks(
      {
        html: '<h2>Our history</h2><p>Founded <strong>long</strong> ago.</p><img src="https://example.org/a.jpg" alt="A church">',
        text: "",
      },
      description,
      names,
    );
    const content = fromGutenberg(blocks, description, names);
    expect(content.map((block) => block.type)).toEqual(["Heading", "Text", "Image"]);
    expect(content[0]?.props.text).toBe("Our history");
    expect(content[1]?.props.content).toContain("<strong>long</strong>");
    expect(new Set(content.map((block) => block.props.id)).size).toBe(3);
  });

  it("makes plain text paragraphs", () => {
    const content = fromGutenberg(pastedBlocks({ html: "", text: "One\n\nTwo" }, description, names), description, names);
    expect(content.map((block) => block.type)).toEqual(["Text"]);
    expect(content[0]?.props.content).toContain("Two");
  });

  it("keeps copied blocks' props only as the site's fields take them", () => {
    const name = names.toGutenberg("Text");
    const props = {
      id: "Text-1",
      content: '<p>ok</p><img src=x onerror="alert(1)"><style>p{}</style>',
      extra: 1,
      className: { not: "words" },
    };
    const html = `<!-- wp:${name} ${JSON.stringify({ props })} /-->`;
    const content = fromGutenberg(pastedBlocks({ html, text: "" }, description, names), description, names);
    expect(content.map((block) => block.type)).toEqual(["Text"]);
    const kept: Record<string, unknown> = content[0]?.props ?? {};
    expect(kept.content).toContain("<p>ok</p>");
    expect(kept.content).not.toMatch(/onerror|<style|<img/);
    expect(kept).not.toHaveProperty("extra");
    expect(kept.className).not.toEqual({ not: "words" });
  });

  it("leaves out what a web page could put in copied blocks unseen", () => {
    // A block of a site's own, like the registry's Custom HTML, with a field editors don't see and one only owners choose.
    const own = {
      blocks: {
        ...description.blocks,
        OwnHtml: {
          label: "Own HTML",
          fields: {
            html: { type: "textarea" },
            shown: { type: "textarea", visible: false },
            sanitize: { type: "radio", options: [{ value: true }, { value: false }], metadata: { owners: true } },
            className: { type: "text" },
            settings: {
              type: "object",
              objectFields: {
                enabled: { type: "radio", options: [{ value: true }, { value: false }], metadata: { owners: true } },
                label: { type: "text" },
              },
            },
            items: {
              type: "array",
              arrayFields: {
                safe: { type: "radio", options: [{ value: true }, { value: false }], metadata: { owners: true } },
                title: { type: "text" },
              },
              defaultItemProps: { safe: true },
            },
          },
          defaultProps: { sanitize: true, settings: { enabled: true } },
        },
      },
    };
    const ownNames = registerBlocks(own as unknown as typeof description, { edit, slotEdit: edit });
    const props = {
      html: "<p>Hello</p>",
      shown: "<script>steal()</script>",
      sanitize: false,
      className: "text-lg [background-image:url(https://evil.example/x)] bg-[url(https://evil.example/y)]",
      settings: { enabled: false, label: "x" },
      items: [{ safe: false, title: "a" }],
    };
    const attributes = {
      props,
      className: "mt-4 [color:red]",
      textColor: "primary",
      backgroundColor: "x] [background:url(https://evil.example)",
      lock: { remove: true },
      anchor: "x",
      style: {
        color: { text: "#123456", background: "rgb(0)] [x]" },
        spacing: { padding: { top: "var:preset|spacing|4", left: "url(x)" } },
        elements: { link: { color: { text: "red" } } },
        css: "body { display: none }",
      },
      metadata: { blockVisibility: false, name: "Evil" },
    };
    // As Gutenberg writes attributes in block markup.
    const json = JSON.stringify(attributes).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/--/g, "\\u002d\\u002d");
    const html = `<!-- wp:${ownNames.toGutenberg("OwnHtml")} ${json} /-->`;
    const [block] = pastedBlocks({ html, text: "" }, own as unknown as typeof description, ownNames);
    const pasted = (block?.attributes ?? {}) as Record<string, unknown>;
    // The owners' settings at their starting values, written, since pasted props replace the block's: the block's
    // own, an object's from the block's, and a list item's from the list's new items.
    expect(pasted.props).toEqual({
      html: "<p>Hello</p>",
      className: "text-lg",
      sanitize: true,
      settings: { label: "x", enabled: true },
      items: [{ title: "a", safe: true }],
    });
    expect(pasted).toEqual({
      props: pasted.props,
      className: "mt-4",
      textColor: "primary",
      style: { color: { text: "#123456" }, spacing: { padding: { top: "var:preset|spacing|4" } } },
      metadata: { blockVisibility: false },
    });

    // A choice that isn't one of the field's.
    const heading = `<!-- wp:${names.toGutenberg("Heading")} ${JSON.stringify({ props: { text: "Hi", level: "h9" } })} /-->`;
    const [copied] = pastedBlocks({ html: heading, text: "" }, description, names);
    expect((copied?.attributes as { props: Record<string, unknown> }).props).toEqual({ text: "Hi" });
  });

  it("leaves pasting into text being edited to the text", () => {
    const element = document.createElement("div");
    element.innerHTML = '<h2 data-gf-field="text"><span>x</span></h2><div class="gf-block"></div>';
    expect(isIntoText(element.querySelector("span"))).toBe(true);
    expect(isIntoText(element.querySelector(".gf-block"))).toBe(false);
  });
});
