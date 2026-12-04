# davidlanier.com

David Lanier's personal site: a static Astro 5 site with a blog ("Thoughts"),
per-topic RSS feeds, and Tailwind CSS v4. There is no server, database or
test suite. Goals, decisions and the backlog live in
[`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md).

## Commands

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # static output in dist/
pnpm preview
```

There are no `test`, `lint` or `typecheck` scripts, and `@astrojs/check` isn't
installed. **`pnpm build` is the gate.** CI
(`.github/workflows/rss-smoke-test.yml`) runs the build on pushes and PRs to
`main`, then checks that `dist/rss/thoughts.xml` and
`dist/rss/thoughts/music.xml` exist and contain `<rss`. To run the same check
locally:

```bash
pnpm build && grep -q '<rss' dist/rss/thoughts.xml && grep -q '<rss' dist/rss/thoughts/music.xml && echo ok
```

## Tooling

- **pnpm, not npm.** `pnpm-lock.yaml` is the lockfile. pnpm is pinned by
  `packageManager` in `package.json`: any installed pnpm switches itself to
  that version, and CI's `pnpm/action-setup` reads it.
- **Node** is pinned by `.nvmrc`, which CI reads through `node-version-file`.
  Locally, Node comes from nvm.
- **Hosting is Cloudflare Pages** (project `davidlanierdotcom`). It builds
  every branch and posts a preview URL on the PR
  (`<branch>.davidlanierdotcom.pages.dev`). The build settings and the `SITE`
  env var live in the Cloudflare dashboard, not in this repo.
- **pnpm settings live in `pnpm-workspace.yaml`.** pnpm 11+ doesn't read
  settings from `.npmrc` or from `package.json`'s `pnpm` field. The file holds
  the 7-day cooldown (`minimumReleaseAge: 10080`), so pnpm refuses package
  versions newer than a week. It also holds `allowBuilds`: a dependency with
  an install script that isn't listed there fails the install
  (`ERR_PNPM_IGNORED_BUILDS`). Add it with `false` unless it doesn't work
  without its script.
- Dependency updates follow the `dependency-updates` skill
  (`.claude/skills/dependency-updates/`).

## Layout

- `src/pages/`: routes. Pages use `src/layouts/BaseLayout.astro`, which holds
  the header nav, the RSS autodiscovery link and `SocialSidebar`.
  `src/layouts/Layout.astro` and `src/components/Welcome.astro` are leftovers
  from the Astro starter.
- `src/content/thoughts/YYYY/MM/<slug>/index.md` or `index.mdx`: blog posts.
  Images sit beside the post's `index` file.
- `src/content.config.ts`: the `thoughts` collection schema. Every post needs
  `title`, `date` (an unquoted YAML date), `topics` (a list) and `summary`.
  The frontmatter example in `PROJECT_PLAN.md` (`pubDate`, `description`,
  `draft`) is outdated; the schema is what's enforced.
- `src/pages/thoughts/[...thought].astro`: post pages. These are routed with
  `import.meta.glob` over the `YYYY/MM/slug` folders, not with
  `getCollection`, so the URL is `/thoughts/YYYY/MM/slug`.
- `src/pages/rss/`: `thoughts.xml.ts` (all posts, full rendered content) and
  `thoughts/[topic].xml.ts` (one feed per topic). Post dates are converted
  with `noonPacific()` from `src/utils/formatDate.ts`.
- `src/styles/tailwind.css`: Tailwind v4 entry (`@import "tailwindcss"`,
  `@plugin "@tailwindcss/typography"`, `@theme`). PostCSS goes through
  `@tailwindcss/postcss`. `tailwind.config.js` is a v3-style leftover that v4
  doesn't load without an `@config` directive, so make style changes in the
  CSS.
- `src/pages/html-test-page*.astro` and `src/components/LoremHtml*.astro`:
  typography test pages.
- `.gitignored/` (git-ignored): David's scrape of the old site and other
  local material. It is not part of the build.

## Conventions

- `astro.config.mjs` sets `site` from the `SITE` env var (fallback
  `http://localhost:4321`). RSS links depend on it, so production builds need
  `SITE` set.
- Topics are a controlled list (Technology, Music, Tarot, Craft, Life, per
  the plan). Topic feeds are generated from whatever topics the posts use,
  lowercased (`Music` becomes `/rss/thoughts/music.xml`, which CI checks for).
- Accessibility is a stated priority: use semantic HTML and keep keyboard
  navigation and contrast in mind.
- Indent with 2 spaces (`.vscode/settings.json`).
- Licensing: the code is MIT (`LICENSE.md`) and the content is CC BY 4.0
  (`LICENSE-CONTENT.md`).
