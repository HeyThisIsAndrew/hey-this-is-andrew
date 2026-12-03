// Guard: audit-dist.mjs srcset parser preserves commas inside CDN URLs.
// Run: node scripts/audit-dist.test.mjs (npm test)
import assert from 'node:assert/strict';
import { parseSrcsetUrls } from './audit-dist.mjs';

// 1. Multi-candidate Substack CDN srcset with internal commas and width descriptors
const substack400 =
  'https://substackcdn.com/image/fetch/$s_!7TMQ!,f_auto,q_auto:eco,fl_progressive:steep,w_400,c_limit/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F81a2cce6-041e-4d17-b932-9177372d0451_1920x1080.jpeg';
const substack600 =
  'https://substackcdn.com/image/fetch/$s_!7TMQ!,f_auto,q_auto:eco,fl_progressive:steep,w_600,c_limit/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F81a2cce6-041e-4d17-b932-9177372d0451_1920x1080.jpeg';
const substack2000 =
  'https://substackcdn.com/image/fetch/$s_!7TMQ!,f_auto,q_auto:eco,fl_progressive:steep,w_2000,c_limit/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F81a2cce6-041e-4d17-b932-9177372d0451_1920x1080.jpeg';

assert.deepEqual(
  parseSrcsetUrls(`${substack400} 400w, ${substack600} 600w, ${substack2000} 2000w`),
  [substack400, substack600, substack2000],
  'preserves commas inside Substack CDN URLs with width descriptors',
);

// 2. Local multi-candidate srcset with width descriptors
assert.deepEqual(
  parseSrcsetUrls('/hey-this-is-andrew/_astro/a.webp 640w, /hey-this-is-andrew/_astro/b.webp 1280w'),
  ['/hey-this-is-andrew/_astro/a.webp', '/hey-this-is-andrew/_astro/b.webp'],
  'parses local srcset candidates with width descriptors',
);

// 3. Descriptorless candidates and single URL
assert.deepEqual(
  parseSrcsetUrls('/a.png, /b.png 2x'),
  ['/a.png', '/b.png'],
  'strips trailing comma from descriptorless candidate before next candidate',
);
assert.deepEqual(
  parseSrcsetUrls('/hey-this-is-andrew/logo.png'),
  ['/hey-this-is-andrew/logo.png'],
  'parses single local URL without descriptor',
);

// 4. Single external URL containing internal commas with no descriptor
assert.deepEqual(
  parseSrcsetUrls(substack400),
  [substack400],
  'preserves single external URL with internal commas and no descriptor',
);

// 5. Mixed valid external comma-containing URL + broken local path
assert.deepEqual(
  parseSrcsetUrls(`${substack400} 400w, /hey-this-is-andrew/missing.webp 800w`),
  [substack400, '/hey-this-is-andrew/missing.webp'],
  'extracts local candidate intact alongside external comma-containing URL',
);

// 6. Extra whitespace, newlines, and redundant commas
assert.deepEqual(
  parseSrcsetUrls(`\n  ${substack400} 400w ,\n  , /hey-this-is-andrew/_astro/c.webp   1.5x ,\n`),
  [substack400, '/hey-this-is-andrew/_astro/c.webp'],
  'handles extra whitespace, newlines, and redundant commas',
);

console.log('audit-dist.test: ok');
