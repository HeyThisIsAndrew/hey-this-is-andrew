import { BUFFER_API, PLATFORM_SECRETS, blueskySession } from './platforms.mjs';

// Account reads only. Never submit a post, build a container, or echo an
// upstream error (it may contain credentials). Bluesky creates a login session.
export async function checkAccounts(platforms, env, fetchImpl = fetch) {
  async function read(url, token, query) {
    const response = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(query && { method: 'POST', body: JSON.stringify({ query }) }),
      redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok || result.errors?.length || result.error) throw new Error();
    return result;
  }

  async function channels() {
    const query = async q => (await read(BUFFER_API, env.BUFFER_API_KEY, q)).data;
    const { account } = await query('query { account { organizations { id } } }');
    const list = [];
    for (const org of account.organizations) {
      const data = await query(`query { channels(input: { organizationId: ${JSON.stringify(org.id)} }) { id service } }`);
      list.push(...data.channels);
    }
    return list;
  }

  const version = env.GRAPH_API_VERSION || 'v24.0';
  let buffer;
  const results = [];
  for (const platform of platforms) {
    const missing = PLATFORM_SECRETS[platform].filter(key => !env[key]?.trim());
    if (missing.length) {
      results.push({ platform, ok: false, message: 'missing ' + missing.join(', ') });
      continue;
    }
    try {
      let ok = false;
      if (platform === 'facebook') {
        const page = await read(`https://graph.facebook.com/${version}/me?fields=id,name,category`, env.FB_PAGE_ACCESS_TOKEN);
        ok = Boolean(page.category && page.id === env.FB_PAGE_ID);
      } else if (platform === 'instagram') {
        const login = env.IG_GRAPH_HOST === 'graph.instagram.com';
        const url = login ? `https://graph.instagram.com/${version}/me?fields=user_id,username`
          : `https://graph.facebook.com/${version}/${env.IG_USER_ID}?fields=id,username`;
        const account = await read(url, env.IG_ACCESS_TOKEN);
        ok = (login ? account.user_id : account.id) === env.IG_USER_ID &&
          (!env.IG_USERNAME || account.username === env.IG_USERNAME);
      } else if (platform === 'threads') {
        const account = await read('https://graph.threads.net/v1.0/me?fields=id,username', env.THREADS_ACCESS_TOKEN);
        ok = account.id === env.THREADS_USER_ID;
      } else if (platform === 'bluesky') {
        ok = Boolean((await blueskySession(env, fetchImpl)).did);
      } else {
        const id = env[`BUFFER_${platform.toUpperCase()}_CHANNEL_ID`];
        const services = platform === 'x' ? ['twitter', 'x'] : [platform];
        ok = (await (buffer ??= channels())).some(c => c.id === id && services.includes(c.service));
      }
      results.push({ platform, ok, message: ok ? 'account matched (delivery untested)' : 'account or service mismatch' });
    } catch {
      results.push({ platform, ok: false, message: 'account check failed, verify credentials and permissions' });
    }
  }
  return results;
}
