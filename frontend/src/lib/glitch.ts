// Pure scheduler for the glitch-typewriter effect. No React, no timers: frame(text, tick) is a function of tick.
export const GLYPHS = "ABCDEFGHKLMNOPRSTUVXYZ0123456789АБВГДЕЖЗИКЛМНОПРСТУХЦЧШЭЯӨҮ"; // letters/digits only: same font metrics and baseline as the text
export const TICK_MS = 50;

export interface GlitchOpts { maxTicks?: number; minSpeed?: number; hot?: number }
export interface GlitchFrame {
  /** Resolved prefix (final characters). */
  done: string;
  /** Scrambled window right after the prefix; same length as the final slice it replaces. */
  hot: string;
  /** Count of unresolved chars after `hot` (render nothing; width is reserved by the real text). */
  finished: boolean;
}

const chars = (s: string) => Array.from(s); // code points, so Cyrillic/symbols never split

/** Chars resolved per tick: long text speeds up so the whole line finishes within maxTicks. */
export function speed(len: number, { maxTicks = 48, minSpeed = 0.4 }: GlitchOpts = {}) {
  return Math.max(minSpeed, len / maxTicks);
}

export function totalTicks(text: string, opts: GlitchOpts = {}) {
  const n = chars(text).length;
  return Math.ceil(n / speed(n, opts)) + 3; // +3: cursor lingers briefly after the last char
}

export function frame(text: string, tick: number, rand: () => number, opts: GlitchOpts = {}): GlitchFrame {
  const cs = chars(text);
  const resolved = Math.min(cs.length, Math.max(0, Math.floor(tick * speed(cs.length, opts))));
  const hotEnd = Math.min(cs.length, resolved + (opts.hot ?? 2));
  const hot = cs.slice(resolved, hotEnd).map((c) => { if (/\s/.test(c)) return c; const g = GLYPHS[Math.floor(rand() * GLYPHS.length)]; return /\p{Ll}/u.test(c) ? g.toLowerCase() : g; }).join(""); // glyph case matches the letter it covers, so heights line up
  return { done: cs.slice(0, resolved).join(""), hot, finished: tick >= totalTicks(text, opts) };
}
