"use client";

import { useMemo, type ReactNode } from "react";
import { AlertTriangle, Check, Minus } from "lucide-react";
import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { ReasoningTrace } from "@/components/common/ReasoningTrace";
import { SectionLabel } from "@/components/common/SectionLabel";
import { SCRIPTS } from "@/data/assistant";
import { detectMismatches } from "@/data/detect";
import { initialSim } from "@/data/sim";
import { useI18n, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function Frame({ tag, children, className }: { tag: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("ticks border border-line bg-surface", className)}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="label-mono">{tag}</span>
        <span className="flex gap-1" aria-hidden>{[0, 1, 2].map((i) => <i key={i} className="size-1.5 bg-line-strong" />)}</span>
      </div>
      {children}
    </div>
  );
}

/* 01: ontology graph */
const NODES: Record<string, [number, number, string]> = {
  Mine: [10, 18, "Mine"], Stockpile: [150, 18, "Stockpile"], Ticket: [290, 18, "WeighbridgeTicket"], Mismatch: [430, 18, "Mismatch"],
  Lot: [150, 108, "ExchangeLot"], Shipment: [290, 108, "Shipment"], Truck: [430, 108, "Truck"],
  Payment: [150, 198, "Payment"], Border: [290, 198, "BorderCrossing"], Customs: [430, 198, "CustomsDeclaration"],
};
const EDGES: [string, string][] = [["Mine", "Stockpile"], ["Stockpile", "Ticket"], ["Ticket", "Shipment"], ["Lot", "Shipment"], ["Shipment", "Truck"], ["Shipment", "Border"], ["Border", "Customs"], ["Lot", "Payment"], ["Mismatch", "Shipment"]];

function OntologyMock() {
  const c = (k: string): [number, number] => [NODES[k][0] + 60, NODES[k][1] + 17];
  return (
    <Frame tag="ONTOLOGY / OBJECT GRAPH">
      <svg viewBox="0 0 560 250" className="w-full p-4" role="img" aria-label="Graph linking mine, stockpile, weighbridge ticket, shipment, exchange lot, truck, border crossing, customs declaration, payment and mismatch objects">
        {EDGES.map(([a, b]) => {
          const [x1, y1] = c(a), [x2, y2] = c(b);
          const flag = a === "Mismatch";
          return <line key={a + b} x1={x1} y1={y1} x2={x2} y2={y2} stroke={flag ? "#d9822b" : "#ededed"} strokeOpacity={flag ? 0.9 : 0.25} strokeDasharray={flag ? "3 4" : undefined} />;
        })}
        {Object.entries(NODES).map(([k, [x, y, label]]) => {
          const hot = k === "Mismatch" || k === "Shipment";
          return (
            <g key={k}>
              <rect x={x} y={y} width="120" height="34" fill="#111113" stroke={hot ? "#d9822b" : "#ededed"} strokeOpacity={hot ? 1 : 0.3} />
              <text x={x + 60} y={y + 21} textAnchor="middle" fontSize="10" fill="#ededed" fontFamily="var(--font-jbmono), monospace">{label}</text>
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

/* 02: custody timeline */
function CustodyMock() {
  const s = useMemo(() => initialSim().shipments[1], []);
  const m = detectMismatches(s);
  const bad = m.some((x) => x.type === "weight_drift");
  const rows = [
    { t: "06:12", k: "Mine weighbridge", d: `${s.ticketId} · ${s.ticketTonnes.toFixed(1)} t`, ok: true },
    { t: "06:40", k: "Exchange lot", d: `${s.lotId} · ${s.buyer}`, ok: s.lotId !== null },
    { t: "11:05", k: "AGV checkpoint", d: s.agvPassed ? "Pass recorded" : "Not passed", ok: s.agvPassed },
    { t: "17:48", k: "Customs declaration", d: `${s.customsId} · ${s.declaredTonnes?.toFixed(1)} t · HS ${s.hsCode}`, ok: !bad },
  ];
  return (
    <Frame tag={`${s.id} / CUSTODY TIMELINE`}>
      <ol className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.k} className="grid grid-cols-[3.5rem_1.25rem_1fr] items-start gap-3 px-4 py-3.5 text-[13px]">
            <span className="tnum font-mono text-dim">{r.t}</span>
            <span className={r.ok ? "text-ok" : "text-crit"}>{r.ok ? <Check className="size-4" aria-label="ok" /> : <AlertTriangle className="size-4" aria-label="mismatch" />}</span>
            <span><span className="block text-fg">{r.k}</span><span className="tnum font-mono text-[12px] text-muted">{r.d}</span></span>
          </li>
        ))}
      </ol>
      {bad && <p className="tnum border-t border-line bg-crit/10 px-4 py-2.5 font-mono text-[12px] text-crit">{m.find((x) => x.type === "weight_drift")?.detail}</p>}
    </Frame>
  );
}

/* 03: rules + hits */
const sevCls = { critical: "text-crit", warning: "text-warn", info: "text-muted" } as const;
function MismatchMock() {
  const rows = useMemo(() => initialSim().alerts.filter((a) => a.ref).slice(0, 6), []);
  return (
    <Frame tag="MISMATCH RULES / v1 / TOLERANCE 2.0%">
      <table className="w-full text-left text-[13px]">
        <thead><tr className="label-mono border-b border-line"><th className="px-4 py-2 font-normal">Severity</th><th className="px-2 py-2 font-normal">Object</th><th className="px-2 py-2 font-normal">Finding</th></tr></thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} className="border-b border-line last:border-0">
              <td className={cn("px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.08em]", sevCls[a.severity])}>{a.severity}</td>
              <td className="tnum px-2 py-2.5 font-mono text-[12px] text-muted">{a.ref}</td>
              <td className="px-2 py-2.5 text-fg">{a.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  );
}

/* 04: assistant */
function AssistantMock() {
  const answer = useMemo(() => SCRIPTS[0].run(initialSim().shipments), []);
  return (
    <Frame tag="ASSISTANT / MOCK TRANSCRIPT">
      <div className="space-y-4 p-4">
        <p className="border border-line-strong bg-surface-2 px-3 py-2 text-[13px] text-fg">{SCRIPTS[0].prompt}</p>
        <ReasoningTrace answer={answer} />
      </div>
    </Frame>
  );
}

const ROWS: { n: string; tag: string; title: Key; body: Key; mock: ReactNode }[] = [
  { n: "01", tag: "ONTOLOGY", title: "cap.1.title", body: "cap.1.body", mock: <OntologyMock /> },
  { n: "02", tag: "CUSTODY", title: "cap.2.title", body: "cap.2.body", mock: <CustodyMock /> },
  { n: "03", tag: "MISMATCHES", title: "cap.3.title", body: "cap.3.body", mock: <MismatchMock /> },
  { n: "04", tag: "ASSISTANT", title: "cap.4.title", body: "cap.4.body", mock: <AssistantMock /> },
];

export function Capabilities() {
  const { t } = useI18n();
  return (
    <section id="capabilities" className="border-b border-line">
      <div className="mx-auto max-w-[1280px] divide-y divide-line px-5 md:px-8">
        {ROWS.map((r, i) => (
          <Reveal key={r.n} className="grid grid-cols-12 items-center gap-y-10 py-20 md:gap-x-10 md:py-28">
            <div className={cn("col-span-12 md:col-span-5", i % 2 && "md:order-2 md:col-start-8")}>
              <SectionLabel n={r.n}>{r.tag}</SectionLabel>
              <h2 className="display mt-5 text-[32px] md:text-[40px]"><GlitchText>{t(r.title)}</GlitchText></h2>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted">{t(r.body)}</p>
              <p className="label-mono mt-6 flex items-center gap-2"><Minus className="size-3" aria-hidden />Illustrative data</p>
            </div>
            <div className={cn("col-span-12 md:col-span-7", i % 2 && "md:order-1 md:col-start-1")}>{r.mock}</div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
