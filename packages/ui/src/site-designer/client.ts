/** Runs SiteDesigner.astro in the browser. One state object; every change
 *  redraws the conversation and the sketch from it. */
import { createPageScope } from '../scripts/page-scope.ts';
import { askText, MAX_ANSWER, QUESTIONS, type Answers, type FollowUp, type Question } from './questions.ts';
import { buildBrief } from './brief.ts';
import { drawSketch } from './sketch.ts';

interface State {
  answers: Answers;
  followUps: FollowUp[];
  /** What the assistant said after an answer, by question id. */
  said: Record<string, string>;
  /** A follow-up waiting for its answer. */
  pending: { after: string; question: string } | null;
  brief: string;
  sent: boolean;
}

const KEY = 'site-designer:v1';
const blank = (): State => ({ answers: {}, followUps: [], said: {}, pending: null, brief: '', sent: false });

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function mountSiteDesigner(root: HTMLElement) {
  if (root.dataset.wired === '1') return;
  root.dataset.wired = '1';
  const { on, signal } = createPageScope(root);
  const part = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-sd-${name}]`)!;
  const log = part('log');
  const now = part('now');
  const status = part('status');
  const restart = part<HTMLButtonElement>('restart');
  const { endpoint = '', contact = '', owner = '', email = '' } = root.dataset;

  let state = blank();
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (saved && typeof saved.answers === 'object') state = { ...state, ...saved };
  } catch {
    /* private mode, or an old shape: start fresh */
  }
  const save = () => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* the conversation still works without it */
    }
  };

  let ai = false;
  let editing: string | null = null;
  /** Anything still on its way back is dropped once this moves on. */
  let turn = 0;

  const post = async <T>(url: string, payload: unknown): Promise<T | null> => {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.any([signal, AbortSignal.timeout(50_000)]),
      });
      return res.ok ? ((await res.json()) as T) : null;
    } catch {
      return null;
    }
  };

  const isAnswered = (q: Question) => q.id in state.answers;
  const next = () => QUESTIONS.find((q) => !isAnswered(q)) ?? null;

  function drawLog(active: string | null) {
    log.replaceChildren();
    for (const q of QUESTIONS) {
      if (!isAnswered(q) || q.id === active) continue;
      const change = el('button', { type: 'button', className: 'sd-link', textContent: 'Change' });
      change.setAttribute('aria-label', `Change: ${q.label}`);
      change.addEventListener('click', () => {
        turn += 1;
        editing = q.id;
        render();
      });
      const item = el(
        'li',
        {},
        el('p', { className: 'sd-q', textContent: askText(q, state.answers) }),
        el('p', { className: 'sd-a', textContent: state.answers[q.id] || 'Skipped' }),
        change,
      );
      if (state.said[q.id]) item.append(el('p', { className: 'sd-said', textContent: state.said[q.id] }));
      for (const f of state.followUps.filter((x) => x.after === q.id)) {
        item.append(el('p', { className: 'sd-q', textContent: f.question }), el('p', { className: 'sd-a', textContent: f.answer || 'Skipped' }));
      }
      log.append(item);
    }
  }

  /** Draw one question. `submit` gets the answer, or '' when it is skipped. */
  function drawQuestion(q: Question, ask: string, current: string, submit: (answer: string) => void) {
    const title = el('h2', { className: 'sd-ask', textContent: ask, tabIndex: -1, id: 'sd-ask' });
    now.replaceChildren(title);
    if (q.hint) now.append(el('p', { className: 'sd-hint', textContent: q.hint, id: 'sd-hint' }));

    const form = el('form', { className: 'sd-form', noValidate: true });
    const go = el('div', { className: 'sd-go' });
    const nextBtn = el('button', { type: 'submit', className: 'sd-next', textContent: 'Next' });
    const picked = new Set<string>();

    if (q.options) {
      const labels = q.options.map((o) => o.label);
      const had = q.kind === 'many' ? current.split(', ') : [current];
      had.filter((v) => labels.includes(v)).forEach((v) => picked.add(v));
      const group = el('div', { className: 'sd-options' });
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', 'sd-ask');
      for (const option of q.options) {
        const button = el('button', { type: 'button', className: 'sd-option' });
        if (option.theme) {
          const swatch = el('span', { className: 'sd-swatch' });
          for (const colour of [option.theme.bg, option.theme.ink, option.theme.accent]) {
            const i = el('i');
            i.style.background = colour;
            swatch.append(i);
          }
          button.append(swatch);
        }
        button.append(option.label);
        button.setAttribute('aria-pressed', String(picked.has(option.label)));
        button.addEventListener('click', () => {
          if (q.kind === 'one') return submit(option.label);
          if (picked.has(option.label)) picked.delete(option.label);
          else picked.add(option.label);
          button.setAttribute('aria-pressed', String(picked.has(option.label)));
          drawSketch(root, { ...state.answers, [q.id]: [...picked].join(', ') });
        });
        group.append(button);
      }
      form.append(group);
    }

    const field = q.kind === 'long' ? el('textarea', { rows: 3 }) : el('input', { type: 'text' });
    field.maxLength = MAX_ANSWER;
    field.placeholder = q.options ? 'Or say it in your own words' : (q.placeholder ?? '');
    field.setAttribute('aria-labelledby', 'sd-ask');
    if (q.hint) field.setAttribute('aria-describedby', 'sd-hint');
    if (!q.options) field.value = current;
    else {
      const labels = q.options.map((o) => o.label);
      field.value = (q.kind === 'many' ? current.split(', ') : [current]).filter((v) => v && !labels.includes(v)).join(', ');
    }
    if (q.id === 'name') field.autocomplete = 'organization';
    form.append(field);

    go.append(nextBtn);
    if (q.optional) {
      const skip = el('button', { type: 'button', className: 'sd-link', textContent: 'Skip this one' });
      skip.addEventListener('click', () => submit(''));
      go.append(skip);
    }
    form.append(go);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const answer = [...picked, field.value.trim()].filter(Boolean).join(', ').slice(0, MAX_ANSWER);
      if (!answer && !q.optional) {
        status.textContent = q.options ? 'Pick one, or type your own answer.' : 'Type an answer to go on.';
        field.focus();
        return;
      }
      submit(answer);
    });
    // Enter sends a short answer; in a longer one it still makes a new line,
    // unless a command or control key goes with it.
    field.addEventListener('keydown', (event) => {
      const e = event as KeyboardEvent;
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit();
    });
    now.append(form);
    if (q.id === 'name' || q.id === 'what') {
      field.addEventListener('input', () => drawSketch(root, { ...state.answers, [q.id]: field.value }));
    }
    return field;
  }

  function drawWaiting(text: string) {
    now.replaceChildren(
      el('h2', { className: 'sd-ask', textContent: text, tabIndex: -1 }),
      el('span', { className: 'sd-wait', ariaHidden: 'true' } as Partial<HTMLSpanElement>, el('i'), el('i'), el('i')),
    );
  }

  async function answer(q: Question, value: string) {
    const mine = ++turn;
    const changed = state.answers[q.id] !== value;
    editing = null;
    status.textContent = '';
    state.answers[q.id] = value;
    if (changed) {
      delete state.said[q.id];
      state.followUps = state.followUps.filter((f) => f.after !== q.id);
      if (state.pending?.after === q.id) state.pending = null;
      state.brief = '';
      state.sent = false;
    }
    save();
    if (!ai || !q.discuss || !value || !changed) return render();

    render('Reading that');
    const reply = await post<{ message: string; followUp: string | null }>(endpoint, {
      action: 'reply',
      questionId: q.id,
      answers: state.answers,
      followUps: state.followUps,
    });
    if (mine !== turn) return;
    if (reply?.message) state.said[q.id] = reply.message;
    if (reply?.followUp) state.pending = { after: q.id, question: reply.followUp };
    save();
    render();
  }

  async function finish() {
    const mine = ++turn;
    if (ai) {
      render('Writing your brief');
      const out = await post<{ brief: string }>(endpoint, { action: 'brief', answers: state.answers, followUps: state.followUps });
      if (mine !== turn) return;
      state.brief = out?.brief ?? '';
    }
    state.brief ||= buildBrief(QUESTIONS, state.answers, state.followUps);
    save();
    render();
  }

  /** The brief as plain text, with its capital headings in bold. */
  function briefView() {
    const view = el('div', { className: 'sd-brief' });
    const isHeading = (line = '') => /^[A-Z][A-Z ,'&-]{3,}(:.*)?$/.test(line);
    const lines = state.brief.split('\n');
    lines.forEach((line, i) => {
      if (isHeading(line)) view.append(el('b', { textContent: line }));
      // The headings bring their own space.
      else if (line || !(isHeading(lines[i + 1]) || isHeading(lines[i - 1]))) view.append(`${line}\n`);
    });
    return view;
  }

  function drawBrief() {
    now.replaceChildren(
      el('h2', { className: 'sd-ask', textContent: state.sent ? `Sent. ${owner} has your brief.` : 'Here is your brief.', tabIndex: -1 }),
      el('p', {
        className: 'sd-hint',
        textContent: state.sent ? 'The reply will come to the email address you gave.' : ai ? 'Ask for any change below, or change an answer above.' : 'Change any answer above and it rewrites itself.',
      }),
      briefView(),
    );

    const copy = el('button', { type: 'button', className: 'sd-link', textContent: 'Copy the brief' });
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(state.brief);
        status.textContent = 'Brief copied.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(now.querySelector('.sd-brief')!);
        getSelection()?.removeAllRanges();
        getSelection()?.addRange(range);
        status.textContent = 'The brief is selected. Copy it from here.';
      }
    });

    if (ai && !state.sent) {
      const change = el('textarea', { rows: 2, maxLength: MAX_ANSWER, placeholder: 'Make the photos the first thing people see' });
      const form = el('form', { className: 'sd-form' }, el('label', { className: 'sd-field' }, 'What should change?', change), el('div', { className: 'sd-go' }, el('button', { type: 'submit', className: 'sd-link', textContent: 'Change the brief' })));
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const request = change.value.trim();
        if (!request) return change.focus();
        const mine = ++turn;
        render('Changing the brief');
        const out = await post<{ message: string; brief: string }>(endpoint, { action: 'refine', answers: state.answers, followUps: state.followUps, brief: state.brief, request });
        if (mine !== turn) return;
        if (out?.brief) state.brief = out.brief;
        save();
        render();
        status.textContent = out?.message || 'That change did not go through. Your brief is as it was.';
      });
      now.append(form);
    }

    if (state.sent) {
      now.append(el('div', { className: 'sd-go' }, copy));
      return;
    }

    const name = el('input', { type: 'text', name: 'name', autocomplete: 'name', maxLength: 120, required: true });
    const from = el('input', { type: 'email', name: 'email', autocomplete: 'email', maxLength: 254, required: true });
    const trap = el('input', { type: 'text', name: 'website', tabIndex: -1, autocomplete: 'off' });
    const trapWrap = el('div', { className: 'sd-trap' }, trap);
    trapWrap.setAttribute('aria-hidden', 'true');
    const send = el('button', { type: 'submit', className: 'sd-next', textContent: `Send it to ${owner}` });
    const form = el(
      'form',
      { className: 'sd-form' },
      el('label', { className: 'sd-field' }, 'Your name', name),
      el('label', { className: 'sd-field' }, 'Your email', from),
      trapWrap,
      el('div', { className: 'sd-go' }, send, copy),
    );
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      send.disabled = true;
      status.textContent = 'Sending.';
      // The contact route takes 4,000 characters a field, notes before message.
      const long = state.brief.length > 4000;
      const out = await post<{ success?: boolean; previewDryRun?: boolean }>(contact, {
        name: name.value,
        email: from.value,
        website: trap.value,
        subject: `Website brief: ${state.answers.name ?? ''}`,
        service: 'Website',
        message: long ? state.brief.slice(4000) : state.brief,
        notes: long ? state.brief.slice(0, 4000) : '',
      });
      send.disabled = false;
      if (out?.previewDryRun) {
        status.textContent = 'This is the preview site, so nothing was emailed. On the live site this sends.';
        return;
      }
      if (out?.success) {
        state.sent = true;
        save();
        render();
        return;
      }
      const mail = el('a', { className: 'sd-link', textContent: 'open it in your email', href: `mailto:${email}?subject=${encodeURIComponent(`Website brief: ${state.answers.name ?? ''}`)}&body=${encodeURIComponent(state.brief.slice(0, 1800))}` });
      status.replaceChildren('It did not send. Copy the brief, or ', mail, '.');
    });
    now.append(form);
  }

  function render(waiting = '') {
    const q = editing ? QUESTIONS.find((x) => x.id === editing)! : state.pending ? null : next();
    const done = QUESTIONS.filter(isAnswered).length;
    part('progress').textContent = done < QUESTIONS.length ? `Question ${Math.min(done + 1, QUESTIONS.length)} of ${QUESTIONS.length}` : 'Your brief';
    part('bar').style.width = `${(done / QUESTIONS.length) * 100}%`;
    restart.hidden = done === 0;
    root.dataset.stage = done < QUESTIONS.length || state.pending ? 'ask' : 'brief';
    drawLog(editing);
    drawSketch(root, state.answers);

    let field: HTMLElement | null = null;
    if (waiting) drawWaiting(waiting);
    else if (state.pending && !editing) {
      const { after, question } = state.pending;
      field = drawQuestion({ id: 'follow-up', label: '', ask: question, kind: 'long', optional: true }, question, '', (value) => {
        turn += 1;
        if (value) state.followUps.push({ after, question, answer: value });
        state.pending = null;
        state.brief = '';
        status.textContent = '';
        save();
        render();
      });
    } else if (q) field = drawQuestion(q, askText(q, state.answers), state.answers[q.id] ?? '', (value) => void answer(q, value));
    else if (!state.brief) return void finish();
    else drawBrief();

    if (first) {
      first = false;
      return;
    }
    // Keep the reader at the newest question. A phone keeps its keyboard shut
    // until they tap.
    const heading = now.querySelector<HTMLElement>('.sd-ask');
    const target = field && matchMedia('(pointer: fine)').matches && !q?.options ? field : heading;
    target?.focus({ preventScroll: true });
    if (!heading) return;
    const box = part('scroll');
    const inside = getComputedStyle(box).overflowY !== 'visible';
    if (inside) {
      box.scrollTop += heading.getBoundingClientRect().top - box.getBoundingClientRect().top - 24;
      return;
    }
    // On a phone the page itself scrolls, under the masthead and the sketch.
    const sketch = part('sketch').getBoundingClientRect();
    const covered = (parseFloat(getComputedStyle(part('sketch')).top) || 0) + sketch.height;
    const lift = heading.getBoundingClientRect().top - covered - 84;
    if (Math.abs(lift) > 4) window.scrollBy({ top: lift, behavior: 'instant' });
  }
  let first = true;

  on(restart, 'click', () => {
    turn += 1;
    state = blank();
    editing = null;
    status.textContent = '';
    save();
    render();
  });

  render();
  void fetch(endpoint, { signal })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { ai?: boolean } | null) => {
      ai = Boolean(data?.ai);
      part('ai-note').hidden = !ai;
    })
    .catch(() => {
      /* no server here: the scripted questions run */
    });
}
