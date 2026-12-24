import type { Tracker } from '@andrew/ui/consent/trackers';

/**
 * Everything on this site that tracks a visitor. A new site starts with
 * nothing, so no cookie bar shows.
 *
 * Adding a tracker? Put it here and nowhere else. The shared cookie bar then
 * asks first, and loads it only after Accept. Say so on the privacy page too.
 */
export const TRACKERS: Tracker[] = [];
