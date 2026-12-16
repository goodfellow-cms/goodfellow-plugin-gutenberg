# goodfellow-plugin-gutenberg

A [Goodfellow](https://github.com/goodfellow-cms/goodfellow-cms) plugin that lets people edit pages in WordPress's block editor, Gutenberg, in place of Puck: each person editing the site chooses **Gutenberg** or the standard editor in the editor's header, and the admin panel remembers it in their browser. Content stays in Goodfellow's files as it is, so the plugin can be added to or removed from a site at any time.

## Status

An early version, ready to publish to npm. It works with Goodfellow 0.6.0 and later, for pages, the header and footer, and collections' templates:

- **Every block of the site** is a Gutenberg block of its own, made from the site's description, drawn by the site's own code (`session.draw()`) with the site's styles (`session.styles()`), and drawn from its fields alone where the site's code can't draw it.
- **Slots** are Gutenberg's inner blocks, each drawn where it belongs in its block's layout. A block with one slot, such as a Section, holds the slot's blocks itself; one with several has a block for each slot. Blocks added in Gutenberg start with the site's defaults for them, and each gets an id of its own, as do the copies Gutenberg duplicates.
- **The canvas** is drawn in the plugin's own frame rather than an iframe of Gutenberg's, since the frame is sandboxed already and its policy allows no frames, with the site's styles scoped to it. The frame stays the size the admin panel gives it: only the canvas and the sidebars scroll.
- **Adding blocks** as in WordPress: **Add a block** above the canvas opens Gutenberg's inserter, the **+** shows between two blocks the pointer is near (`src/inserters.ts`, since the site draws its blocks flush against each other, where Gutenberg would look for a gap), "Type / to choose a block" at the end of the page adds the site's Text, and typing "/" on a line of its own in text lists the blocks to put in its place, or after the text where it has other words (`src/slash.tsx`). Enter at the end of a one-line field, such as a heading's, starts an empty Text after the block.
- **The document overview** above the canvas lists every block, nested as they are, with each slot of a block that has several named as its field is.
- **Transform to** turns one of the site's blocks into another where its words are all either needs, such as Text into a Heading and back, keeping its CSS classes (`src/transforms.ts`). Blocks with slots, or a link or file of their own, such as a button, aren't offered, and Gutenberg's preview of a transform isn't shown, since it's drawn in a frame of its own that the plugin's frame can't load.
- **Gutenberg's own light look**, whatever the admin panel's mode: its text stays Gutenberg's dark gray on its white sidebars and menus.
- **Blocks' icons** are the ones the site's description gives them (Goodfellow's `withIcon()`, from Goodfellow 0.7.0), read by the plugin itself, which keeps only plain shapes (`src/icons.tsx`), and WordPress's icon for a block where there's none.
- **Text is edited where it shows,** for the fields Puck edits in place too (`contentEditable`), such as a heading's text, a button's label or a block of rich text, with the block's toolbar for rich text's bold, italic, links (to the site's pages or anywhere), headings and lists. What the browser's editing wraps text in to keep its look, such as Chrome's `<span style>` when it makes a list, comes out of the text as it's edited (`tidyRichText()` in `src/rich-text.ts`), and Enter starts a new line of the text rather than a new block.
- **The sidebar** has the page's settings, with how a link to the page looks when it's shared, and the selected block's: text, choices, numbers, rich text, media from the media library, lists of items, groups of fields and tables. Fields only the site's code can draw are named, with where to change them. Blocks that choose their settings in the site's code, such as the Comments block, which offers Giscus's settings only for Giscus, show the settings the site's code gives for what's chosen, with Goodfellow 0.9 or later.
- **Gutenberg's styling options** in the Styles tab, for every block with a `className` field: the theme's colors for text and background, Tailwind's font sizes, padding and margins, and rounded corners, kept as Tailwind classes in the block's `className`, which Puck shows and edits too.
- **Hide,** in the block's Options menu, hides it on phones (Gutenberg's Mobile, narrower than 640px), tablets (640px to 1023px) or computers (Desktop), kept as the classes Puck's Style setting writes for its Hide on (`max-sm:hidden`, `sm:max-lg:hidden`, `lg:hidden`). "Omit from published content" hides it on every size of screen; the block is still in the page's HTML, hidden, rather than left out as WordPress leaves it out.
- **Forms in the frame,** such as Gutenberg's Hide and Rename dialogs and the link form, work although the frame's sandbox submits none: the plugin sends a form's submit itself when its button is clicked or Enter is pressed (`src/forms.ts`).
- **Pasted HTML** becomes the site's blocks, after the block selected, through Goodfellow's own conversion (`htmlBlocks()`, which its WordPress import uses), and blocks copied in Gutenberg are pasted with their slots' blocks, keeping only the props the site's blocks have and an editor could set in the sidebar: not owners' settings or hidden ones, only choices a field offers, and no classes with brackets, which Tailwind would compile into whatever CSS they hold, so a web page can't put anything in copied blocks that the editor wouldn't see. Pasted into rich text, a table's rows become paragraphs of their cells' words, numbered lists keep where they start, code keeps its language, and pictures, which text can't hold, are left out with a note to paste them outside the text instead. A picture on the clipboard as a file opens the media library to upload it, since only the admin panel uploads, and becomes an Image block once it's chosen.
- **The admin panel's header** works as with Puck: Undo and Redo, unsaved changes, Publish, drafts, and the AI assistant, which gets the selected block.

`pnpm check:site` tries it in a real site: a starter site from `create-goodfellow`, with the plugin installed from its packed files, under `goodfellow dev`, where it chooses Gutenberg, changes a heading in the sidebar, undoes and redoes it, types in the heading where it shows, makes a word of rich text bold, links words by typing an address and pressing Enter, gives the heading a theme color in the Styles tab, hides it on phones with Gutenberg's Hide option, pastes HTML, publishes, and reads the changes from the page's file. Then it opens the document overview and the inserter, finds the + between two blocks, makes lists of rich text, pastes a picture into text, and adds blocks by typing "/".

## Using it

**From the admin panel,** where the site installs plugins there (at a checked admin address, or with a token broker): **Site Settings → Plugins**, search for Gutenberg, read what it asks for (an editor for pages, the header and footer, and templates, and nothing else), then **Install**. Once the site has rebuilt, the editor's header offers **Gutenberg** beside the standard editor.

**In code,** on any site:

```sh
npm install goodfellow-plugin-gutenberg
```

Then add it to the site's `goodfellow.config.tsx`:

```tsx
import gutenberg from "goodfellow-plugin-gutenberg";

export default defineConfig({
  // ...
  plugins: [...installedPlugins, gutenberg],
});
```

The plugin asks for nothing: its frame reaches no other address, reads no files and holds no secrets. Before installing, the Plugins screen reviews the code of the plugin and the packages it needs, at most 40 of them; Gutenberg needs many more, so it lists the rest as not read.

## How it works

### Slots inside a block's own layout

Gutenberg places all of a block's inner blocks in one place, but Goodfellow's blocks can have several slots, each somewhere of its own in the block's layout, such as a Section's content inside its padding or a Grid's items side by side.

- **Each slot is a block of its own,** where a block has several. Each of the site's blocks is `goodfellow/<name>`, holding one `goodfellow/slot` block per slot (`src/convert.ts`, `src/register.ts`). The slot blocks are locked in place, and their own blocks are free to edit and move. A block with only one slot (`onlySlot()`) holds its blocks itself, drawn into the slot's place the same way.
- **Each slot draws its blocks where it belongs.** The block's HTML marks each slot's place with an empty `<gf-slot data-slot="…">`, and each slot block draws its list of blocks into that place with a React portal (`src/edit.tsx`).
- **Layout comes through.** `display: contents` on the places and the slot blocks lets the block's own grid or flex lay out the blocks in them, so the three Sections in the starter's Grid sit side by side, as on the site.
- **The blocks stay Gutenberg's.** A heading two slots deep can still be selected, shows its settings in the sidebar, and is drawn again when they change.

### Drawing blocks without the site's code

The plugin is GPL-licensed, like Gutenberg, so it never bundles the site's blocks. It knows them only through the site's description, `goodfellow-site.json`, which has their fields but not their code. It draws them in two ways:

- **By the site's own code (`session.draw()`).** The admin panel's frame that has the site's code draws one block at a time, with Goodfellow's own MIT-licensed renderer, each slot left as an empty `<gf-slot>`, and the plugin puts the HTML in place (`sessionRenderer()` in `src/admin.tsx`), cleaned in a template before any of it is in the page, without scripts, styles, frames, forms, animations, event attributes, addresses that run script, styles that would cover the canvas, or anything else that would run or restyle it, and with each of the block's slots in the first place drawn for it (`drawInto()` and `cleanDrawn()` in `src/in-place.ts`); the admin panel takes out any `<gf-slot>` a block draws itself, once goodfellow-cms/goodfellow-cms#333 is released, so a block can't move its slots' blocks somewhere else. With the site's stylesheets and theme from `session.styles()`, scoped to Gutenberg's canvas, the page looks as it does on the site, and the plugin's own frame never loads a block's code.
- **From their fields alone (`outlineRenderer()`, `src/outline.ts`),** for a block the site's code can't draw. Each block is drawn as a box with its name and the words in its text fields, and its slots one under another. This needs nothing but the description, so it always works, but nothing looks like the site: a Grid's items are stacked, and rich text, images and colors don't show.

### Losing nothing

A page's data goes into Gutenberg and comes back exactly as it was, keys and all: a block's props are kept as one `props` attribute, and nothing is saved as Gutenberg's HTML. This holds for every page, header, footer and template of both sites, in Gutenberg's own data store (`test/round-trip.test.ts`, 29 tests), and in a real site, before and after a change, where the only difference is the prop that was changed.

### Text edited where it shows

The plugin can't tell where a block puts a field's text, since it has none of the blocks' code. So each field Puck edits in place is drawn with a marker in place of its value, letters and digits that no renderer escapes or splits, and wherever the marker comes out in the drawn HTML becomes the element the text is edited in: the heading itself, a button's label inside its link, or a block of rich text's whole element, so its paragraphs keep the site's styles (`src/in-place.ts`). Copies of the marker elsewhere, such as in an attribute, get the text itself. Typing never draws the block again, since the drawing only ever has the marker. A block that changes its text before showing it, cutting it short say, loses the marker, and that field is edited in the sidebar only. Rich text keeps only what Puck's rich text editor makes (`src/rich-text.ts`), and the site sanitizes it again when it shows it.

### Styling options as Tailwind classes

Goodfellow's blocks are styled with Tailwind, and every block keeps extra classes in its `className` prop, so what's chosen in Gutenberg's Styles tab is kept there as Tailwind classes, and content needs nowhere new to keep it (`src/styles.ts`):

- **The theme's colors** are Gutenberg's palette, by the names the admin panel's Theme tab gives them, as `text-primary`, `bg-muted` and the rest, so they follow the theme when it changes. A color of an editor's own is an arbitrary class, `text-[#123456]`.
- **Font sizes, spacing and rounded corners** are Tailwind's scales (`text-2xl`, `p-4`, `my-8`, `rounded-lg`), offered as Gutenberg's presets, and other values are arbitrary classes, such as `p-[13px]`. Values that could break out of a class are refused.
- **Hiding on sizes of screen** is Gutenberg's Hide option, with Tailwind's breakpoints as Gutenberg's (`VIEWPORT_BREAKPOINTS`), written as the fewest of Goodfellow's hide classes, never plain `hidden`, which blocks use with `dark:block`. The editor draws a hidden block without them, since Gutenberg hides it itself where the editor is that size, and shows it while it's selected.
- **Classes Gutenberg doesn't write**, such as `md:` variants, a theme's classes, or spacing and corners Gutenberg doesn't read (`pbs-2`, `my-auto`) or with values it wouldn't write back as they were (long ones, ones with quotes or backslashes, a radius with more than one value such as `rounded-[1rem_2rem]`, or a custom property whose name has an underscore), which keep every other class for the same property as written too, stay as they are, as Gutenberg's additional CSS classes, and a page opened and published without a change keeps its classes exactly as they were.
- **New classes show at once.** The site's CSS has only the classes its last build saw, so the plugin compiles the site's Tailwind source (`session.styles().tailwind`) in its frame with `@tailwindcss/browser`, as Goodfellow's own editor does, and scopes the output to the canvas with the site's other styles (`src/tailwind.ts`). The site's next build compiles them as usual.

### What's left for the plugin

- **Images just uploaded** show in the sidebar, but blocks on the canvas show only media the site already has, until it's published.
- **Fonts.** The plugin loads the theme's Google Fonts where Goodfellow gives them (`session.styles().fonts`, after 0.6.0, goodfellow-cms/goodfellow-cms#113), whose editor plugins' frames may load them; with 0.6.0, headings fall back to the computer's fonts.
- **Rendering while it loads.** Each block is drawn once the site's code answers, rather than from its fields first.

### `npm audit` and deepmerge

In a site with the plugin, `npm audit` lists a low-severity advisory for deepmerge (GHSA-gcqx-w48m-w2h4), once for each WordPress package that uses it, so it can show as a dozen or more. deepmerge has no fixed release yet. WordPress's `@wordpress/data` and `@wordpress/components` use it, and they run only in the editor, in the plugin's frame in the admin panel, which is sandboxed and holds no sign-in. They never run in the site's pages or its build: the build only bundles them, and the plugin's main module, which the site's config imports, imports none of them. npm can't be told to skip an advisory, so it stays listed until deepmerge has a fixed release; this repository's `pnpm audit` skips it (`pnpm-workspace.yaml`'s `auditConfig`).

## Trying it

```sh
pnpm install
pnpm test        # the data's round trip through Gutenberg's data store, and the editor's history and ids
pnpm typecheck
pnpm build       # dist/ and goodfellow-plugin.json
pnpm check:site  # the plugin in a starter site under goodfellow dev, with screenshots in .site-check/
```

`pnpm check:site` makes the site in `.site/` the first time, which needs npm to reach the registry. It uses Playwright as the computer has it; set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use a Chromium that's already installed.

## Reviews

Pull requests are reviewed by CodeRabbit and by Claude. Claude's review ([`claude-review.yml`](.github/workflows/claude-review.yml)) runs Claude Code's `/code-review` once CI has passed on a pull request that's ready for review, on the Claude subscription behind the `CLAUDE_CODE_OAUTH_TOKEN` secret (made with `claude setup-token`). It reads the change at the commit it was chosen for, so a push while it waits or runs doesn't change what it reviews. What it finds is posted as comments on the lines (or on the file, where a line isn't part of the change), with one comment saying how the review went, what it used, and any tool it was refused (or, where GitHub dropped a waiting review because a newer one joined the queue, that it was dropped and how to ask again), which lists any finding about a line outside the change, or one GitHub didn't take as a comment, and says that the `no-claude-review` label passes the status where one doesn't apply.

A comment whose first line is `/claude-review`, in any case, asks again (`/claude-review high` at that level, for that review only), as does adding the `claude-review` label, which the review takes off afterwards, when the person asking can push here; adding `claude-review:low`, `:high`, or `:xhigh` asks at that level, taking off any other level label, and the level then holds for the pull request's later reviews, `medium` otherwise. The `no-claude-review` label skips the review CI starts. A review CI starts waits for any earlier review of the pull request to say how it went, for up to ten minutes, and skips itself only where that one succeeded; a `no-claude-review` label added while it waits still stops it. It never reviews pull requests from forks, whose runs get no secrets, and CI doesn't start one for a push by a bot, which Claude Code's action refuses; `/claude-review` still asks.

[`review-status.yml`](.github/workflows/review-status.yml) says how each pull request's reviews stand as two statuses, neither of them required: "CodeRabbit reviewed", which fails until CodeRabbit has reviewed the latest commit (comment `@coderabbitai review` to ask) and then until its comments are resolved, and "Claude reviewed", which carries Claude's latest review to later commits and fails while that review couldn't run or didn't finish or listed findings in its comment, and then until Claude's comments are resolved.

## Publishing a version

Every change that reaches the published plugin needs a changeset: run `pnpm changeset`, choose patch, minor or major, and describe the change for the plugin's users. It writes a file in `.changeset/`, which goes in the same pull request.

1. Run `pnpm release:version`, which turns the changesets into a new `version` in `package.json` and an entry in `CHANGELOG.md` (`changeset version`), and puts the same version in `src/index.ts`'s `VERSION`, which a test keeps the same. Commit what it changes. Every release needs a new version: npm never lets one be published twice.
2. Run `pnpm check:site`, which CI doesn't, since it makes a site from npm and drives it in a browser.
3. Once that's on `main`, tag it with `v` and the version, and push the tag, which starts [`publish.yml`](.github/workflows/publish.yml):

   ```sh
   git switch main && git pull
   git tag v0.2.1 && git push origin v0.2.1
   ```

   The workflow stops unless the tag matches `package.json`'s version and is on `main`. A GitHub release for the tag, for its notes, is up to you: it doesn't start anything.
4. [`publish.yml`](.github/workflows/publish.yml) checks and builds the plugin again in a job that can only read the repository, then, from a second job that runs none of the repository's code, stages the file it packed on npm with [provenance](https://docs.npmjs.com/generating-provenance-statements), which the Plugins screen shows owners: which repository and commit it was built from. A staged version isn't published: nobody can install it until a maintainer approves it. The run's page lists the digest of the file it staged.
5. Approve it from your computer, with npm 11.15 or later (`npm install --global npm@11`), signed in to npm (`npm login`): `npm stage list goodfellow-plugin-gutenberg` lists what's waiting, with each one's id and digest. Compare the digest with the run's, which shows it's the file the run packed, though not that the build ran only the repository's own code: the build job installs packages, so where that matters, run `npm pack` at the tagged commit on your computer and compare its digest too. Then run `npm stage approve <id>`, which asks for your two-factor code and publishes it. To throw a staged version away instead, run `npm stage reject <id>`.

The workflow signs in to npm with [trusted publishing](https://docs.npmjs.com/trusted-publishers), so the repository holds no npm token, and it may only stage versions, so nothing reaches npm without a maintainer's two-factor authentication. Set it up once:

1. Before this workflow first runs, and before step 3, in the repository's **Settings → Environments**, make an environment named `npm`. Under **Deployment branches and tags**, choose **Selected branches and tags** and add only the tag pattern `v*`. The workflow's stage job runs in it, so only a run for a `v` tag can stage a release, which the workflow's own check can't ensure, since a branch can carry a changed copy of the workflow. If a run reaches the stage job first, GitHub makes the environment itself, with no limit, so if `npm` already exists, check that its deployment rules allow only `v*`.
2. Keep pushing `v` tags to maintainers, since anyone who can push one could point it at a commit whose copy of the workflow drops its checks, and the environment only looks at the tag's name: under the repository's **Settings → Rules → Rulesets**, choose **New ruleset → New tag ruleset**, set **Enforcement status** to Active, add the target `v*` under **Target tags**, turn on **Restrict creations**, **Restrict updates** and **Restrict deletions**, and add the **Repository admin** and **Maintain** roles to the **Bypass list**.
3. With npm 11.15 or later, first list the package's trusted publishers with `npm trust list goodfellow-plugin-gutenberg` and revoke each one that isn't for `goodfellow-cms/goodfellow-plugin-gutenberg`, `publish.yml` and the `npm` environment with nothing allowed but staging, using `npm trust revoke --id <id> goodfellow-plugin-gutenberg`, which also leaves room under npm's limit on how many one package can have. Then give the package a trusted publisher that takes only that environment:

   ```sh
   npm trust github goodfellow-plugin-gutenberg --file publish.yml --repo goodfellow-cms/goodfellow-plugin-gutenberg --environment npm --allow-stage-publish --yes
   ```

Without `--allow-publish`, npm refuses `npm publish` from the workflow, and without `--environment npm`, it takes `publish.yml` run from any branch or tag, so replace a trusted publisher added without it as below. A package can have more than one trusted publisher, and each works by itself, so list them again with `npm trust list goodfellow-plugin-gutenberg` and check that only this one is left, apart from any marked as expired, which can't be used. Another repository's publisher stays able to stage this package even when its environment is also named `npm`, and one allowed to change dist-tags can move `latest` without anyone's approval, so check the repository, the workflow and what each may do, not only the environment. npm expires a trusted publisher that hasn't been used to publish within 2 days of being added: it stays in the list, marked as expired, but can't be used, so add it shortly before a release, and if it expires, revoke it and add it again. Then choose **Require two-factor authentication and disallow tokens** under the package's **Settings → Publishing access**.

If a tag's push didn't start the workflow, such as one pushed before it ran on tags, run **Publish** from the **Actions** tab and choose the tag under **Use workflow from**; that works only for tags whose commit has this workflow, with its stage job's `environment: npm`. A tag from before then can't stage through the trusted publisher above, so release a new version from a commit that has it. The package's first version has to be published from a computer (`pnpm build && npm publish --access public`), since trusted publishing is set up in a package's settings. The Plugins screen offers a release once it's three days old.

`peerDependencies` names the Goodfellow releases it works with, as a range on `@goodfellow-cms/core` (`>=0.6.0 <1.0.0`). A release is offered only to sites on a Goodfellow release in that range, and Goodfellow's Updates screen warns owners when a newer one is outside it, so narrow it in a new version if a Goodfellow release breaks the plugin.

## License

GPL-2.0-or-later, like Gutenberg, whose code the plugin uses (see `LICENSE`). Sites that use it keep their own licenses: the plugin never bundles a site's blocks, and draws them through a separate frame over messages.
