---
name: dependency-updates
description: Run a streamlined, repeatable dependency update for this Astro site, starting with the Node runtime itself. Use when the user wants to update, upgrade, or bump dependencies or Node; refresh outdated packages; or do routine dependency maintenance. Produces risk-tiered, granular commits with a build gate after each.
---

# Dependency Updates

A repeatable process for updating this site's dependencies: one `package.json`
holding Astro, MDX, RSS, `marked` and Tailwind v4. The goal is to end up fully
up to date, with commits small enough to bisect or revert but not one per
package.

## Guiding principles

- **Risk tiers, not alphabetical.** Batch the low-risk packages together. Give
  anything that can break the build or the framework its own commit.
- **Verify after every commit.** Each commit must leave the build green, so
  that a later `git bisect` or `git revert` means something.
- **The 7-day cooldown is already enforced.** `minimumReleaseAge: 10080` in
  `pnpm-workspace.yaml` makes pnpm refuse any version published less than 7
  days ago, so there's no need to check publish dates by hand. If an update
  seems to skip the latest version, that's the cooldown working. pnpm 11+
  reads settings only from `pnpm-workspace.yaml`, never from `.npmrc` or
  `package.json`'s `pnpm` field, so don't add settings there.
- **The Node runtime goes first.** The cooldown doesn't apply to Node, which
  comes from nvm, not the npm registry. Nothing moves it forward unless this
  run does.

## Verification gate

There are no tests, lint or typecheck scripts. The gate is the build plus
CI's RSS checks:

```bash
pnpm build && grep -q '<rss' dist/rss/thoughts.xml && grep -q '<rss' dist/rss/thoughts/music.xml && echo GATE OK
```

The build covers the content collection schema (`src/content.config.ts`),
MDX, the Tailwind/PostCSS pipeline and both RSS routes. For changes to
styling or to Astro, also run `pnpm dev` on a spare port (`pnpm dev --port 4330`;
David's own dev server is usually on 4321) and look at `/`, `/thoughts`, one
`.mdx` post (`/thoughts/2019/06/lessons-learned-in-live-looping-cello`) and
`/html-test-page`, the typography test page.

## Procedure

### 0. Node runtime

`.nvmrc` pins the Node that CI uses (`node-version-file: '.nvmrc'`). `nvm` is
a shell function: if a non-interactive shell lacks it, run
`source ~/.nvm/nvm.sh` first.

```bash
cat .nvmrc; nvm current
nvm version-remote --lts                     # newest LTS
nvm version-remote "$(cut -d. -f1 .nvmrc)"   # newest release of the pinned major
```

- **Same major:** set `.nvmrc` to the major alone (e.g. `26`) rather than an
  exact version, so CI picks up security patches by itself. If it already
  names only the major, there is nothing to commit here.
- **A newer major is LTS:** moving to it is David's call. Ask first. If he
  says yes, the move is its own commit, `chore(deps): move to Node <N>`:
  `.nvmrc` → `<N>`, and add `@types/node@^<N>` if a dev dependency on it ever
  appears. Don't use `lts/*` in `.nvmrc`. It moves silently when a new major
  reaches LTS.
- Install the version locally so that every later gate runs on it:
  `nvm install <N> --reinstall-packages-from=current` (this carries the
  global pnpm over).
- **Production** builds on Cloudflare Pages. Its build settings are in the
  Cloudflare dashboard, not this repo. After a Node change, check the PR's
  Pages preview build log to confirm the Node version it used.

### 1. Pre-flight

```bash
git status --short                                   # the tree must be clean
git switch -c chore/dep-updates-$(date +%Y-%m-%d)    # never bump deps on main
pnpm -v                                              # must match packageManager
pnpm config get minimumReleaseAge                    # must print 10080
```

If the cooldown prints `undefined`, a pnpm upgrade has changed how settings
are read. Stop and fix that before updating anything.

Then run the baseline gate. If it's red, stop and report. Don't layer updates
on a broken tree.

### 2. Survey and categorize

```bash
pnpm outdated
pnpm audit                   # known vulnerabilities, indirect packages included
```

Sort every outdated package into a tier:

- **Tier 1, safe in-range:** patch and minor bumps of small packages
  (`postcss`, `@types/*`, `@tailwindcss/typography`, `marked` minors).
- **Tier 2, isolate:** in-range minors of `astro` together with its
  integrations (`@astrojs/mdx`, `@astrojs/rss`), and of Tailwind
  (`tailwindcss` and `@tailwindcss/postcss` move together; keep them equal).
- **Tier 3, majors:** anything that crosses a major (`astro` 5 → 6, `marked`,
  `@astrojs/mdx`). These need range edits and the migration guide.

### 3. Tier 1: batch the safe ones (1 commit)

```bash
pnpm update <pkgA> <pkgB> ...
```

Run the gate, then commit as `chore(deps): update low-risk minor & patch versions`.

### 4. Tier 2: isolate (1 commit each)

```bash
pnpm update astro @astrojs/mdx @astrojs/rss    # → chore(deps): update astro 5.13 → 5.x
pnpm update tailwindcss @tailwindcss/postcss   # → chore(deps): update tailwindcss 4.1 → 4.x
```

Skim the release notes, run the gate plus the dev-server look, then commit.

### 5. Tier 3: majors, one per commit

Bump the range explicitly (a caret range won't cross a major), read the
migration guide, fix the fallout, run the gate, and commit.

```bash
pnpm update astro@^N    # read docs.astro.build's upgrade guide for N
```

Points specific to this site:

- **Astro majors** must move with a matching `@astrojs/mdx` major (check its
  `astro` peer range). Read the upgrade guide at
  `docs.astro.build/en/guides/upgrade-to/v<N>/`, and also check the major's
  `engines.node` against `.nvmrc`.
- **Diff the build against `main`, not just the gate.** A green build has
  hidden real regressions here. Build `main` in a scratch worktree
  (`git worktree add <scratchpad>/main-wt main`, then `pnpm install` and
  `pnpm build` there), and diff `dist/` page by page once hashed asset names
  are stripped. RSS feeds should be byte-identical. Expect to explain every
  remaining diff.
- **`astro.config.mjs` pins two defaults on purpose** (the 5 → 7 run,
  2026-12-04). `mdx({ gfm: true })`: with Astro 6.4, MDX inherits an unset
  `markdown.gfm` and stops autolinking bare URLs in `.mdx` posts.
  `compressHTML: true`: Astro 7's `'jsx'` default strips whitespace between
  inline elements. Re-check both whenever Astro or MDX moves a major.
- The post route (`thoughts/[...thought].astro`) uses `import.meta.glob`,
  not the collection. The RSS routes use the collection (`glob` loader, ids
  `YYYY/MM/<slug>`). The feeds carry no full post content, and never have.
- **`marked`** renders the content license in `src/utils/license.ts`. Check
  that `dist/terms/index.html` is unchanged after a bump.
- If a major breaks something that can't be resolved quickly, leave it for
  its own PR rather than blocking the rest.

### 6. Indirect dependencies, audit-driven (1 commit)

Do this after the direct bumps, since those reshape the dependency tree.
Name each package the audit flags, **one per command**: given many names at
once, pnpm may move none of them.

```bash
names() { pnpm audit --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log([...new Set(Object.values(JSON.parse(s).advisories).map(a=>a.module_name))].join("\n")))'; }
names | while read -r n; do pnpm update "$n"; done
pnpm audit
```

Read the names line by line as above, not with `for n in $(names)`. zsh
doesn't split an unquoted substitution, so that loop would pass every name as
one argument. Whatever is left is pinned by a parent's range. Forcing it with
`overrides` is David's call. This is a static site, so a dev-time-only
advisory (build tooling) rarely justifies it. Run the gate and commit as
`chore(deps): refresh indirect dependencies flagged by pnpm audit`, with the
cleared and remaining advisories listed in the body.

### 7. Hand-set pins (1 commit each)

- **pnpm** (`packageManager` in `package.json`): the cooldown doesn't apply
  to pnpm itself, so pick the newest release of the same major that is at
  least 7 days old (`npm view pnpm time --json`). Write it in by hand, then
  run `pnpm install`, which rewrites the pnpm pin at the top of
  `pnpm-lock.yaml`. Commit as `chore(deps): update pnpm <old> → <new>`.
  Don't use `pnpm self-update`: it installs a second pnpm alongside the one
  nvm's Node carries. A new pnpm major is David's call. Read every major's
  release notes in between, and check that `pnpm-workspace.yaml`'s keys
  (`minimumReleaseAge`, `allowBuilds`, `publicHoistPattern`) still exist.
- **New install scripts:** an install that fails with
  `ERR_PNPM_IGNORED_BUILDS` names a dependency that `allowBuilds` doesn't
  list. Add it there with `false`, unless it doesn't work without its script.
- **GitHub Actions** in `.github/workflows/rss-smoke-test.yml`
  (`actions/checkout`, `pnpm/action-setup`, `actions/setup-node`): bump to
  their current majors, as `chore(ci): update actions`.

### 8. Finalize

```bash
pnpm dedupe
# run the gate one last time
git push -u origin HEAD
```

Open a PR against `main` and let CI's RSS smoke test run on it. Cloudflare
Pages also builds the branch and comments a preview URL: open it and check
the same pages as the dev-server look. Then tick
"Update node version" and "Update all packages" under *Fast follows* in
`docs/PROJECT_PLAN.md` if this run did them.

## Abandoning an update before it's committed

```bash
git checkout -- package.json pnpm-lock.yaml
pnpm install
```

## Rollback

Each tier is its own verified commit, so a regression found later is fixed
by `git revert <sha>` on exactly that commit.

## Quick reference

| Step | Command |
|---|---|
| Node check | `cat .nvmrc; nvm version-remote --lts` |
| Cooldown check | `pnpm config get minimumReleaseAge` (expect `10080`) |
| pnpm itself | `packageManager` → `pnpm@<version>`, then `pnpm install` |
| Survey | `pnpm outdated && pnpm audit` |
| In-range update | `pnpm update [pkg...]` |
| Cross-major update | `pnpm update pkg@^N` |
| Indirect refresh | `pnpm update <name>`, one name per command |
| Gate | `pnpm build` + the two RSS `grep`s |
| Abandon | `git checkout -- package.json pnpm-lock.yaml && pnpm install` |
