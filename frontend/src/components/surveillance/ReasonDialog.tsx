"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useFocusTrap } from "@/components/common/useFocusTrap";
import { useSt } from "@/data/surveillance/i18n";
import { cn } from "@/lib/utils";

/** Modal that demands a stated reason / purpose. `onConfirm` returns an error string or null on success. Every use is audited by the caller. */
interface Props {
  open: boolean; title: string; lead: ReactNode; label?: string; confirm: string; minLen?: number;
  extra?: { label: string; placeholder?: string; defaultValue?: string } | null;
  onConfirm: (reason: string, extra: string) => string | null; onClose: () => void;
}
export function ReasonDialog(p: Props) {
  // The form mounts only while open, so its state resets for free on every open.
  return <AnimatePresence>{p.open && <Form key="form" {...p} />}</AnimatePresence>;
}

function Form({ title, lead, label = "Reason", confirm, minLen = 5, extra, onConfirm, onClose }: Props) {
  const [text, setText] = useState("");
  const [ex, setEx] = useState(extra?.defaultValue ?? "");
  const [err, setErr] = useState<string | null>(null);
  const ts = useSt();
  const id = useId();
  const first = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const box = useRef<HTMLFormElement>(null);
  useFocusTrap(box, onClose);
  useEffect(() => {
    const t = setTimeout(() => first.current?.focus(), 30);
    return () => clearTimeout(t);
  }, []);
  const submit = () => { const e = onConfirm(text, ex); if (e) setErr(e); else onClose(); };
  const ok = text.trim().length >= minLen;
  return (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-bg/80 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={onClose}>
          <motion.form ref={box} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); submit(); }}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={{ duration: 0.18, ease: "easeOut" }}
            className="ticks w-full max-w-md border border-line-strong bg-surface">
            <div className="flex h-10 items-center justify-between border-b border-line px-4">
              <h2 id={`${id}-t`} className="label-mono text-fg">{title}</h2>
              <button type="button" onClick={onClose} aria-label="Cancel" className="text-dim transition-colors hover:text-fg"><X className="size-4" /></button>
            </div>
            <div className="space-y-3 p-4">
              <p className="text-[13px] leading-relaxed text-muted">{lead}</p>
              {extra && (
                <label className="block"><span className="label-mono">{extra.label}</span>
                  <input ref={first as React.RefObject<HTMLInputElement>} value={ex} onChange={(e) => { setEx(e.target.value); setErr(null); }} placeholder={extra.placeholder} autoComplete="off"
                    className="mt-1.5 h-9 w-full border border-line-strong bg-bg px-2.5 font-mono text-[13px] uppercase text-fg outline-none placeholder:normal-case placeholder:text-dim focus:border-accent" /></label>
              )}
              <label className="block"><span className="label-mono">{label} <span className="text-accent">*</span></span>
                <textarea ref={extra ? undefined : (first as React.RefObject<HTMLTextAreaElement>)} value={text} onChange={(e) => { setText(e.target.value); setErr(null); }} rows={3} required aria-describedby={`${id}-h`}
                  className="mt-1.5 w-full resize-none border border-line-strong bg-bg px-2.5 py-2 text-[13px] text-fg outline-none placeholder:text-dim focus:border-accent" placeholder={ts("s.reasonHint")} /></label>
              <p id={`${id}-h`} className={cn("min-h-4 font-mono text-[10.5px]", err ? "text-crit" : "text-dim")} role={err ? "alert" : undefined}>{err ?? `Min ${minLen} characters. Logged with your name and the time.`}</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-line p-3">
              <button type="button" onClick={onClose} className="h-8 border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.08em] text-muted transition-colors hover:text-fg">Cancel</button>
              <button type="submit" disabled={!ok} className="h-8 bg-accent px-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-accent-ink transition-opacity duration-150 disabled:opacity-35">{confirm}</button>
            </div>
          </motion.form>
        </motion.div>
  );
}
