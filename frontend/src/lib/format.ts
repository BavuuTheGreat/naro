/** Ulaanbaatar is UTC+8, no DST. Fixed-zone formatting keeps server and client output identical. */
const ub = (iso: string | number) => new Date(new Date(iso).getTime() + 8 * 3600_000);
const p2 = (n: number) => String(n).padStart(2, "0");
export const fmtTime = (iso: string | number) => `${p2(ub(iso).getUTCHours())}:${p2(ub(iso).getUTCMinutes())}`;
export const fmtClock = (iso: string | number) => `${fmtTime(iso)}:${p2(ub(iso).getUTCSeconds())}`;
export const fmtT = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const fmtUsd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
