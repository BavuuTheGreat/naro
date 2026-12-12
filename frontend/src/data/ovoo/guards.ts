/** Latest-wins token: only the most recent begin() is current; older async results must be dropped. */
export function latest() {
  let n = 0;
  return { begin: () => ++n, isCurrent: (t: number) => t === n, cancel: () => { n++; } };
}

/** True when a committed case ID differs from the one in effect (whitespace ignored). */
export const caseChanged = (draft: string, current: string) => draft.trim() !== current.trim();

/** Apply a late result to the panel state only if it still shows the rec it was made for. */
export function ifSame<T extends { rec: { recId: string } | null }>(prev: T | null, recId: string, patch: (p: T) => T): T | null {
  return prev?.rec?.recId === recId ? patch(prev) : prev;
}
