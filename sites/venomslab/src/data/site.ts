import type { NavItem } from '@andrew/ui/types';
import { SOCIAL_LINE_ICONS } from '@andrew/ui/icons';
import { hashForRoute, routeForPath } from './views';

const rawBase = import.meta.env.BASE_URL;
const base = rawBase === '/' ? '' : rawBase.replace(/\/$/, '');
export const homeUrl = base ? `${base}/` : '/';

/**
 * Site URL. Section and record paths (e.g. `/experiments/exp-001/`) resolve to
 * in-place views of the one-pager (`/#experiments/exp-001`): no click ever
 * loads a subpage (Fix Pass v2 §3). `/terminal/` and `/styleguide/` stay pages.
 */
export const url = (path: string) => {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const route = routeForPath(clean);
  if (route) return `${base}/${hashForRoute(route)}`;
  return `${base}${clean}`;
};

/** Real file path, bypassing view mapping (redirect stubs, canonical links). */
export const rawUrl = (path: string) => `${base}${path.startsWith('/') ? path : `/${path}`}`;

export const SITE = {
  name: 'The Venom Lab',
  tagline: 'An ongoing study of the impossible.',
  /** Venom's primary tagline (Dec 4). */
  primaryTagline: 'Where worlds are created.',
  description: 'The Venom Lab — Independent experimental archive and visual laboratory of VENOM (@venomesssa). Showcase preview.',
};

export const OS_NAV_TABS = [
  { code: '01', label: 'EXPERIMENTS', href: url('/experiments/') },
  { code: '02', label: 'VENOM THEORIES', href: url('/venom-theory/') },
  { code: '03', label: 'LAB NOTES', href: url('/lab-notes/') },
  { code: '04', label: 'THE ARCHIVE', href: url('/archive/') },
  { code: '05', label: 'THE SUBJECT', href: url('/the-subject/') },
  { code: '06', label: 'ACQUISITIONS', href: url('/acquisitions/') },
];

export const QUICK_SEARCH_TERMS = ['EXP', 'THEORY', 'LAB_NOTE', 'SPECIMEN'];

export const NAV_LINKS: NavItem[] = [
  {
    label: 'Experiments',
    href: url('/experiments/'),
    section: 'experiments',
    subsections: [],
  },
  {
    label: 'Venom Theories',
    href: url('/venom-theory/'),
    section: 'venom-theory',
    subsections: [],
  },
  {
    label: 'Lab Notes',
    href: url('/lab-notes/'),
    section: 'lab-notes',
    subsections: [],
  },
  {
    label: 'The Archive',
    href: url('/archive/'),
    section: 'archive',
    subsections: [],
  },
  {
    label: 'The Subject',
    href: url('/the-subject/'),
    section: 'the-subject',
    subsections: [],
  },
  {
    label: 'Acquisitions',
    href: url('/acquisitions/'),
    section: 'acquisitions',
    subsections: [],
  },
];

const linktreeIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 2v8M8 5l4 4 4-4M6 12h12M9 15l3 3 3-3M12 14v8"/></svg>`;

export const VENOM_SOCIALS = [
  {
    label: 'Instagram',
    handle: '@venomesssa',
    href: 'https://www.instagram.com/venomesssa/',
    icon: SOCIAL_LINE_ICONS.Instagram,
  },
  {
    label: 'TikTok',
    handle: '@venomesssa',
    href: 'https://www.tiktok.com/@venomesssa',
    icon: SOCIAL_LINE_ICONS.TikTok,
  },
  {
    label: 'Linktree',
    handle: 'linktr.ee/Venomesssa',
    href: 'https://linktr.ee/Venomesssa',
    icon: linktreeIcon,
  },
];

export const COPY = {
  boot: {
    lines: [
      'VENOM_SYSTEM',
      'INITIALIZING ENVIRONMENT…',
      'ESTABLISHING CONNECTION…',
      'LOADING EXPERIMENTAL ARCHIVE…',
      'ACCESS GRANTED.',
    ],
    labTitle: 'THE VENOM LAB',
    subtitle: 'INDEPENDENT EXPERIMENTAL ARCHIVE',
    enterButton: '[ ENTER THE LAB ]',
  },
  hero: {
    // v4: the old "Experiment in Progress / Subject: Perception" copy is
    // retired from the opening (flagged in V4-COVERAGE-VERIFICATION, (j)).
    title: 'THE VENOM LAB',
    tagline: 'Where worlds are created.',
    cta: 'Enter the Lab',
  },
  experiments: {
    kicker: 'The Lab',
    title: 'Experiments',
    headline: "You're entering an experiment",
    statement: 'Not created. Identified.',
  },
  venomTheory: {
    kicker: 'Venom Theories',
    title: 'Venom Theory',
    tempIntro: 'Venom Theory — in progress.',
    statement: 'You are not here to understand. You are here to witness.',
  },
  researchLog: {
    kicker: 'Research Log',
    headerLine: 'Experiments in progress… subject: reality',
    subjectHeading: 'SUBJECT IDENTIFIED: VENOM',
    subjectIntro: 'The scientist observes. The artist transforms. VENOM exists somewhere between these two processes.',
    labParagraph:
      'The Lab operates under the direction of VENOM. Each piece is an experiment — testing perception, identity, and form. Not all results can be explained.',
    statement: 'Precision meets instinct.',
  },
  specimens: {
    kicker: 'Acquisitions',
    title: 'Specimens',
    availabilityNote: 'Limited print — details on request',
  },
  acquisitions: {
    kicker: 'The Preservation Chamber',
    title: 'Acquisitions',
    subtitle: 'Limited print — details on request',
  },
  archive: {
    kicker: 'The Index',
    title: 'The Archive',
    subtitle: 'Indexed experimental records across artworks, Venom theories, lab notes, and specimens.',
  },
  observations: {
    kicker: 'Lab Notes',
    title: 'Lab Notes',
    subtitle: 'Behind the scenes, sketches, and process documentation.',
    entryStatus: 'OBSERVATION RECORDED',
  },
  temp: {
    badge: 'TEMP — PLACEHOLDER ART',
    caption: "Temporary placeholder — replace with Venom's work.",
  },
  brandStatements: [
    'Not created. Identified.',
    'Precision meets instinct.',
    'An ongoing study of the impossible.',
    'You are not here to understand. You are here to witness.',
  ],
};
