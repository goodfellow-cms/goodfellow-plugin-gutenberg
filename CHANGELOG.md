# goodfellow-plugin-gutenberg

## 0.2.7

### Patch Changes

- e3c11e7: Typing with an input method, as in Japanese or Chinese, no longer chooses a block, starts a new one, or submits a dialog when Enter only confirms the characters. While "/" lists blocks, Shift+Enter still breaks the line and Shift+Tab still goes back, and Escape closes the list where nothing matches too.

## 0.2.6

### Patch Changes

- 612eb2f: A drawn block places and stacks what it draws from its own block, whatever its classes do, such as additional CSS classes the site's styles make fixed. What a drawing places past its block's edges can still show over the blocks beside it. A fixed background in a drawing scrolls with its block on the canvas.

## 0.2.5

### Patch Changes

- 6853988: Pasting and drawing hold to what an editor can see and set. Blocks copied from a web page keep only the settings the sidebar shows an editor (never owners' settings or hidden ones), only choices a field offers, and no classes with brackets, which Tailwind would compile into the CSS they hold; Gutenberg's own attributes on pasted blocks are only its styling options, each a plain value, so none of a copied block's other attributes reach the page. Colors in Gutenberg's styles can't break out of their class, links in rich text with a control character in them are refused, and the HTML a block draws on the canvas is cleaned before any of it is in the page: it loses scripts, styles, frames, forms, animations, event attributes, addresses that run script, styles that would cover the canvas, and markers put in a script or a style.

## 0.2.4

### Patch Changes

- 1ac6cef: Gutenberg's styling options keep three more kinds of hand-written spacing and corner classes as written, with every other class for the same property: logical top and bottom spacing (`pbs-2`, `mbe-2`, and their negative margins), a radius for every corner with more than one value (`rounded-[1rem_2rem]`, which copied into one corner would draw an ellipse; one value made with a CSS function, such as `rounded-[calc(1rem_+_2px)]`, still reads, and four corners with the same two values are no longer written back as that shorthand), and a value with a custom property whose name has an underscore (`p-[var(--space__wide)]`), which was read as a space.
- 4e496ec: Changing a block's styling in Gutenberg no longer drops spacing and corner classes written by hand, or changes what they do. A class is read as a styling option only where the plugin would write it back, as it is or as a class that does the same (`p-[1rem]` as `p-4`). Where one isn't, such as a long `px-[…]` or one with a quote, it and every other class for the same property (padding, margin, or corners) stay as written, so Gutenberg never shows a value they win over. Classes for some sides or one corner (`mx-2`, `rounded-tl-sm`) are read over one for all of them (`m-4`, `rounded-lg`), as Tailwind applies them, whatever order they're written in.

## 0.2.3

### Patch Changes

- Releases reach npm again: packing the release makes the folder it's packed into, which `npm pack` doesn't, so 0.2.2 never got past packing. This release carries 0.2.2's changes. CI now packs the release as publishing does, on every change, and the workflow's pipes fail when any command in them does.
- The plugin's WordPress packages are ranges (`^20.0.0` and the like) rather than exact releases, so a site installs one copy of each package they share, such as `@wordpress/data`. With exact releases, a site could get two copies, and Gutenberg stopped with "Cannot destructure property 'registerShortcut'". It also takes the WordPress packages' new releases: block editor 20, components 44, and icons 20.

## 0.2.2

### Patch Changes

- 1d4b7ea: Text edited in place no longer goes into a drawn block's event handlers, styles, or frames' `srcdoc`, and goes into an address (`href`, `src`, and the like) only where the address it makes is one a page may have (in a `srcset`, each candidate's, keeping the others), since the block checked its addresses while a marker stood in for the text. A site address ending in a long run of slashes no longer slows down showing its media in the frame. Releases are built and tested in a job of their own, and staged from a second job that runs none of the repository's code, so no package the build installs runs where npm's publishing token can be had.
- 02cbd98: Links are checked, and stored, as browsers read them: trimmed, without tabs and line breaks. Those that then start with `//` or `/\`, such as `/\example.org`, are no longer taken for addresses on the site, since browsers read them as another site's.
- 0fd27d1: The editor's frame uses Tailwind's browser build 4.3.4, which draws the site's classes as Goodfellow 0.10's previews do.

## 0.2.1

### Patch Changes

- fdd69eb: Links to Goodfellow's GitHub Sponsors page from npm.
- ce20ce9: Blocks that choose their settings in the site's code, such as the Comments block, show in the sidebar the settings the site's code gives for what's chosen, where the admin panel can say (Goodfellow 0.9 or later), so Disqus and Garrul comments no longer offer Giscus's settings.
- 29a9227: Uses the site's own React rather than a copy of its own: React and React DOM are peer dependencies, as they are for WordPress's packages, so the plugin's frame never bundles two. Drawn blocks show the site's smaller copies of photos (`srcset`) from a site in a folder, as they do the photo itself. Tidying text that has private-use characters of its own, such as an icon font's, keeps the selection where it was. A block that couldn't be drawn shows its name as text. The repository checks its packages for security advisories, and Dependabot keeps them up to date.

## 0.2.0

### Minor Changes

- 77bc5ce: Gutenberg's Hide option, in a block's Options menu, hides it on phones, tablets or computers, kept as the classes Goodfellow's Style setting writes for its Hide on (`max-sm:hidden`, `sm:max-lg:hidden`, `lg:hidden`), with Tailwind's breakpoints as Gutenberg's sizes of screen. Blocks hidden that way in Puck show as hidden in Gutenberg, and the other way round.
  
  Forms in the editor, such as the Hide and Rename dialogs and the link form, now work: the frame's sandbox submits no forms, so the plugin sends their submit itself when their button is clicked or Enter is pressed.

### Patch Changes

- Leaves showing the site's media to Goodfellow where it does it itself in editor plugins' frames (`session.showsMedia`), which also shows pictures uploaded but not yet published, and media a storage plugin such as S3 keeps. On earlier Goodfellow releases the plugin still adds the site's folder to media addresses itself.
- 76c1bed: Rich text pasted from Word or a web page keeps more: a table's rows become paragraphs of their cells' words rather than all of them run together, numbered lists keep where they start and which way they count, and code keeps its language. Pictures pasted into text, which it can't hold, are left out with a note saying to paste them outside the text, where they become blocks. A picture pasted from the clipboard as a file, which did nothing, opens the media library to upload it, and becomes an Image block once it's chosen.
- 14a1dc2: Blocks pasted as Gutenberg's block markup keep only the props the site's blocks have, each as its field takes it, with rich text cleaned as typed rich text is, since markup on the clipboard can come from any web page. Rich text is also cleaned whenever it's put in place to edit, in the canvas and the settings sidebar, whoever wrote it.

## 0.1.1

### Patch Changes

- 43a6f27: Images show on sites in a folder of their domain, such as GitHub Pages' `example.github.io/site/`: on the canvas, in the sidebar's media fields and in the link preview. Before, they were looked for at the root of the domain.
