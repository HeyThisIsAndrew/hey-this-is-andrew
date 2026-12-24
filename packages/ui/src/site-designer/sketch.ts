/** Draws the visitor's site from their answers. Shapes only: it never makes
 *  up words for them beyond the names of the sections they picked. */
import { QUESTIONS, type Answers, type SketchTheme } from './questions.ts';

const themeOf = (id: string, answers: Answers): SketchTheme | undefined =>
  QUESTIONS.find((q) => q.id === id)?.options?.find((o) => o.label === answers[id])?.theme;

const CTA: Record<string, string> = {
  'Book a date': 'Book a date',
  'Get in touch': 'Get in touch',
  'Look at my work': 'See the work',
  'Join my newsletter': 'Join the newsletter',
  'Follow me': 'Follow along',
  'Visit in person': 'Plan your visit',
};

const make = (className: string, ...children: Node[]) => {
  const node = document.createElement('div');
  node.className = className;
  node.append(...children);
  return node;
};
const line = (width: string) => {
  const node = make('sk-line');
  node.style.width = width;
  return node;
};
const row = (...children: Node[]) => make('sk-row', ...children);

function shapes(section: string): Node[] {
  switch (section) {
    case 'Photo gallery':
      return [row(make('sk-box'), make('sk-box is-accent'), make('sk-box'), make('sk-box'), make('sk-box'), make('sk-box'))];
    case 'Videos':
      return [row(make('sk-box is-accent'), make('sk-box'), make('sk-box'))];
    case 'Services':
    case 'Articles':
      return [row(...['82%', '64%', '74%'].map((w) => make('', make('sk-box'), line(w), line('46%'))))];
    case 'Price list':
      return [1, 2, 3].map(() => make('sk-price', make('sk-line'), make('sk-line')));
    case 'Links page':
      return [1, 2, 3].map(() => {
        const bar = line('100%');
        bar.style.height = '4.4cqi';
        return bar;
      });
    default:
      return [line('92%'), line('84%'), line('58%')];
  }
}

/** Black or white, whichever reads better on the accent. */
function onAccent(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#0a0a0a' : '#ffffff';
}

export function drawSketch(root: HTMLElement, answers: Answers) {
  const sk = root.querySelector<HTMLElement>('[data-sk]');
  if (!sk) return;
  const get = (name: string) => sk.querySelector<HTMLElement>(`[data-sk-${name}]`)!;

  const style = themeOf('style', answers);
  const theme = { ...(style ?? { bg: '#111111', ink: '#f5f5f5', accent: '#f5f5f5' }), ...themeOf('colours', answers) };
  sk.dataset.face = style?.face ?? 'display';
  sk.style.setProperty('--sk-bg', theme.bg);
  sk.style.setProperty('--sk-ink', theme.ink);
  sk.style.setProperty('--sk-accent', theme.accent);
  sk.style.setProperty('--sk-on-accent', onAccent(theme.accent));

  const name = answers.name?.trim() || 'Your name here';
  get('name').textContent = name;
  get('headline').textContent = name;
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  sk.style.setProperty('--sk-size', `${Math.max(6, Math.min(17, 150 / Math.max(longest, name.length / 2.4)))}cqi`);
  get('sub').textContent = answers.what?.trim() ?? '';

  const cta = get('cta');
  cta.hidden = !answers.goal;
  cta.textContent = CTA[answers.goal ?? ''] ?? (answers.goal ?? '').slice(0, 28);

  const offered = QUESTIONS.find((q) => q.id === 'sections')!.options!.map((o) => o.label);
  const sections = (answers.sections ?? '').split(', ').filter((s) => offered.includes(s));
  get('nav').textContent = '';
  get('nav').append(...sections.slice(0, 3).map((s) => Object.assign(document.createElement('span'), { textContent: s })));

  const body = get('body');
  const drawn = new Map([...body.children].map((node) => [(node as HTMLElement).dataset.section, node]));
  body.replaceChildren(
    ...sections.map((s) => {
      const old = drawn.get(s);
      if (old) return old;
      const title = Object.assign(document.createElement('b'), { textContent: s });
      const block = make('sk-block', title, ...shapes(s));
      block.dataset.section = s;
      return block;
    }),
  );
}
