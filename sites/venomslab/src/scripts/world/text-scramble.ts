const GLYPH_POOL = '01XABCDEFΛΣ∂⊗_/:';
const SCIENTIFIC_TOKENS = ['0x71F9', 'EXP::031', '0x45', '0x58', 'Λ_01', 'Σ_0xA4', '∂/∂t', '0101'];

export interface TextScrambleOptions {
  reducedMotion?: boolean;
  durationMs?: number;
  intervalMs?: number;
  onComplete?: () => void;
}

/**
 * Progressive alphanumeric / scientific notation character decoder.
 * Always writes decorative scramble output strictly to the visual span
 * while keeping screen-reader accessible labels unmodified.
 */
export class TextScrambleDecoder {
  private rafId = 0;
  private destroyed = false;

  cancel(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.cancel();
  }

  decode(
    visualEl: HTMLElement | null,
    targetText: string,
    options: TextScrambleOptions = {},
  ): void {
    this.cancel();
    if (!visualEl || this.destroyed) return;

    const cleanTarget = targetText;
    const reduced =
      options.reducedMotion ??
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (reduced || !cleanTarget) {
      visualEl.textContent = cleanTarget;
      options.onComplete?.();
      return;
    }

    const duration = Math.max(200, options.durationMs ?? 380);
    const stepMs = Math.max(28, options.intervalMs ?? 42);
    const chars = Array.from(cleanTarget);
    const resolveAt = chars.map((_, idx) => {
      const base = (idx / Math.max(1, chars.length)) * (duration * 0.78);
      const jitter = ((idx * 37) % 5) * 16;
      return Math.min(duration, 65 + base + jitter);
    });

    const start = performance.now();
    let lastRender = 0;
    const tokenSeed = SCIENTIFIC_TOKENS[cleanTarget.length % SCIENTIFIC_TOKENS.length];

    const step = (now: number) => {
      if (this.destroyed) return;
      const elapsed = now - start;

      if (elapsed >= duration) {
        visualEl.textContent = cleanTarget;
        this.rafId = 0;
        options.onComplete?.();
        return;
      }

      if (now - lastRender >= stepMs) {
        lastRender = now;
        if (elapsed < 75) {
          const prefix = cleanTarget.slice(0, Math.min(3, cleanTarget.length));
          visualEl.textContent = `${prefix}_${tokenSeed}`;
        } else {
          let out = '';
          for (let i = 0; i < chars.length; i += 1) {
            const ch = chars[i];
            if (ch === ' ' || elapsed >= resolveAt[i]) {
              out += ch;
            } else if ((i + Math.floor(elapsed / stepMs)) % 3 === 0) {
              out += '_';
            } else {
              const idx = Math.floor(Math.random() * GLYPH_POOL.length);
              out += GLYPH_POOL[idx] ?? 'X';
            }
          }
          visualEl.textContent = out;
        }
      }

      this.rafId = requestAnimationFrame(step);
    };

    this.rafId = requestAnimationFrame(step);
  }
}
