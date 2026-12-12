/** Latest-wins token: only the most recent begin() is current; older async results must be dropped. */
export function latest() {
  let n = 0;
  return { begin: () => ++n, isCurrent: (t: number) => t === n, cancel: () => { n++; } };
}

/** True when a committed case ID differs from the one in effect (whitespace ignored). */
export const caseChanged = (draft: string, current: string) => draft.trim() !== current.trim();
