// Change only this origin after the owner confirms the new publication URL.
// Never use the hostname as the identity of a story.
export const SUBSTACK_URL = 'https://thisiscoffeetalk.substack.com';
export const SUBSTACK_HANDLE = new URL(SUBSTACK_URL).hostname.split('.')[0];
export const RELAY_URL = `https://andrew-substack-relay.heythisisandrewb.workers.dev/posts/${SUBSTACK_HANDLE}`;
