import { Lock } from "lucide-react";
import { Frame } from "@/components/common/Frame";
import { cn } from "@/lib/utils";

const MONO = "var(--font-jbmono), monospace";
// Illustrative mock data only. Contractor and zone names are placeholders.

/** Site map: pit, dump, workshop zones, haul roads, equipment dots. `card` = compact footer for the home grid. */
export function SiteMapMock({ card }: { card?: boolean }) {
  const eq: [number, number, "ok" | "idle" | "down"][] = [[96, 96, "ok"], [150, 70, "ok"], [180, 120, "ok"], [250, 136, "idle"], [312, 150, "ok"], [118, 150, "down"], [338, 80, "idle"]];
  const col = { ok: "var(--ok)", idle: "#8b8b94", down: "var(--warn)" };
  return (
    <Frame tag="SITE / PIT 2 / LIVE" status={<span className="label-mono flex items-center gap-1.5 text-[10px]"><i className="live-dot size-1.5 bg-ok" />LIVE</span>}>
      <div className="p-3">
        <svg viewBox="0 0 400 200" className="w-full" aria-hidden>
          <path d="M20 20H380M20 100H380M20 180H380M100 0V200M220 0V200M340 0V200" stroke="#fff" strokeOpacity="0.04" />
          <path d="M46 70 L120 40 L196 56 L214 118 L150 164 L70 150 Z" fill="#fff" fillOpacity="0.03" stroke="#ededed" strokeOpacity="0.3" strokeDasharray="3 3" />
          <rect x="290" y="30" width="84" height="48" fill="#fff" fillOpacity="0.03" stroke="#ededed" strokeOpacity="0.3" strokeDasharray="3 3" />
          <rect x="280" y="130" width="70" height="42" fill="#fff" fillOpacity="0.03" stroke="#ededed" strokeOpacity="0.3" strokeDasharray="3 3" />
          {([["PIT 2", 82, 112], ["DUMP E", 332, 44], ["WORKSHOP", 315, 183]] as const).map(([l, x, y]) => <text key={l} x={x} y={y} textAnchor="middle" fontSize="7.5" letterSpacing="0.8" fill="#8b8b94" fontFamily={MONO}>{l}</text>)}
          <path d="M214 100 L246 140 L280 150" fill="none" stroke="#a1a1aa" strokeWidth="2" strokeOpacity="0.6" />
          <path d="M214 100 L250 84 L290 56" fill="none" stroke="var(--crit)" strokeWidth="2.6" strokeOpacity="0.9" />
          <circle cx="250" cy="84" r="10" fill="none" stroke="var(--crit)" className="sv-ping" />
          <text x="206" y="116" textAnchor="end" fontSize="8" letterSpacing="0.8" fill="#ededed" fontFamily={MONO}>H-3</text>
          {eq.map(([x, y, s], i) => <rect key={i} x={x - 3.5} y={y - 3.5} width="7" height="7" fill={col[s]} />)}
        </svg>
        <p className="tnum flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-2 font-mono text-[10px] uppercase tracking-[0.06em]">
          {card
            ? <><span className="text-crit">H-3 overspeed ×4 · 2 near-misses</span><span className="text-dim">Place alert · no names</span></>
            : <><span className="flex gap-3 text-dim"><span><i className="mr-1 inline-block size-1.5 bg-ok" />Operating 5</span><span><i className="mr-1 inline-block size-1.5 bg-dim" />Idle 2</span><span><i className="mr-1 inline-block size-1.5 bg-warn" />Down 1</span></span><span className="text-crit">H-3 alert</span></>}
        </p>
      </div>
    </Frame>
  );
}

export function RegisterMock() {
  const rows = [
    { id: "INC-0412", k: "Incident", z: "Pit 2 east wall", c: "Contractor A", s: "Open" },
    { id: "NM-0873", k: "Near-miss", z: "Haul road H-3", c: "Contractor B", s: "Review" },
    { id: "NM-0872", k: "Near-miss", z: "Crusher", c: "Confidential", s: "Review", conf: true },
    { id: "GE-0031", k: "Ground event", z: "East wall", c: "Own crew", s: "Closed" },
  ];
  return (
    <Frame tag="REGISTER / INCIDENTS + NEAR-MISSES">
      <table className="w-full text-left text-[12.5px]">
        <thead><tr className="label-mono border-b border-line"><th className="px-3.5 py-2 font-normal">ID</th><th className="px-2 py-2 font-normal">Type</th><th className="px-2 py-2 font-normal">Zone</th><th className="px-2 py-2 font-normal">Contractor</th><th className="px-3.5 py-2 text-right font-normal">Status</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={cn("border-b border-line last:border-0", r.conf && "bg-accent/[0.06]")}>
              <td className="tnum px-3.5 py-2.5 font-mono text-[11px] text-muted">{r.id}</td>
              <td className="px-2 py-2.5 text-fg">{r.k}</td>
              <td className="px-2 py-2.5 text-muted">{r.z}</td>
              <td className="px-2 py-2.5 text-muted">{r.conf ? <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-accent"><Lock className="size-3" aria-hidden />Confidential</span> : r.c}</td>
              <td className="px-3.5 py-2.5 text-right font-mono text-[11px] uppercase text-dim">{r.s}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.06em] text-dim">Confidential row: reporter name never stored</p>
    </Frame>
  );
}

export function RiskAlertMock() {
  return (
    <Frame tag="RISK ALERT / HAUL ROAD H-3" status={<span className="label-mono flex items-center gap-1.5 text-[10px] text-crit"><i className="live-dot size-1.5 bg-crit" />HIGH</span>}>
      <div className="p-5">
        <p className="text-[18px] font-semibold leading-snug tracking-[-0.02em]">Repeated overspeed on a haul road segment</p>
        <dl className="tnum mt-4 grid grid-cols-3 gap-3 font-mono text-[10.5px] uppercase tracking-[0.06em]">
          <div><dt className="text-dim">Overspeed</dt><dd className="mt-1 text-[22px] normal-case text-fg">×4</dd></div>
          <div><dt className="text-dim">Near-misses</dt><dd className="mt-1 text-[22px] normal-case text-fg">2</dd></div>
          <div><dt className="text-dim">Window</dt><dd className="mt-1 text-[22px] normal-case text-fg">7 d</dd></div>
        </dl>
        <p className="mt-4 border-t border-line pt-3 font-mono text-[10.5px] uppercase tracking-[0.06em] text-dim">Scope: place (H-3, km 2.1–2.8) <span className="text-accent">/</span> no individual named</p>
      </div>
    </Frame>
  );
}

export function ExplainMock() {
  const chips = ["GPS H-3 · 07:10–07:40", "NM-0873", "NM-0869", "Roster · night B"];
  return (
    <Frame tag="EXPLAIN THIS RISK / LOCAL MODEL" status={<span className="label-mono text-[10px]">ON-SITE</span>}>
      <div className="space-y-4 p-4">
        <p className="text-[13.5px] leading-relaxed text-fg">H-3 shows four overspeed events and two near-misses in seven days, all on the downhill bend after the crusher turn-off. Night shift B had trucks on 11+ hour duty on three of those days. Recommend a speed check and a lighting review of the bend.</p>
        <div>
          <p className="label-mono text-[10px]">Records used</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {chips.map((c) => <li key={c} className="border border-line-strong bg-surface-2 px-2 py-1 font-mono text-[10.5px] text-muted">{c}</li>)}
          </ul>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-dim">Confidence <span className="text-fg">medium</span> · awaits safety officer</p>
          <span className="flex gap-2 font-mono text-[11px] uppercase tracking-[0.06em]">
            <span className="border border-ok/50 px-3 py-1.5 text-ok">Approve</span>
            <span className="border border-line-strong px-3 py-1.5 text-muted">Reject</span>
          </span>
        </div>
      </div>
    </Frame>
  );
}

export function DustMock() {
  const zones: [string, number][] = [["CRUSHER", 82], ["H-3", 64], ["PIT 2", 55], ["DUMP E", 38], ["WORKSHOP", 28]];
  return (
    <Frame tag="PM10 / BY ZONE / LAST 3 H">
      <div className="p-4">
        <svg viewBox="0 0 320 150" className="w-full" aria-hidden>
          <line x1="8" y1="48" x2="312" y2="48" stroke="var(--accent)" strokeDasharray="3 3" />
          <text x="312" y="42" textAnchor="end" fontSize="7.5" fill="var(--accent)" fontFamily={MONO} letterSpacing="0.6">EXPOSURE LIMIT</text>
          {zones.map(([z, v], i) => {
            const h = v * 1.15, x = 14 + i * 60;
            return (<g key={z}>
              <rect x={x} y={124 - h} width="38" height={h} fill={v > 70 ? "var(--accent)" : "#ededed"} fillOpacity={v > 70 ? 0.95 : 0.35} />
              <text x={x + 19} y="140" textAnchor="middle" fontSize="7.5" fill="#8b8b94" fontFamily={MONO} letterSpacing="0.5">{z}</text>
            </g>);
          })}
        </svg>
        <p className="tnum mt-2 flex justify-between border-t border-line pt-2 font-mono text-[10px] uppercase tracking-[0.06em]"><span className="text-accent">Crusher above limit · 3 h</span><span className="text-dim">Day shift A</span></p>
      </div>
    </Frame>
  );
}

export function FatigueMock() {
  const shifts: [string, string, number][] = [["Night B", "4 trucks · 11+ h duty", 92], ["Day A", "9 trucks · 9.5 h avg", 68], ["Day C", "6 trucks · 8.8 h avg", 55]];
  return (
    <Frame tag="FATIGUE / OPT-IN / SHIFT LEVEL" status={<span className="label-mono text-[10px]">CONSENT-BASED</span>}>
      <div className="p-4">
        <p className="tnum font-mono text-[12px] uppercase tracking-[0.06em] text-fg">Consent: 42 of 180 workers opted in</p>
        <div className="mt-2 h-1.5 bg-line"><div className="h-full bg-accent" style={{ width: `${(42 / 180) * 100}%` }} /></div>
        <ul className="mt-5 space-y-3">
          {shifts.map(([s, d, w]) => (
            <li key={s}>
              <div className="flex justify-between font-mono text-[11px] uppercase tracking-[0.06em]"><span className="text-fg">{s}</span><span className="text-dim">{d}</span></div>
              <div className="mt-1.5 h-1 bg-line"><div className={cn("h-full", w > 80 ? "bg-warn" : "bg-fg/40")} style={{ width: `${w}%` }} /></div>
            </li>
          ))}
        </ul>
        <p className="mt-4 border-t border-line pt-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-dim">Hours per shift and truck only · no names · never for discipline</p>
      </div>
    </Frame>
  );
}

export function AccessHistoryMock() {
  const rows = [
    ["12 Dec · 09:14", "Safety officer", "Incident NM-0873", "Investigation"],
    ["11 Dec · 16:02", "Shift supervisor", "Roster, night B", "Shift handover"],
    ["09 Dec · 11:40", "Safety officer", "Training record", "Audit"],
  ];
  return (
    <Frame tag="MY DATA ACCESS HISTORY">
      <ol className="divide-y divide-line">
        {rows.map(([t, who, what, why]) => (
          <li key={t} className="grid grid-cols-[6.5rem_1fr] gap-3 px-4 py-3 text-[12.5px]">
            <span className="tnum font-mono text-[11px] text-dim">{t}</span>
            <span><span className="text-fg">{who}</span> <span className="text-muted">looked at {what}</span><span className="mt-0.5 block font-mono text-[10.5px] uppercase tracking-[0.06em] text-dim">Reason: {why}</span></span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}
