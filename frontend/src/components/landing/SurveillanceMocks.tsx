"use client";

import { Frame } from "@/components/common/Frame";
import { cn } from "@/lib/utils";

const MONO = "var(--font-jbmono), monospace";

export function IncidentMapMock() {
  const dots: [number, number, "crit" | "warn" | "info"][] = [[120, 70, "crit"], [210, 120, "warn"], [80, 130, "info"], [300, 60, "warn"], [260, 150, "info"], [170, 40, "info"], [340, 130, "crit"]];
  const col = { crit: "var(--crit)", warn: "var(--warn)", info: "#a1a1aa" };
  return (
    <Frame tag="INCIDENT MAP / UB / LAST 6 H">
      <div className="relative">
        <svg viewBox="0 0 400 190" className="w-full">
          <path d="M0 40C80 60 140 20 230 50S350 90 400 70M0 110C90 100 150 140 240 120S340 160 400 150M60 0C80 60 70 120 100 190M170 0C160 60 190 120 180 190M290 0C300 60 280 120 310 190" fill="none" stroke="#fff" strokeOpacity="0.13" />
          <path d="M20 90H380M130 10V180M250 10V180" stroke="#fff" strokeOpacity="0.05" />
          {dots.map(([x, y, s], i) => (
            <g key={i}>
              {s === "crit" && <circle cx={x} cy={y} r="9" fill="none" stroke={col[s]} className="sv-ping" />}
              <circle cx={x} cy={y} r="3.4" fill={col[s]} />
            </g>
          ))}
          <path d="M120 70L150 48H228" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.7" />
        </svg>
        <div className="absolute left-[150px] top-[22px] border border-line-strong bg-bg px-2.5 py-1.5 font-mono text-[10px] uppercase leading-snug tracking-[0.05em] max-sm:left-[28%]" style={{ fontFamily: MONO }}>
          <p className="text-crit">INC-2291 / ASSAULT</p><p className="text-dim">Sukhbaatar sq. / 16:42 / 3 units</p>
        </div>
      </div>
    </Frame>
  );
}

export function RiskMock() {
  const rows = ["Sukhbaatar", "Chingeltei", "Bayanzurkh", "Songinokhairkhan", "Khan-Uul"];
  const val = (r: number, c: number) => { const x = Math.sin((r + 1) * 12.9898 + (c + 1) * 78.233) * 43758.5453; const base = (x - Math.floor(x)); const peak = Math.exp(-((c - (r % 2 ? 9 : 10)) ** 2) / 8); return Math.min(1, base * 0.45 + peak * 0.7); };
  return (
    <Frame tag="RISK FORECAST / NEXT 24 H / PLACE x HOUR">
      <div className="p-4">
        <div className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-1.5">
          {rows.map((r, ri) => (
            <div key={r} className="contents">
              <span className="truncate font-mono text-[10px] uppercase tracking-[0.06em] text-dim">{r}</span>
              <div className="grid grid-cols-12 gap-1">{Array.from({ length: 12 }, (_, c) => <i key={c} className="aspect-[1.4] border border-line" style={{ background: `rgb(217 130 43 / ${(val(ri, c) * 0.9).toFixed(2)})` }} />)}</div>
            </div>
          ))}
          <span />
          <div className="mt-1 grid grid-cols-12 font-mono text-[9px] text-dim">{Array.from({ length: 12 }, (_, c) => <span key={c}>{String(c * 2).padStart(2, "0")}</span>)}</div>
        </div>
        <p className="mt-3 border-t border-line pt-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-dim">Scores places and hours only. No individual-level inputs.</p>
      </div>
    </Frame>
  );
}

export function GraphMock() {
  const N: Record<string, [number, number, string, boolean?]> = { a: [60, 70, "Person A"], b: [180, 40, "Vehicle 14-82"], c: [180, 120, "Phone 9911"], d: [300, 70, "Address 7"], e: [320, 150, "Person B", true] };
  const E: [string, string][] = [["a", "b"], ["a", "c"], ["b", "d"], ["c", "d"], ["d", "e"]];
  return (
    <Frame tag="INVESTIGATION / CASE 2291" status={<span className="label-mono text-[10px] text-ok">ACCESS GRANTED</span>}>
      <svg viewBox="0 0 400 190" className="w-full">
        <rect x="14" y="14" width="290" height="162" fill="none" stroke="var(--accent)" strokeDasharray="3 4" strokeOpacity="0.8" />
        <text x="22" y="28" fontSize="8" fill="var(--accent)" fontFamily={MONO} letterSpacing="0.8">CASE 2291 SCOPE</text>
        {E.map(([a, b]) => <line key={a + b} x1={N[a][0]} y1={N[a][1]} x2={N[b][0]} y2={N[b][1]} stroke="#fff" strokeOpacity={N[b][3] || N[a][3] ? 0.12 : 0.32} strokeDasharray={N[b][3] ? "2 3" : undefined} />)}
        {Object.entries(N).map(([k, [x, y, l, out]]) => (
          <g key={k} opacity={out ? 0.35 : 1}>
            <rect x={x - 30} y={y - 10} width="60" height="20" fill="var(--surface)" stroke="#ededed" strokeOpacity="0.45" />
            <text x={x} y={y + 3} textAnchor="middle" fontSize="8" fill="#ededed" fontFamily={MONO}>{out ? "OUT OF SCOPE" : l}</text>
          </g>
        ))}
        <text x="318" y="130" fontSize="7" fill="#8b8b94" fontFamily={MONO} letterSpacing="0.5">NO ACCESS WITHOUT CASE</text>
      </svg>
    </Frame>
  );
}

export function AuditMock() {
  const rows = [
    ["16:42:09", "OFC-114", "Plate lookup", "Case 2291 / witness vehicle"],
    ["16:40:51", "OFC-114", "Open case", "Case 2291 / assault report"],
    ["16:12:33", "OFC-087", "Camera replay", "Case 2288 / theft review"],
    ["15:58:02", "ANL-009", "Risk report", "Patrol planning / district 4"],
  ];
  return (
    <Frame tag="AUDIT LOG / EVERY LOOKUP, PURPOSE STATED">
      <table className="w-full text-left text-[12px]">
        <thead><tr className="label-mono border-b border-line text-[10px]"><th className="px-3.5 py-2 font-normal">Time</th><th className="px-2 py-2 font-normal">User</th><th className="px-2 py-2 font-normal">Action</th><th className="px-2 py-2 font-normal">Stated purpose</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={cn("border-b border-line last:border-0", i === 0 && "bg-accent/[0.07]")}>
              <td className="tnum px-3.5 py-2.5 font-mono text-dim">{r[0]}</td><td className="px-2 py-2.5 font-mono text-muted">{r[1]}</td><td className="px-2 py-2.5 text-fg">{r[2]}</td><td className="px-2 py-2.5 text-muted">{r[3]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  );
}
