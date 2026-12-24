import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {
  BRAND_PROFILES,
  assertProfileIsolation,
  fromApi,
  normalizeMediaUrlForDiff,
  pruneOrphanedMedia,
  resolveProfile,
  runInstagramSync,
  sanitizeRowForPersistence,
  stableFeedSignature,
} from './sync-instagram.mjs';
import { ACCOUNTS, refreshAccount } from './refresh-instagram-token.mjs';

async function tinyJpegBuffer() {
  return sharp({
    create: { width: 16, height: 20, channels: 3, background: { r: 120, g: 80, b: 40 } },
  })
    .jpeg()
    .toBuffer();
}

test('BRAND_PROFILES strictly isolate CCC and STM without guessing an STM handle', () => {
  assertProfileIsolation(BRAND_PROFILES.ccc, BRAND_PROFILES, {});
  assertProfileIsolation(BRAND_PROFILES.stm, BRAND_PROFILES, {});

  assert.notEqual(BRAND_PROFILES.ccc.tokenEnv, BRAND_PROFILES.stm.tokenEnv);
  assert.notEqual(BRAND_PROFILES.ccc.userIdEnv, BRAND_PROFILES.stm.userIdEnv);
  assert.notEqual(BRAND_PROFILES.ccc.feedFile, BRAND_PROFILES.stm.feedFile);
  assert.notEqual(BRAND_PROFILES.ccc.assetsDir, BRAND_PROFILES.stm.assetsDir);
  assert.notEqual(BRAND_PROFILES.ccc.reelsDir, BRAND_PROFILES.stm.reelsDir);
  assert.notEqual(BRAND_PROFILES.ccc.todoFile, BRAND_PROFILES.stm.todoFile);

  // STM must never guess an Instagram handle or fall back to "me"
  assert.equal(BRAND_PROFILES.stm.requireUserId, true);
  assert.equal(JSON.stringify(BRAND_PROFILES.stm).includes('sipthemagic'), false);

  // Cross-brand user ID collision fails closed
  assert.throws(
    () =>
      resolveProfile('stm', {
        CCC_INSTAGRAM_USER_ID: '17841400000000001',
        STM_INSTAGRAM_USER_ID: '17841400000000001',
      }),
    /Cross-brand user ID collision/,
  );
});

test('missing STM token skips cleanly without reading CCC token or touching disk', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-stm-skip-'));
  try {
    let fetchCalls = 0;
    const res = await runInstagramSync({
      profile: 'stm',
      execute: true,
      root: tmpDir,
      envSource: {
        CCC_INSTAGRAM_ACCESS_TOKEN: 'ccc-secret-must-never-be-read',
        CCC_INSTAGRAM_USER_ID: '111',
      },
      fetchImpl: async () => {
        fetchCalls += 1;
        throw new Error('Should never fetch');
      },
      log: () => {},
      warn: () => {},
    });

    assert.equal(res.ok, true);
    assert.equal(res.skipped, true);
    assert.equal(fetchCalls, 0);
    assert.equal(fs.existsSync(path.join(tmpDir, BRAND_PROFILES.stm.feedFile)), false);
    assert.equal(fs.existsSync(path.join(tmpDir, BRAND_PROFILES.ccc.feedFile)), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CDN signature churn does not trigger rewrite and expiring URLs are stripped once self-hosted', () => {
  const urlDay1 = 'https://scontent.cdninstagram.com/v/t51/photo.jpg?oh=AAA&oe=6B111111';
  const urlDay2 = 'https://scontent.cdninstagram.com/v/t51/photo.jpg?oh=BBB&oe=6B222222';
  assert.equal(normalizeMediaUrlForDiff(urlDay1), normalizeMediaUrlForDiff(urlDay2));

  const cached = [{ id: '1', brand: 'sip-the-magic', caption: 'Park day', localImage: 'stm-instagram/1.webp', timestamp: '2026-12-01T00:00:00Z' }];
  const next = [{ id: '1', brand: 'sip-the-magic', caption: 'Park day', localImage: 'stm-instagram/1.webp', timestamp: '2026-12-01T00:00:00Z', url: urlDay2, videoUrl: 'https://cdn/reel.mp4?oe=1' }];
  assert.equal(stableFeedSignature(cached), stableFeedSignature(next));

  const persisted = sanitizeRowForPersistence(next[0]);
  assert.equal('videoUrl' in persisted, false);
  assert.equal('url' in persisted, false);
});

test('API outage retains existing cached feed and local WebPs; orphan pruning stays scoped to active profile dir', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-isolation-'));
  try {
    const stmFeedPath = path.join(tmpDir, BRAND_PROFILES.stm.feedFile);
    const stmAssetsDir = path.join(tmpDir, BRAND_PROFILES.stm.assetsDir);
    const cccAssetsDir = path.join(tmpDir, BRAND_PROFILES.ccc.assetsDir);
    fs.mkdirSync(path.dirname(stmFeedPath), { recursive: true });
    fs.mkdirSync(stmAssetsDir, { recursive: true });
    fs.mkdirSync(cccAssetsDir, { recursive: true });

    const jpg = await tinyJpegBuffer();
    fs.writeFileSync(path.join(stmAssetsDir, 'kept-stm.webp'), jpg);
    fs.writeFileSync(path.join(stmAssetsDir, 'orphan-stm.webp'), jpg);
    fs.writeFileSync(path.join(cccAssetsDir, 'kept-ccc.webp'), jpg);
    fs.writeFileSync(
      stmFeedPath,
      JSON.stringify([
        {
          id: 'kept-stm',
          brand: 'sip-the-magic',
          caption: 'Original',
          permalink: 'https://www.instagram.com/p/kept/',
          mediaType: 'IMAGE',
          timestamp: '2026-12-01T00:00:00Z',
          localImage: 'stm-instagram/kept-stm.webp',
        },
      ]),
    );

    // Expired/error token retains everything including orphan
    const failRes = await runInstagramSync({
      profile: 'stm',
      execute: true,
      root: tmpDir,
      envSource: { STM_INSTAGRAM_ACCESS_TOKEN: 'expired', STM_INSTAGRAM_USER_ID: '999' },
      fetchImpl: async () => ({ ok: false, status: 401 }),
      log: () => {},
      warn: () => {},
    });
    assert.equal(failRes.apiStatus, 'error');
    assert.equal(failRes.count, 1);
    assert.equal(fs.existsSync(path.join(stmAssetsDir, 'kept-stm.webp')), true);
    assert.equal(fs.existsSync(path.join(stmAssetsDir, 'orphan-stm.webp')), true);
    assert.equal(fs.existsSync(path.join(cccAssetsDir, 'kept-ccc.webp')), true);

    // Authoritative success prunes ONLY orphan inside stmAssetsDir, never touches cccAssetsDir
    const okRes = await runInstagramSync({
      profile: 'stm',
      execute: true,
      root: tmpDir,
      envSource: { STM_INSTAGRAM_ACCESS_TOKEN: 'valid', STM_INSTAGRAM_USER_ID: '999' },
      fetchImpl: async (url) => {
        if (url.includes('graph.instagram.com')) {
          return {
            ok: true,
            json: async () => ({
              data: [
                {
                  id: 'kept-stm',
                  caption: 'Original',
                  media_type: 'IMAGE',
                  media_url: 'https://scontent.cdninstagram.com/v/kept.jpg?oh=NEW&oe=999',
                  permalink: 'https://www.instagram.com/p/kept/',
                  timestamp: '2026-12-01T00:00:00Z',
                },
              ],
            }),
          };
        }
        return { ok: true, arrayBuffer: async () => jpg };
      },
      log: () => {},
      warn: () => {},
    });
    assert.equal(okRes.apiStatus, 'ok');
    assert.deepEqual(okRes.pruned, ['orphan-stm.webp']);
    assert.equal(fs.existsSync(path.join(stmAssetsDir, 'orphan-stm.webp')), false);
    assert.equal(fs.existsSync(path.join(cccAssetsDir, 'kept-ccc.webp')), true);

    // Verify pruneOrphanedMedia directly
    assert.deepEqual(pruneOrphanedMedia(cccAssetsDir, [{ localImage: 'instagram/kept-ccc.webp' }]), []);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('STM keeps carousel parent ID with slides while CCC preserves child ID compatibility', () => {
  const carousel = [
    {
      id: 'parent100',
      caption: 'Carousel post',
      media_type: 'CAROUSEL_ALBUM',
      permalink: 'https://www.instagram.com/p/car/',
      timestamp: '2026-12-10T00:00:00Z',
      children: {
        data: [
          { id: 'child1', media_type: 'IMAGE', media_url: 'https://cdn/1.jpg' },
          { id: 'child2', media_type: 'IMAGE', media_url: 'https://cdn/2.jpg' },
        ],
      },
    },
  ];

  const stmRows = fromApi(carousel, BRAND_PROFILES.stm);
  assert.equal(stmRows[0].id, 'parent100');
  assert.equal(stmRows[0].brand, 'sip-the-magic');
  assert.equal(stmRows[0].slides.length, 2);

  const cccRows = fromApi(carousel, BRAND_PROFILES.ccc);
  assert.equal(cccRows[0].id, 'child1');
  assert.equal(cccRows[0].parentId, 'parent100');
  assert.equal(cccRows[0].brand, 'capture-create-caffeinate');
});

test('refresh-instagram-token includes optional STM secret and never logs token values', async () => {
  const stmAccount = ACCOUNTS.find((a) => a.env === 'STM_INSTAGRAM_ACCESS_TOKEN');
  assert.ok(stmAccount);
  assert.equal(stmAccount.required, false);

  const logs = [];
  const errors = [];
  const skip = await refreshAccount(stmAccount, {
    envSource: {},
    log: (m) => logs.push(m),
    logError: (m) => errors.push(m),
  });
  assert.equal(skip.ok, true);
  assert.equal(skip.skipped, true);

  const secret = 'SUPER_SECRET_TOKEN_NEVER_PRINT';
  const rotated = await refreshAccount(stmAccount, {
    envSource: { STM_INSTAGRAM_ACCESS_TOKEN: secret },
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ access_token: 'ROTATED_TOKEN_NEVER_PRINT', expires_in: 5184000 }),
    }),
    log: (m) => logs.push(m),
    logError: (m) => errors.push(m),
  });
  assert.equal(rotated.ok, false);
  const combined = [...logs, ...errors].join('\n');
  assert.equal(combined.includes(secret), false);
  assert.equal(combined.includes('ROTATED_TOKEN_NEVER_PRINT'), false);
});
