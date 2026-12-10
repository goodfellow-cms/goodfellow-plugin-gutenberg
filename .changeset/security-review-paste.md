---
"goodfellow-plugin-gutenberg": patch
---

Pasting and drawing hold to what an editor can see and set. Blocks copied from a web page keep only the settings the sidebar shows an editor (never owners' settings or hidden ones), only choices a field offers, and no classes with brackets, which Tailwind would compile into the CSS they hold; Gutenberg's own attributes on pasted blocks are only its styling options, each a plain value, so none of a copied block's other attributes reach the page. Colors in Gutenberg's styles can't break out of their class, links in rich text with a control character in them are refused, and the HTML a block draws on the canvas is cleaned before any of it is in the page: it loses scripts, styles, frames, forms, animations, event attributes, addresses that run script, styles that would cover the canvas, and markers put in a script or a style.
