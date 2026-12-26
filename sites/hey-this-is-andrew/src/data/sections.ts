export type PageSection = { id: string; label: string; kicker?: string };

export const HOME_SECTIONS: PageSection[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'directory', label: 'Brands' },
  { id: 'latest-videos', label: 'Latest' },
  { id: 'building', label: "What I'm building" },
  { id: 'experience', label: 'Experience' },
  { id: 'photography', label: 'Photos' },
  { id: 'gear', label: 'Gear' },
  { id: 'ugc', label: 'UGC' },
  { id: 'services', label: 'Work with me' },
  { id: 'newsletter', label: 'Newsletter' }
];

export const BUILD_SECTIONS: PageSection[] = [
  { id: 'building', label: "What I'm building now" },
  { id: 'writing', label: 'Notes from the build' },
  { id: 'goals', label: 'Goals' },
];

export const ABOUT_SECTIONS: PageSection[] = [
  { id: 'story', label: 'Story' },
  { id: 'press', label: 'Press kit' },
  { id: 'contact', label: 'Contact' }
];

export const GEAR_SECTIONS: PageSection[] = [
  { id: 'gear-bodies', label: 'Cameras', kicker: 'Bodies' },
  { id: 'gear-lenses', label: 'Lenses', kicker: 'Glass' },
  { id: 'gear-lighting', label: 'Lighting', kicker: 'Lights' },
  { id: 'gear-tools', label: 'Support & Power', kicker: 'Tools' },
  { id: 'gear-audio', label: 'Audio', kicker: 'Sound' },
  { id: 'gear-desk', label: 'Desk', kicker: 'Command Station' },
  { id: 'brew', label: 'The Cafe', kicker: 'Coffee' },
  { id: 'gear-gaming', label: 'Gaming', kicker: 'Desk' },
  { id: 'gear-edc', label: 'Everyday Carry', kicker: 'EDC' }
];
