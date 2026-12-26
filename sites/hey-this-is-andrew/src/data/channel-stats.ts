/**
 * Shared own-channel highlight stats used on both the homepage proof strip
 * and the UGC page so value, attribution, and snapshot date stay in sync.
 */
export const CHANNEL_STATS_AS_OF = 'December 22, 2026';

export const TIKTOK_HIGHLIGHT = {
  value: '153.8K',
  homeLabel: 'Views on one TikTok',
  homeNote: `Best Camera of 2024 on TikTok, ${CHANNEL_STATS_AS_OF}`,
  ugcLabel: 'Views on Best Camera of 2024, TikTok',
} as const;

export const FIRST_FLASH_HIGHLIGHT = {
  value: '87.5K',
  ugcLabel: 'Views on First Flash, TikTok and Shorts',
} as const;
