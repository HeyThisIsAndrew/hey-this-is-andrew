// One-pager view routing (Fix Pass v2 §3). Every section and record is a view
// of the single 3D page; old subpage paths map to `/#<view>[/<id>]`.
export const VIEW_NAMES = ['experiments', 'theories', 'lab-notes', 'archive', 'subject', 'acquisitions'] as const;
export type ViewName = (typeof VIEW_NAMES)[number];
export interface ViewRoute {
  view: ViewName;
  id?: string;
}

const SECTION_TO_VIEW: Record<string, ViewName> = {
  experiments: 'experiments',
  'venom-theory': 'theories',
  theories: 'theories',
  'lab-notes': 'lab-notes',
  observations: 'lab-notes',
  archive: 'archive',
  'the-subject': 'subject',
  subject: 'subject',
  'research-log': 'subject',
  acquisitions: 'acquisitions',
  specimens: 'acquisitions',
};

/** Map a site path (base already stripped) such as `/experiments/exp-001/` or `/observations/#lab-note-002`. */
export function routeForPath(path: string): ViewRoute | null {
  const [pathPart, hashPart = ''] = path.split('#');
  const segs = pathPart.split('/').filter(Boolean);
  if (segs.length === 0 || segs.length > 2) return null;
  const view = SECTION_TO_VIEW[segs[0]];
  if (!view) return null;
  const id = segs[1] || (hashPart && /^[a-z0-9-]+$/i.test(hashPart) ? hashPart : undefined);
  return id ? { view, id } : { view };
}

/** Parse a home-page hash such as `#experiments/exp-001`. */
export function routeForHash(hash: string): ViewRoute | null {
  const clean = hash.replace(/^#/, '');
  if (!clean) return null;
  const [name, id] = clean.split('/');
  const view = SECTION_TO_VIEW[name];
  if (!view) return null;
  return id ? { view, id } : { view };
}

export const hashForRoute = (r: ViewRoute) => `#${r.view}${r.id ? `/${r.id}` : ''}`;

/** Home floor that hosts each view's environment. */
export const VIEW_FLOOR: Record<ViewName, string> = {
  experiments: 'floor-01',
  'lab-notes': 'floor-02',
  theories: 'floor-03',
  acquisitions: 'floor-04',
  subject: 'floor-05',
  archive: 'floor-05',
};

export const VIEW_ENVIRONMENT: Record<ViewName, string> = {
  experiments: 'SPECIMEN CHAMBER',
  theories: 'NEURAL NETWORK',
  'lab-notes': 'RESEARCH ARCHIVE',
  archive: 'INDEX',
  subject: 'BIOLOGICAL IDENTITY',
  acquisitions: 'PRESERVATION CHAMBER',
};

export const VIEW_LABEL: Record<ViewName, string> = {
  experiments: 'EXPERIMENTS',
  theories: 'VENOM THEORIES',
  'lab-notes': 'LAB NOTES',
  archive: 'THE ARCHIVE',
  subject: 'THE SUBJECT',
  acquisitions: 'ACQUISITIONS',
};
