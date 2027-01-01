// Run after Astro prerenders the Cloudflare assets, before Wrangler uploads
// them. Read only public release data. Local draft directories are never inputs.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { storiesFor } from './instagram-stories.mjs';
import { openRenderer } from './instagram-card.mjs';
import { ratioPlan } from './instagram-preparation.mjs';
import { cardUrl, fingerprint } from '../automation/instagram-cards.mjs';

async function build() {
  const root = new URL('../dist/client/', import.meta.url);
  const file = new URL('dispatch.json', root);
  const feed = JSON.parse(await readFile(file, 'utf8'));
  const stories = storiesFor(feed);
  const directory = new URL('dispatch/instagram/', root);
  await mkdir(directory, { recursive: true });
  // The production CI job skips browser downloads during pnpm install.
  if (process.env.GITHUB_ACTIONS === 'true') {
    const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
    execFileSync(process.execPath, [cli, 'install', 'chromium', '--only-shell'], {
      stdio: 'inherit', env: { HOME: process.env.HOME, PATH: process.env.PATH },
    });
  }
  const renderer = await openRenderer();
  let count = 0;
  try {
    for (const item of feed.items) {
      delete item.instagramImageUrl;
      item.instagramCards = [];
      for (const story of stories.filter(s => s.guid === item.guid)) {
        if (!story.art) {
          console.warn(`Instagram artwork unavailable for ${item.guid}. Supply a public original.`);
          continue;
        }
        const { autoOrient } = await sharp(story.art).metadata();
        const plan = ratioPlan(story.kind, autoOrient);
        for (const ratio of plan.render) {
          const { jpeg } = await renderer.render(story, story.art, ratio);
          const card = {
            kind: story.kind, video: story.video, ratio, recommended: ratio === plan.recommended,
            sha: await fingerprint(jpeg),
          };
          card.url = await cardUrl(feed.home, item, card);
          await writeFile(new URL(card.url.split('/').at(-1), directory), jpeg);
          item.instagramCards.push(card);
          if (!story.video && card.recommended) item.instagramImageUrl = card.url;
          count++;
        }
      }
    }
  } finally { await renderer.close(); }
  await writeFile(file, JSON.stringify(feed));
  console.log(`Hosted Instagram assets: ${count} JPEGs for ${feed.items.length} releases.`);
}

if (process.env.CF_WORKERS === '1') await build();
