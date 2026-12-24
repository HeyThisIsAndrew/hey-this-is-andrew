import { createPageScope } from '@andrew/ui/scripts/page-scope.ts';

export interface TermExp {
  id: string;
  code: string;
  title: string;
  status: string;
  classification: string;
  temp: boolean;
  href: string;
}

export interface TermTheory {
  id: string;
  code: string;
  title: string;
  status: string;
  classification: string;
  temp: boolean;
  href: string;
}

export interface TermObs {
  id: string;
  code: string;
  title: string;
  status: string;
  timestampLabel: string;
  entryStatus: string;
  temp: boolean;
  href: string;
}

export interface TermSpec {
  id: string;
  code: string;
  title: string;
  status: string;
  temp: boolean;
  href: string;
}

export interface TerminalPayload {
  homeUrl: string;
  researchLogUrl: string;
  archiveUrl?: string;
  acquisitionsUrl?: string;
  labNotesUrl?: string;
  theoryRoute: string;
  experiments: TermExp[];
  theories: TermTheory[];
  observations: TermObs[];
  specimens: TermSpec[];
  subject: {
    heading: string;
    intro: string;
    labParagraph: string;
  };
}

export function mountVenomTerminal(root: HTMLElement, payload: TerminalPayload): void {
  const output = root.querySelector<HTMLElement>('[data-term-output]');
  const form = root.querySelector<HTMLFormElement>('[data-term-form]');
  const input = root.querySelector<HTMLInputElement>('[data-term-input]');
  const promptEl = root.querySelector<HTMLElement>('[data-term-prompt]');
  const chipsWrap = root.querySelector<HTMLElement>('[data-term-search-chips]');

  if (!output || !form || !input || root.dataset.termWired === '1') return;

  root.dataset.termWired = '1';
  const scope = createPageScope(root);
  const history: string[] = [];
  let historyIdx = -1;
  let awaitingSearchTerm = false;

  scope.cleanup(() => {
    delete root.dataset.termWired;
  });

  const el = (tag: string, className: string, text?: string) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const setSearchMode = (active: boolean) => {
    awaitingSearchTerm = active;
    if (promptEl) promptEl.textContent = active ? 'SEARCH TERM >' : 'VENOM:\\>';
    if (chipsWrap) chipsWrap.hidden = !active;
    input.placeholder = active ? 'EXP, THEORY, LAB_NOTE…' : 'HELP';
  };

  const appendEcho = (raw: string, promptText = 'VENOM:\\>') => {
    const row = el('div', 'v-term-echo');
    const p = el('span', 'v-term-echo-prompt', promptText);
    const cmd = el('span', 'v-term-echo-text', raw);
    row.append(p, cmd);
    output.appendChild(row);
  };

  const appendBlock = (build: (wrap: HTMLElement) => void) => {
    const wrap = el('div', 'v-term-block');
    build(wrap);
    output.appendChild(wrap);
    output.scrollTop = output.scrollHeight;
  };

  const appendLinkLine = (
    parent: HTMLElement,
    code: string,
    title: string,
    meta: string,
    href: string,
    temp: boolean,
  ) => {
    const row = el('div', 'v-term-record');
    const a = el('a', 'v-term-link') as HTMLAnchorElement;
    a.href = href;
    a.textContent = `${code} — ${title}`;
    const suffix = el('span', 'v-term-comment', ` // ${meta}${temp ? ' [TEMP]' : ''}`);
    row.append(a, suffix);
    parent.appendChild(row);
  };

  const closeParentDialogIfAny = () => {
    const dlg = root.closest('dialog');
    if (dlg && dlg.open) dlg.close();
  };

  const runSearch = (term: string) => {
    const q = term.trim().toLowerCase();
    setSearchMode(false);
    if (!q) {
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-error', 'SEARCH ABORTED — EMPTY QUERY.'));
      });
      return;
    }

    const matches: Array<{
      kind: string;
      code: string;
      title: string;
      meta: string;
      href: string;
      temp: boolean;
    }> = [];

    for (const exp of payload.experiments) {
      const hay = `${exp.id} ${exp.code} ${exp.title} ${exp.status} ${exp.classification}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          kind: 'EXPERIMENT',
          code: exp.code,
          title: exp.title,
          meta: exp.status,
          href: exp.href,
          temp: exp.temp,
        });
      }
    }
    for (const th of payload.theories) {
      const hay = `${th.id} ${th.code} ${th.title} ${th.status} ${th.classification}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          kind: 'THEORY',
          code: th.code,
          title: th.title,
          meta: th.status,
          href: th.href,
          temp: th.temp,
        });
      }
    }
    for (const obs of payload.observations) {
      const hay = `${obs.id} ${obs.code} ${obs.title} ${obs.status} ${obs.timestampLabel}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          kind: 'LAB_NOTE',
          code: obs.code,
          title: obs.title,
          meta: obs.timestampLabel,
          href: obs.href,
          temp: obs.temp,
        });
      }
    }
    for (const sp of payload.specimens) {
      const hay = `${sp.id} ${sp.code} ${sp.title} ${sp.status}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          kind: 'SPECIMEN',
          code: sp.code,
          title: sp.title,
          meta: sp.status,
          href: sp.href,
          temp: sp.temp,
        });
      }
    }

    appendBlock((w) => {
      w.appendChild(
        el('p', 'v-term-comment', `// ARCHIVE SEARCH "${term.trim().toUpperCase()}" -> ${matches.length} MATCH(ES)`),
      );
      if (matches.length === 0) {
        w.appendChild(el('p', 'v-term-line', 'NO MATCHING RECORDS IN ARCHIVE.'));
        return;
      }
      for (const m of matches) {
        appendLinkLine(w, `[${m.kind}] ${m.code}`, m.title, m.meta, m.href, m.temp);
      }
    });
  };

  const commands: Record<string, () => void> = {
    HELP: () => {
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-comment', '// PREDEFINED COMMANDS'));
        const list = [
          ['HELP', 'List all predefined terminal commands'],
          ['LIST EXPERIMENTS', 'List staged experiments from archive'],
          ['OPEN THEORY_001', 'Open Venom Theory 001 document'],
          ['VIEW LAB_NOTES', 'List lab notes / observations'],
          ['OPEN ARCHIVE', 'Open searchable Archive Index'],
          ['OPEN ACQUISITIONS', 'Open Acquisitions / Specimens'],
          ['SEARCH ARCHIVE', 'Search real archive titles & IDs'],
          ['IDENTIFY SUBJECT', 'Display Research Log subject record'],
          ['ENTER THE LAB', 'Return to main laboratory (/)'],
          ['REPLAY INTRO', 'Restart entrance boot sequence'],
        ];
        for (const [name, desc] of list) {
          const p = el('p', 'v-term-line');
          const k = el('span', 'v-term-key', name.padEnd(19, ' '));
          const c = el('span', 'v-term-comment', `// ${desc}`);
          p.append(k, c);
          w.appendChild(p);
        }
      });
    },
    'LIST EXPERIMENTS': () => {
      appendBlock((w) => {
        w.appendChild(
          el('p', 'v-term-comment', `// EXPERIMENTS INDEX (${payload.experiments.length} RECORDS)`),
        );
        for (const exp of payload.experiments) {
          appendLinkLine(w, exp.code, exp.title, exp.status, exp.href, exp.temp);
        }
      });
    },
    'OPEN THEORY_001': () => {
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-comment', `// ROUTING TO ${payload.theoryRoute}`));
      });
      closeParentDialogIfAny();
      goTo(payload.theoryRoute);
    },
    'VIEW LAB_NOTES': () => {
      appendBlock((w) => {
        w.appendChild(
          el('p', 'v-term-comment', `// LAB_NOTES / OBSERVATIONS (${payload.observations.length} RECORDS)`),
        );
        for (const obs of payload.observations) {
          appendLinkLine(
            w,
            obs.code,
            obs.title,
            `${obs.entryStatus} · ${obs.timestampLabel}`,
            obs.href,
            obs.temp,
          );
        }
      });
    },
    'OPEN ARCHIVE': () => {
      const target = payload.archiveUrl || '/archive/';
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-comment', `// ROUTING TO ${target}`));
      });
      closeParentDialogIfAny();
      goTo(target);
    },
    'OPEN ACQUISITIONS': () => {
      const target = payload.acquisitionsUrl || '/acquisitions/';
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-comment', `// ROUTING TO ${target}`));
      });
      closeParentDialogIfAny();
      goTo(target);
    },
    'SEARCH ARCHIVE': () => {
      setSearchMode(true);
      appendBlock((w) => {
        w.appendChild(
          el('p', 'v-term-comment', '// ENTER SEARCH TERM (OR TAP A FILTER CHIP BELOW):'),
        );
      });
      input.focus();
    },
    'IDENTIFY SUBJECT': () => {
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-key', payload.subject.heading));
        w.appendChild(el('p', 'v-term-line', payload.subject.intro));
        w.appendChild(el('p', 'v-term-line', payload.subject.labParagraph));
        const row = el('div', 'v-term-record');
        const a = el('a', 'v-term-link', 'OPEN RESEARCH LOG ->') as HTMLAnchorElement;
        a.href = payload.researchLogUrl;
        row.appendChild(a);
        w.appendChild(row);
      });
    },
    'ENTER THE LAB': () => {
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-comment', `// ENTERING ${payload.homeUrl}`));
      });
      closeParentDialogIfAny();
      const views = (window as ViewsWindow).__venomViews;
      if (views) {
        // Already inside the lab: return to the axis in place.
        views.close();
        window.dispatchEvent(new CustomEvent('venom:fly-floor', { detail: { floor: 'floor-00' } }));
        return;
      }
      window.location.assign(payload.homeUrl);
    },
    'REPLAY INTRO': () => {
      try {
        sessionStorage.removeItem('venomslab_intro_seen');
      } catch {}
      closeParentDialogIfAny();
      const door = document.getElementById('venom-door-intro');
      const normalize = (p: string) => p.replace(/\/$/, '') || '/';
      const isHome = normalize(window.location.pathname) === normalize(payload.homeUrl);
      if (isHome && door) {
        appendBlock((w) => {
          w.appendChild(el('p', 'v-term-comment', '// REPLAYING VENOM_SYSTEM ENTRANCE SEQUENCE...'));
        });
        window.dispatchEvent(new CustomEvent('venom:replay-intro'));
        return;
      }
      const sep = payload.homeUrl.includes('?') ? '&' : '?';
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-comment', '// REPLAYING VENOM_SYSTEM ENTRANCE SEQUENCE...'));
      });
      window.location.assign(`${payload.homeUrl}${sep}intro=1`);
    },
  };

  const execute = (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    history.unshift(trimmed);
    historyIdx = -1;

    if (awaitingSearchTerm) {
      appendEcho(trimmed, 'SEARCH TERM >');
      const normalized = trimmed.toUpperCase();
      if (commands[normalized]) {
        setSearchMode(false);
        commands[normalized]();
        return;
      }
      runSearch(trimmed);
      return;
    }

    appendEcho(trimmed);
    const upper = trimmed.toUpperCase().replace(/\s+/g, ' ');

    if (upper.startsWith('SEARCH ARCHIVE ')) {
      const term = trimmed.slice('SEARCH ARCHIVE'.length).trim();
      runSearch(term);
      return;
    }

    const handler = commands[upper];
    if (handler) {
      handler();
    } else {
      appendBlock((w) => {
        w.appendChild(el('p', 'v-term-error', 'UNKNOWN COMMAND — TYPE HELP'));
      });
    }
  };

  scope.on(form, 'submit', (e) => {
    e.preventDefault();
    const val = input.value;
    input.value = '';
    execute(val);
  });

  scope.on(input, 'keydown', (e) => {
    if (e.key === 'ArrowUp') {
      if (!history.length) return;
      e.preventDefault();
      historyIdx = Math.min(historyIdx + 1, history.length - 1);
      input.value = history[historyIdx] ?? '';
    } else if (e.key === 'ArrowDown') {
      if (!history.length) return;
      e.preventDefault();
      historyIdx = Math.max(historyIdx - 1, -1);
      input.value = historyIdx === -1 ? '' : history[historyIdx] ?? '';
    }
  });

  root.querySelectorAll<HTMLButtonElement>('[data-term-cmd]').forEach((btn) => {
    scope.on(btn, 'click', () => {
      const cmd = btn.dataset.termCmd || '';
      if (!cmd) return;
      setSearchMode(false);
      execute(cmd);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-term-search]').forEach((chip) => {
    scope.on(chip, 'click', () => {
      const term = chip.dataset.termSearch || '';
      if (!term) return;
      appendEcho(term, 'SEARCH TERM >');
      runSearch(term);
    });
  });
}

export function initAllVenomTerminals(): void {
  const dataEl = document.getElementById('venom-terminal-data');
  if (!dataEl) return;
  let payload: TerminalPayload;
  try {
    payload = JSON.parse(dataEl.textContent || '{}') as TerminalPayload;
  } catch {
    return;
  }
  document.querySelectorAll<HTMLElement>('[data-venom-terminal]').forEach((root) => {
    mountVenomTerminal(root, payload);
  });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  document.addEventListener('astro:page-load', initAllVenomTerminals);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllVenomTerminals, { once: true });
  } else {
    initAllVenomTerminals();
  }
}

type ViewsWindow = Window & { __venomViews?: { open: (href: string) => boolean; close: () => void } };

/** v2 §3: on the one-pager, commands switch views in place; elsewhere they load the lab. */
function goTo(target: string) {
  const views = (window as ViewsWindow).__venomViews;
  if (views?.open(target)) return;
  window.location.assign(target);
}
