import { fileURLToPath } from 'node:url';
import { RELAY_URL, SUBSTACK_URL } from '../automation/publication.mjs';
import { syncSubstackArticles } from '../../../packages/content-pipeline/src/substack/sync.ts';

await syncSubstackArticles({
  publicationUrl: SUBSTACK_URL,
  relayUrl: process.env.SUBSTACK_RELAY_URL || RELAY_URL,
  snapshotPath: fileURLToPath(new URL('../src/data/articles.json', import.meta.url)),
  transform: { timeZone: 'America/Los_Angeles' },
  execute: process.argv.includes('--execute'),
});
