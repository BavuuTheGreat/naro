"use client";

import { GlitchText } from "@/components/common/GlitchText";
import { Photo } from "@/components/common/Photo";

/** Full-width graded image moment with an inset gutter, mono caption and one statement. */
export function ImageBand({ src, label, title, meta }: { src: string; label: string; title: string; meta?: string }) {
  return (
    <section className="border-b border-line px-3 py-3 md:px-8 md:py-8">
      <div className="relative mx-auto flex min-h-[380px] max-w-[1280px] items-end overflow-hidden border border-line md:min-h-[560px]">
        <Photo src={src} sizes="(min-width: 1280px) 1280px, 100vw" className="scale-[1.02]" />
        <div className="photo-fade-b absolute inset-0 z-[3]" aria-hidden />
        <i className="cx tl z-[4]" /><i className="cx br z-[4]" />
        <div className="relative z-[4] grid w-full grid-cols-12 items-end gap-y-4 p-6 md:p-10">
          <div className="col-span-12 md:col-span-8">
            <p className="label-mono text-accent"><GlitchText>{label}</GlitchText></p>
            <h2 className="display-xl mt-4 text-[34px] uppercase md:text-[60px]"><GlitchText as="span" className="block">{title}</GlitchText></h2>
          </div>
          {meta && <p className="label-mono col-span-12 md:col-span-4 md:text-right">{meta}</p>}
        </div>
      </div>
    </section>
  );
}
