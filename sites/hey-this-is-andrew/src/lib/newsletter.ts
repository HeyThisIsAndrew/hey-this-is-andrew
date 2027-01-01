import { SUBSTACK_URL } from '../../automation/publication.mjs';
// Newsletter integration point.
//
// Today the signup completes on Substack (a real, working path, no fake
// form). To connect a direct email provider later, swap NEWSLETTER_HANDLER
// for one that POSTs to the provider's endpoint; the UI stays untouched.
//
//   provider: 'substack' -> opens the Substack subscribe page in a new tab.
//   provider: 'direct'   -> POSTs { email } to NEWSLETTER_ENDPOINT.
export const NEWSLETTER_PROVIDER: 'substack' | 'direct' =
  import.meta.env.PUBLIC_NEWSLETTER_PROVIDER === 'direct' ? 'direct' : 'substack';

export { SUBSTACK_URL };
export const SUBSTACK_SUBSCRIBE_URL = `${SUBSTACK_URL}/subscribe`;

/** Direct Kit v4 double opt-in endpoint (active when NEWSLETTER_PROVIDER === 'direct'). */
export const NEWSLETTER_ENDPOINT: string = '/api/subscribe';

export function newsletterSubscribeUrl(email: string): string {
  const clean = email.trim();
  // Substack honours ?email= as a prefill on the subscribe page; if it
  // ever stops, the user still lands on a working subscribe form.
  return clean
    ? `${SUBSTACK_SUBSCRIBE_URL}?email=${encodeURIComponent(clean)}`
    : SUBSTACK_SUBSCRIBE_URL;
}
