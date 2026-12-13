# Development

My Scholar is based on Astro Erudite v2 and keeps the same core direction:
ship a fast, owned, Markdown-first static site with minimal client JavaScript and
plain CSS that is easy to inspect.

## Principles

- Prefer native Astro, HTML, and CSS before adding framework islands.
- Keep dependencies light. A small local component is often better than a UI
  dependency for one widget.
- Own theme primitives: colors, spacing, typography, shape, motion, and icons are
  local tokens or local files.
- Keep content schema-first. Validate author, project, blog, and
  profile data with Zod instead of allowing loosely shaped content.
- Keep Markdown portable. Prefer `.md`, Sätteri plugins, directives, callouts,
  math, and code transforms over MDX-only content. Sätteri Markdown pipeline for callouts, links, headings, math, and code
- Keep pages dense but readable. This is an academic/research site, not a
  marketing landing page.
- Preserve static output. Avoid client-side state unless the interaction clearly
  needs it.

## Project map

- `astro.config.ts`: Astro, sitemap, image, server, and Markdown processor
  configuration.
- `src/site.config.ts`: user-facing site, profile, navigation, and
  footer config.
- `src/content.config.ts`: content collection loaders and schemas.
- `src/schemas.ts`: reusable config and content schema definitions.
- `src/icon.config.ts`: semantic icons, profile icons, project link icons, and
  publication link icons.
- `src/pages/`: routes.
- `src/layouts/`: shared page shells.
- `src/components/`: UI components grouped by domain.
- `src/lib/`: content processing and feature logic.
- `src/styles/`: global CSS tokens and shared styling.
- `src/content/`: user-editable content.
- `public/`: static assets served from `/`.
- `functions/`: Cloudflare Pages Functions backing comments and reactions.
- `migrations/`: SQL applied to the D1 database behind those endpoints.

## Cloud development

Use the cloud checkout of `97kuek/portfolio` and read [AGENTS.md](AGENTS.md)
before editing. Keep implementation and verification in that workspace; no Mac
or Kei Agent MCP `run` is needed. Use Node.js 22 (at least 22.12.0, matching CI)
and the pnpm version pinned in `package.json` via Corepack. If the workspace's
`pnpm` differs, use `corepack pnpm` for the commands here and in linked checks.

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm dev --host 0.0.0.0
```

Open port 4321 through the workspace's private port preview. For built search,
run `pnpm build` then `pnpm preview --host 0.0.0.0`; for the API, see
[Comments and reactions](#comments-and-reactions). Keep API tests local and do
not use production D1 or production secrets.

Work on a dedicated branch from current `origin/main`, preserving existing
uncommitted work. Continue through implementation, tests, commit, branch push,
and a draft PR against `main`. Before handing off, run all
[validation commands](README.md#validation), then the
[browser regression checks](#browser-regression-checks), as required by
[CI](.github/workflows/ci.yml). `pnpm routine` alone does not cover that gate.
Verify the remote commit and PR head, and follow PR checks to completion.
Report the PR URL, branch/commit, changes, and passed, failed, or unrun checks.

Before pushing or opening a PR, check workflows and any connected hosting
integration for automatic deployments, including previews. If either action
would deploy, stop that action and report the constraint; do not change hosting
settings to bypass it. Report missing permissions and the blocked operation.
Wait for explicit user instructions before merging, enabling auto-merge, or
deploying to production. Never push directly to `main` during this workflow.

## Deployment

Public HTML URLs omit the trailing slash except at `/`. After Pagefind reads
Astro's directory output, `scripts/prepare-pages.mjs` moves nested `index.html`
files to sibling `.html` files so Cloudflare serves those URLs directly. This
also puts the English fallback at `en/404.html`. Search results normalize
Pagefind's directory URLs to the same extensionless paths.

Shared component CSS stays in hashed stylesheets so the browser can reuse it
across pages. Copy buttons use a processed Astro module with one navigation
listener. Prefetching is opt-in on header navigation and search, rather than on
every content link. OG cards use lossless PNG compression; photographic covers
enable adaptive filtering. Placeholder SVG coordinates use three decimals to
avoid sending invisible precision.

Markdown figure images use `PROSE_IMAGE_SIZES` from `src/lib/layout.ts` so normal
reading selects a prose-sized candidate; the full srcset remains available to
the image viewer. Expressive Code shares its unchanged base/theme CSS through
a content-hashed `/styles/code-*.css` asset, with block-specific CSS left in place.
After changing Markdown processor or plugin code, run `pnpm clean` before the
next build to discard previously rendered content entries.

Blog data is exposed as named functions from `src/lib/blog/index.ts`. A single
catalog indexes published posts, authors, subposts, word counts, and metadata
for each production build. Development reloads the catalog on every call so
content edits do not stay behind a build cache.

Pushing to `main` runs `.github/workflows/ci.yml`, which validates and builds
once, then passes the checked `dist/` artifact to the reusable `deploy.yml`.
When the entire event range only changes `README.md`, `CONTRIBUTING.md`,
`DEVELOPMENT.md`, `AGENTS.md`, or files under `docs/`, CI only checks whitespace
and skips the build, browser tests, and deployment. Article Markdown under
`src/content/`, `.pages.yml`, and all other files still require full validation.
Missing or uncertain change history also requires full validation. The `check`
job remains present in both paths so required checks can use the same name.
Source checks run alongside the build. Four Playwright jobs each test one
viewport against the same build artifact. The `check` job records the tested
tree only after all four jobs pass.
On a two-parent merge into `main`, CI reuses the browser test result only
when the first parent matches the previous main tip and the second parent
has a successful same-repository PR run of `ci.yml`. The successful browser
step must name the exact Git tree checked out on main. An unavailable result,
a different tree, a direct push, or a manual run triggers fresh browser tests.
Main always builds the site again and runs the other checks. Deployment uses
only the artifact from that main run and a Pages-scoped token. Apply D1
migrations through the CLI before deploying code that needs a schema change;
the deployment workflow does not modify the database.
Pull requests only validate. To deploy manually in GitHub Actions, run the CI
workflow on `main`; other branches cannot deploy.

Deployment is skipped until the repository has both `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` secrets. The token only needs access to Pages. Until
then, deploy by hand:

```bash
pnpm build
wrangler d1 migrations apply portfolio-interactions --remote
wrangler pages deploy dist --project-name 97kuek --branch main
```

## Bilingual content

Articles can also be managed in the browser through [Pages CMS](https://app.pagescms.org/).
See [the publishing guide](docs/PUBLISHING.md) for setup, drafts, images, and
translations. The configuration is `.pages.yml`; the site remains a static
Markdown build, and article saves run the full CI pipeline.

Japanese is the default language and owns the unprefixed routes; English lives
under `/en`. Collections keep one file per language:

- The Japanese entry is the plain filename (`hello.md`) and needs no extra
  frontmatter.
- Its English pair is `hello-en.md` with `lang: "en"` and
  `routeSlug: "hello"`. The two share a URL slug and, with it, one comment
  thread and one set of reaction counts.

Which language owns the root is `DEFAULT_LOCALE` in `src/lib/i18n.ts`; every
other piece of routing, formatting and naming derives from it.

The suffix cannot be `.en`/`.ja` before the extension: the glob loader strips
punctuation when it derives entry ids, and a frontmatter key named `slug` is
read as an id override, which silently collapses translations into one entry.

## Comments and reactions

Both are served by Pages Functions in `functions/api/`, backed by a D1 database
(`portfolio-interactions`, bound as `DB` in `wrangler.jsonc`). Visitors are
anonymous; a salted hash of address and user agent limits one reaction per kind
per visitor and caps comments at five per hour. That salt is a Pages secret:

```bash
wrangler pages secret put INTERACTION_SALT --project-name 97kuek
```

The API returns `503` when this secret is absent. There is deliberately no
fallback value: using a known salt would make the stored pseudonyms easier to
guess from an address and user agent.

Schema changes go in `migrations/` and are applied once, before deploying, with:

```bash
wrangler d1 migrations apply portfolio-interactions --remote
```

Moderation goes through a small wrapper around wrangler:

```bash
pnpm comments list [target]   # newest 100, with their visibility
pnpm comments hide <id>       # keeps the row, drops it from the API
pnpm comments show <id>
pnpm comments delete <id>     # unrecoverable
pnpm comments backup [file]   # d1 export, run this before anything destructive
```

Comments publish immediately by default. Setting the `COMMENT_MODERATION`
environment variable on the Pages project to `1` stores new ones hidden
instead, and the form tells the writer their comment is awaiting review.

The hourly limit is checked inside the insert statement so concurrent requests
cannot exceed it. Reaction rows keep an `active` flag, toggled by one UPSERT so
simultaneous presses cannot lose an operation. Counts only include active rows;
the migration preserves existing reactions as active.

`GET /api/comments?target=blog:hello` returns the latest 200
public comments in chronological order, plus `nextCursor` when older comments
exist. Pass that cursor as `before` to load the preceding page. Posting returns
the current public page; the widget merges by ID to retain earlier pages.

`pnpm test:unit` also exercises the comment and reaction handlers against
temporary local D1 databases via Wrangler. The config in `tests/fixtures/` disables remote
bindings and persistence; tests use no production database or secrets.

The endpoints only run on Pages, so `pnpm dev` renders the widgets and reports
that they could not load. To exercise them locally:

```bash
pnpm dev:pages
```

## Search

Pagefind builds the index from `dist` as the last step of `pnpm build`. Only
pages whose layout is given `searchable` are indexed — posts, projects and the
experience page — so a listing does not return its own contents a second time.
The index does not exist during `pnpm dev`; the search page says so rather than
failing silently.

## Social cards

Each published post and project gets a card at `/og/<collection>/<entryId>.png`.
The localized profile cards live at `/og/profile/ja.png` and `/og/profile/en.png`.
`src/lib/social-card.ts` derives a URL revision from the copy and cover.
Bump its layout revision after changing the renderer in `src/lib/og.tsx` or
updating the fonts.

Japanese titles need Japanese glyphs, so
`src/assets/og/NotoSansJP-*-subset.ttf` are read at build time — never served to
a browser. They cover kana, punctuation, Latin and the 3,000 most common kanji;
if a title ever renders with blanks in its card, widen the subset:

```bash
pnpm subset:og-font
```

## Fonts

Latin comes from a self-hosted DM Sans; Japanese is left to the reader's system
fonts. A CJK webfont used to ship here and cost 7.6MB on every page — English
pages included, because the profile carries the name in kanji. It was also a
Simplified Chinese face, so kanji rendered with the wrong glyph shapes for
Japanese while kana fell outside its `unicode-range` and came from a different
font entirely. If a webfont ever comes back, subset it and cover kana.

## Commands

```bash
pnpm install
pnpm dev
pnpm sync
pnpm format
pnpm format:check
pnpm lint
pnpm lint:styles
pnpm test:markdown
pnpm astro check
pnpm build
pnpm preview
pnpm clean
```

Use `pnpm routine` for the standard pre-PR local pass.

## Development loop

1. Read the nearest config and schema before editing behavior.
2. Make the smallest content/schema/component change that satisfies the task.
3. Run the narrowest useful check first.
4. Run `pnpm routine` and `pnpm build` before a pull request.
5. For visual changes, start `pnpm dev` and capture desktop and mobile
   screenshots of affected pages.

## Content rules

- Blog files are Markdown collected from `src/content/blog`.
- Blog subposts use a folder with `index.md` plus ordered child posts.
- Project files are Markdown collected from `src/content/projects`, excluding
  `README.md`.
- People are defined in `src/content/people.toml`.
- Experience is defined in `src/content/experience.json`.

Do not introduce MDX unless the feature genuinely needs component islands inside
content. If MDX is needed, document the reason and update install/customization
docs.

## CSS rules

- Use existing tokens from `src/styles/color.css`, `layout.css`,
  `typography.css`, and `shape.css`.
- Prefer component-scoped CSS in `.astro` files for one component's layout.
- Put shared reusable styling in `src/styles/`.
- Avoid Tailwind and utility-class systems unless the project direction changes.
- Check light and dark modes for all color changes.

## Icon rules

- Prefer semantic icon names from `src/icon.config.ts` in app components.
- Use the installed MingCute set for UI and Academicons for academic services.
  Markdown uses the same resolver in `src/lib/icons.ts`.
- Add Iconify sets only when they replace many local one-off assets or unlock a
  coherent icon family.

### Browser regression checks

After `pnpm build`, run `pnpm exec playwright install chromium` and
`pnpm test:browser`. The suite starts Cloudflare Pages locally and checks desktop,
tablet, and two phone widths in both color schemes, including search, localized
404 responses, and keyboard image viewing. CI runs the same checks before deployment.
Use `PLAYWRIGHT_CHANNEL=chrome` to run an installed Chrome locally. Failure reports
are saved in `playwright-report/`; screenshots and traces are in `test-results/`.
