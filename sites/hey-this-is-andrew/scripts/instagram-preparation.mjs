// Shared by the two offline CLIs. No Worker imports this module or its output.
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { openRenderer, sizes } from './instagram-card.mjs';

export function previewOptions() {
  const string = { type: 'string' };
  const { values } = parseArgs({ options: {
    story: string, video: string, ratio: string, art: string, title: string, out: string, list: { type: 'boolean' },
  } });
  if (!values.story && (values.video || values.art || values.title)) {
    throw new Error('Choose --story before specifying --video, --art or --title.');
  }
  return values;
}

export function listStories(stories) {
  for (const s of stories) {
    console.log(`--story ${s.guid}${s.video ? ' --video ' + s.video : ''}  ${s.title}${s.art ? '' : ' (needs --art)'}`);
  }
  console.log('Choose --ratio both (default), auto, 3:4 or 4:3. Optional --art FILE, --title TEXT, --out DIRECTORY.');
}

export function findStory(stories, { story, video }) {
  const match = stories.find(s => s.guid === story && s.video === video);
  if (!match) throw new Error('No matching personal release or embedded video. Rebuild and check --list.');
  return match;
}

export function ratioPlan(kind, { width, height }, ratio = 'both') {
  const recommended = kind === 'video' && width > height ? '4:3' : '3:4';
  const selected = ratio === 'both' || ratio === 'auto' ? recommended : ratio;
  if (!Object.hasOwn(sizes, selected)) throw new Error('Choose --ratio both, auto, 3:4 or 4:3.');
  return { recommended, selected, render: ratio === 'both' ? Object.keys(sizes) : [selected] };
}

export async function prepareInstagram(story, options, caption) {
  const art = options.art || story.art;
  if (!art) throw new Error('Supply the original local image with --art FILE.');
  // Use the final input, including a replacement still and its EXIF rotation.
  const { autoOrient } = await sharp(art).metadata();
  const plan = ratioPlan(story.kind, autoOrient, options.ratio);
  const folder = caption ? '../verification/instagram/social/' : '../verification/instagram/';
  const out = resolve(options.out || fileURLToPath(new URL(folder, import.meta.url)));
  await mkdir(out, { recursive: true });
  const stem = [story.kind, story.guid, story.video].filter(Boolean).join('-').replace(/[^\w-]/g, '-');
  const title = options.title ?? story.title;
  const renderer = await openRenderer();
  const files = {};
  try {
    for (const ratio of plan.render) {
      const { jpeg } = await renderer.render({ ...story, title }, art, ratio);
      const file = resolve(out, stem + '-' + ratio.replace(':', 'x') + '.jpg');
      await writeFile(file, jpeg);
      files[ratio] = file;
      console.log(`Instagram ${ratio}${ratio === plan.selected ? ' (selected)' : ''}  ${file}`);
    }
  } finally { await renderer.close(); }
  console.log(`Recommended ${plan.recommended} for this ${story.kind}. Selected ${plan.selected}.`);
  if (caption) {
    // A local handoff for manual review. Never attach both renderings or
    // substitute a local path into the Worker's HTTPS image field.
    const draft = {
      status: 'previewed', story: story.guid, video: story.video, title, caption,
      recommended: plan.recommended, ratio: plan.selected, image: files[plan.selected],
    };
    const file = resolve(out, stem + '.draft.json');
    await writeFile(file, JSON.stringify(draft, null, 2) + '\n');
    console.log('Instagram draft for manual review  ' + file);
  }
}
