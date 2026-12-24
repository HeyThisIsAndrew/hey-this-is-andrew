# andrew-sites

Andrew's website builder. One repository holds the **building blocks**
(`packages/`) and the **sites made from them** (`sites/`). A new site is a
copy of the starter, given its own colours and content. It never gets its
own copy of the blocks, so a fix to a block reaches every site at once.

```
packages/ui/              shared building blocks (accordion, nav, footer, ...)
packages/tokens/          shared design values (colours, fonts, spacing)
sites/hey-this-is-andrew/ the personal site (live on GitHub Pages)
templates/site-starter/   the starting point for every new site
```

(The repository is still named `hey-this-is-andrew` on GitHub. Renaming it
to `andrew-sites` is your call; see "Renaming" below.)

## Day to day (the personal site)

Everything below runs in Terminal, from this folder
(`cd ~/Documents/UpSkill_Projects/hey-this-is-andrew`). Paste one command
at a time, and never paste lines that start with `#`.

### Once per computer

1. Node.js 22 or newer. Check with `node -v`; install from
   <https://nodejs.org> if it is missing or older.
2. That's it. `./site` installs everything else the first time you run it.

### The commands

| command | what it does |
| --- | --- |
| `./site [site-name] review` | the one to remember: gets the latest from GitHub, installs, downloads the photos and starts the site |
| `./site [site-name] review <branch>` | same, for a branch someone pushed for you to look at (e.g. `./site review claude/personal-site-visual-fixes`) |
| `./site [site-name] dev` | just starts the site (when everything is already installed) |
| `./site [site-name] photos` | downloads the "Shot on the job" photos for your local copy |
| `./site [site-name] clean` | removes the downloaded photos again (see "Before you commit") |
| `./site [site-name] check` | runs the same checks GitHub runs before it publishes |

While the site is running:

- open <http://localhost:3000> on the Mac;
- on your iPhone (same Wi-Fi), open the **Network** address it prints,
  e.g. `http://192.168.50.104:3000`;
- edits you save show up in the browser straight away;
- **Ctrl+C** stops it ("Site stopped." means it closed normally).

### Before you commit or switch branches

Run `./site [site-name] clean`. The photo download changes a few files that should
never be committed (the photos themselves, `instagram-feed.json`,
`instagram-media-todo.md`). `./site [site-name] review` cleans up by itself first.
A `package-lock.json` only appears if someone ran `npm install` by
mistake; it is ignored by git, delete it whenever you see it.

### Publishing

The live site is <https://hey-this-is-andrew.heythisisandrewb.workers.dev/>. The old GitHub Pages address forwards there.
Anything that lands on `main` publishes itself in about two minutes; the
**Actions** tab on GitHub shows the progress (green tick = live). Branches
never publish, which is why `./site [site-name] review <branch>` exists.

### If something goes wrong

| you see | do this |
| --- | --- |
| `zsh: permission denied: ./site` | `chmod +x site`, then try again |
| `command not found: pnpm` | use the `./site` commands, or put `corepack ` in front (`corepack pnpm install`). To make plain `pnpm` work everywhere, run `sudo corepack enable` once (it asks for your Mac password) |
| `corepack: command not found` | newer Node versions no longer include it: `npm install -g corepack`, then try again |
| `Stopped: git checkout ... did not finish` | you have unsaved edits; commit them, or run `git stash`, then try again |
| photos show "could not be loaded" | the photo links expire (the current set on 2026-10-05). Set the token first: `export CCC_INSTAGRAM_ACCESS_TOKEN=...` (your Capture Create Caffeinate token from Meta for Developers; GitHub never shows a saved secret again), then `./site [site-name] photos`. Without it the live site is unaffected: GitHub has its own copy |
| anything else | copy the whole Terminal output and send it to Claude |

## Add a new site in five steps

**1. Copy the starter.** From this folder:

```sh
corepack pnpm new-site my-new-site
```

This creates `sites/my-new-site/` and installs it. Use lowercase letters,
numbers and dashes in the name.

**2. Set the brand colours.** Open `sites/my-new-site/src/styles/theme.css`
and change `--brand` to the site's accent colour. Everything else (fonts,
spacing, the dark background) comes from the shared tokens; change a value
here only if this site needs it different. Replace
`src/assets/logo.svg` and `public/favicon.svg` with the site's own.

**3. Add the content.** Run `corepack pnpm --filter my-new-site dev` and
open `http://localhost:4321/local-cms`. The local CMS edits the posts and the
accordion's brand panels (headline, one-line description, button text and
link, image). Save writes `src/data/posts.json` or `src/data/panels.json`;
commit and push. No code. The CMS exists only under `dev`: a build never
contains it.

**4. Add the site data.** Open `sites/my-new-site/src/data/site.ts` (name,
tagline, menu links, social links). The menu and the footer both read it, so
they always match.

**5. Deploy.** Commit and push to `main`. The new site already has its own
Cloudflare Worker set up (`wrangler.jsonc` and the `cloudflare` block in its
`package.json`), so `.github/workflows/cloudflare.yml` builds and deploys it to
`https://my-new-site.heythisisandrewb.workers.dev` on its own. Every later push
that touches the site redeploys it. Details: `CLOUDFLARE.md`.

Preview any site locally first: `corepack pnpm --filter my-new-site dev`.

## Cookies and accessibility (every site)

Every site has the shared cookie bar, "Cookie settings" and an Accessibility
page, and a new site gets them from the starter.

- **Trackers.** Each site lists its own in `src/data/trackers.ts`. Nothing on
  the list loads until a visitor taps Accept. An empty list means the bar never
  shows. Never paste a tracking script anywhere else. When you add one, update
  the site's Privacy page too.
- **Videos and embeds** that would start by themselves wait for the answer with
  `whenAllowed()` from `@andrew/ui/consent/consent`.
- **The check.** `pnpm build:sites`, then `pnpm test:sites`, opens every page of
  every site at phone and desktop size. It fails if anything tracks before
  Accept or breaks WCAG 2.2 AA. It runs on every pull request.

## pnpm commands (whole workspace)

These need pnpm: put `corepack ` in front if `pnpm` alone is not found.

| command | what it does |
| --- | --- |
| `pnpm install` | installs everything |
| `pnpm build` | builds every site and the starter (a quick "is anything broken?") |
| `pnpm test` | runs every site's checks |
| `pnpm new-site <name>` | makes a new site from the starter |
| `pnpm build:sites` | builds every site the way it is served |
| `pnpm test:sites` | checks tracking and accessibility on every page |
| `pnpm cf list` / `pnpm cf deploy <site>` | Cloudflare sites, and deploying one by hand (`CLOUDFLARE.md`) |
| `pnpm --filter <site> dev` | runs one site locally |

The `./site` commands above also exist as `pnpm review`, `pnpm dev`,
`pnpm photos`, `pnpm clean` and `pnpm check`; the only difference is that
pnpm prints an `ELIFECYCLE` line when you stop the site with Ctrl+C. It is
harmless, and `./site` does not print it.

## Renaming

Renaming the GitHub repository changes the personal site's address from
`heythisisandrew.github.io/hey-this-is-andrew/` to
`heythisisandrew.github.io/<new-name>/`. If you rename it, set
`ASTRO_BASE=/<new-name>/` in `.github/workflows/deploy.yml` (or move the site
to a custom domain) so its links keep working.

## Where things are explained

`ARCHITECTURE.md` covers how the pieces fit, what each shared block does, how
theming works, and why each block is shared or kept in its site.
