"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Frame } from "@/components/common/Frame";
import type { ProductSlug } from "@/data/products";

const MONO = "var(--font-jbmono), monospace";

/** Counts up while mounted; static under reduced motion. */
function useTicker(start: number, step: number, ms: number) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(start);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setV((x) => x + step), ms);
    return () => clearInterval(id);
  }, [reduce, step, ms]);
  return v;
}

function Live({ label = "LIVE" }: { label?: string }) {
  return <span className="label-mono flex items-center gap-1.5 text-[10px]"><i className="live-dot size-1.5 bg-ok" />{label}</span>;
}

function MiningMock() {
  const tonnes = useTicker(18420.0, 0.6, 900);
  const bars = [30, 44, 38, 52, 47, 61, 55, 68, 58, 72, 66, 78, 70, 84, 76, 90];
  const stages = ["PIT", "SCALE", "LOT", "AGV", "CUSTOMS"];
  return (
    <Frame tag="CUSTODY / SHP-0417" status={<Live />}>
      <div className="p-4">
        <svg viewBox="0 0 300 44" className="w-full" aria-hidden>
          <line x1="14" y1="14" x2="286" y2="14" stroke="#fff" strokeOpacity="0.18" />
          {stages.map((s, i) => {
            const x = 14 + i * 68, bad = i === 4;
            return (<g key={s}>
              <rect x={x - 5} y="9" width="10" height="10" fill="var(--surface)" stroke={bad ? "var(--accent)" : "#ededed"} strokeOpacity={bad ? 1 : 0.5} />
              {bad && <rect x={x - 2} y="12" width="4" height="4" fill="var(--accent)" />}
              <text x={x} y="38" textAnchor="middle" fontSize="8" letterSpacing="0.8" fill="#8b8b94" fontFamily={MONO}>{s}</text>
            </g>);
          })}
          <circle r="2.5" cy="14" fill="var(--accent)"><animate attributeName="cx" values="14;286" dur="4.5s" repeatCount="indefinite" /></circle>
        </svg>
        <div className="mt-3 flex items-end justify-between gap-4">
          <div>
            <p className="label-mono text-[10px]">TONNES / 24H</p>
            <p className="tnum font-mono text-[26px] leading-none tracking-tight text-fg">{tonnes.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} <span className="text-[13px] text-dim">t</span></p>
          </div>
          <svg viewBox="0 0 96 32" className="h-8 w-24" aria-hidden>
            {bars.map((b, i) => <rect key={i} x={i * 6} y={32 - b * 0.32} width="4" height={b * 0.32} fill={i === bars.length - 1 ? "var(--accent)" : "#fff"} fillOpacity={i === bars.length - 1 ? 1 : 0.28} />)}
          </svg>
        </div>
        <p className="tnum mt-3 border-t border-line pt-2.5 font-mono text-[11px] text-crit">TICKET 28.4 t / DECLARED 31.0 t / +9.2%</p>
      </div>
    </Frame>
  );
}

function SurveillanceMock() {
  const cams = [
    { id: "CAM-014", box: [34, 38, 22, 40], tag: "PERSON 0.93", crit: false },
    { id: "CAM-027", box: [52, 52, 34, 20], tag: "VEHICLE 0.97", crit: false },
    { id: "CAM-031", box: [22, 30, 26, 48], tag: "CROWD 0.81", crit: true },
    { id: "CAM-008", box: [58, 34, 20, 34], tag: "PERSON 0.88", crit: false },
  ];
  return (
    <Frame tag="CAMERA NETWORK / 4 OF 312" status={<Live />}>
      <div className="grid grid-cols-2 gap-px bg-line">
        {cams.map((c, i) => (
          <div key={c.id} className="relative aspect-[16/10] overflow-hidden bg-bg">
            <svg viewBox="0 0 100 75" className="absolute inset-0 size-full" preserveAspectRatio="none" aria-hidden>
              {/* perspective floor lines */}
              {[-20, 0, 20, 40, 60, 80, 100, 120].map((x) => <line key={x} x1={50 + (x - 50) * 0.15} y1="30" x2={x} y2="75" stroke="#fff" strokeOpacity="0.07" strokeWidth="0.3" />)}
              {[34, 40, 49, 61].map((y) => <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#fff" strokeOpacity="0.06" strokeWidth="0.3" />)}
              <rect x="6" y="14" width="18" height="16" fill="#fff" fillOpacity="0.04" /><rect x="74" y="10" width="20" height="20" fill="#fff" fillOpacity="0.035" />
              <g className="sv-bob" style={{ animationDelay: `${i * -1.4}s` }}>
                <rect x={c.box[0]} y={c.box[1]} width={c.box[2]} height={c.box[3]} fill="none" stroke={c.crit ? "var(--accent)" : "#3fb67a"} strokeWidth="0.7" />
                <rect x={c.box[0]} y={c.box[1] - 5.5} width={c.tag.length * 2.55 + 3} height="5.5" fill={c.crit ? "var(--accent)" : "#3fb67a"} />
                <text x={c.box[0] + 1.5} y={c.box[1] - 1.5} fontSize="3.4" fill="#0a0a0b" fontFamily={MONO}>{c.tag}</text>
              </g>
            </svg>
            <span className="absolute left-1.5 top-1.5 font-mono text-[9px] tracking-[0.06em] text-fg/80">{c.id}</span>
            <span className="absolute right-1.5 top-1.5 flex items-center gap-1 font-mono text-[9px] text-crit"><i className="live-dot size-1 rounded-full bg-crit" />REC</span>
          </div>
        ))}
      </div>
    </Frame>
  );
}

function TrafficMock() {
  const segs: { d: string; c: string }[] = [
    { d: "M20 70 L70 70 L110 52", c: "#3fb67a" }, { d: "M110 52 L160 40 L210 40", c: "#e3c04a" },
    { d: "M110 52 L120 100 L150 118", c: "#ef5f55" }, { d: "M20 112 L60 112 L120 100", c: "#e3c04a" },
    { d: "M210 40 L226 80 L196 118 L150 118", c: "#3fb67a" }, { d: "M70 70 L60 112", c: "#3fb67a" }, { d: "M160 40 L150 12", c: "#3fb67a" },
  ];
  return (
    <Frame tag="UB / CONGESTION / 17:40" status={<Live label="PREVIEW" />}>
      <div className="p-3">
        <svg viewBox="0 0 240 130" className="w-full" aria-hidden>
          <path d="M0 20H240M0 60H240M0 100H240M40 0V130M100 0V130M160 0V130M220 0V130" stroke="#fff" strokeOpacity="0.045" />
          {segs.map((s, i) => <path key={i} d={s.d} fill="none" stroke={s.c} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" strokeOpacity="0.9" />)}
          <circle cx="120" cy="100" r="9" fill="none" stroke="var(--accent)" strokeWidth="1" className="sv-ping" />
          <circle cx="120" cy="100" r="3" fill="var(--accent)" />
          <text x="130" y="97" fontSize="8" fill="#a1a1aa" fontFamily={MONO} letterSpacing="0.6">HOTSPOT 14</text>
        </svg>
        <p className="tnum mt-1 flex justify-between border-t border-line pt-2 font-mono text-[10px] uppercase tracking-[0.06em] text-dim"><span>AVG 14 KM/H</span><span>3 INCIDENTS</span></p>
      </div>
    </Frame>
  );
}

function EmergencyMock() {
  const blips: [number, number][] = [[62, 40], [150, 90], [178, 52], [96, 100]];
  return (
    <Frame tag="DISTRESS / DZUD ALERT" status={<span className="label-mono flex items-center gap-1.5 text-[10px] text-crit"><i className="live-dot size-1.5 bg-crit" />1 SOS</span>}>
      <div className="flex items-center gap-3 p-3">
        <svg viewBox="0 0 160 130" className="w-3/5 shrink-0" aria-hidden>
          <defs><linearGradient id="wedge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="var(--accent)" stopOpacity="0" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0.5" /></linearGradient></defs>
          {[20, 40, 60].map((r) => <circle key={r} cx="80" cy="65" r={r} fill="none" stroke="#fff" strokeOpacity="0.12" />)}
          <path d="M80 5V125M20 65H140" stroke="#fff" strokeOpacity="0.1" />
          <g className="sv-sweep"><path d="M80 65 L80 5 A60 60 0 0 1 122 22 Z" fill="url(#wedge)" /></g>
          {blips.map(([x, y], i) => <circle key={i} cx={(x - 80) * 0.5 + 80} cy={(y - 65) * 0.8 + 65} r="1.8" fill="#ededed" fillOpacity="0.7" />)}
          <circle cx="104" cy="44" r="7" fill="none" stroke="var(--crit)" className="sv-ping" />
          <circle cx="104" cy="44" r="2.6" fill="var(--crit)" />
        </svg>
        <dl className="min-w-0 flex-1 space-y-2 font-mono text-[10px] uppercase tracking-[0.06em]">
          <div><dt className="text-dim">Signal</dt><dd className="text-crit">SOS / Sum 07</dd></div>
          <div><dt className="text-dim">Position</dt><dd className="tnum text-fg">46.8N 99.1E</dd></div>
          <div><dt className="text-dim">Nearest</dt><dd className="tnum text-fg">Team 3 / 42 km</dd></div>
        </dl>
      </div>
    </Frame>
  );
}

function BorderMock() {
  return (
    <Frame tag="CROSSING / LANE 2" status={<Live label="PREVIEW" />}>
      <div className="p-4">
        <svg viewBox="0 0 260 90" className="w-full" aria-hidden>
          <line x1="0" y1="30" x2="260" y2="30" stroke="#fff" strokeOpacity="0.2" /><line x1="0" y1="58" x2="260" y2="58" stroke="#fff" strokeOpacity="0.2" />
          <line x1="130" y1="14" x2="130" y2="74" stroke="var(--accent)" strokeDasharray="2 3" />
          <text x="130" y="86" textAnchor="middle" fontSize="7.5" fill="#8b8b94" fontFamily={MONO} letterSpacing="0.8">BORDER LINE</text>
          {[0, 1, 2].map((i) => (
            <rect key={i} y="37" width="22" height="14" fill="#17171a" stroke={i === 1 ? "var(--accent)" : "#ededed"} strokeOpacity={i === 1 ? 1 : 0.45}>
              <animate attributeName="x" values="-30;270" dur="9s" begin={`${-i * 3}s`} repeatCount="indefinite" />
            </rect>
          ))}
          <g stroke="var(--accent)" fill="none" strokeWidth="1"><path d="M78 33v-6h6M104 33v-6h-6" transform="translate(40 0)" /></g>
        </svg>
        <dl className="tnum mt-2 grid grid-cols-2 gap-3 border-t border-line pt-2.5 font-mono text-[10px] uppercase tracking-[0.06em]">
          <div><dt className="text-dim">Declared</dt><dd className="text-fg">28.0 t / coal</dd></div>
          <div><dt className="text-dim">Observed</dt><dd className="text-accent">31.4 t / flag</dd></div>
        </dl>
      </div>
    </Frame>
  );
}

export function ProductMock({ slug }: { slug: ProductSlug }) {
  return (
    <div aria-hidden>
      {slug === "mining" && <MiningMock />}
      {slug === "surveillance" && <SurveillanceMock />}
      {slug === "traffic" && <TrafficMock />}
      {slug === "emergency" && <EmergencyMock />}
      {slug === "border" && <BorderMock />}
    </div>
  );
}
