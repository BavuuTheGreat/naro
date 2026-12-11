export function LogoMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="0.5" y="0.5" width="19" height="19" stroke="currentColor" strokeOpacity="0.55" />
      <path d="M4 16V4l12 12V4" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="miter" />
      <rect x="14.5" y="2.5" width="3" height="3" fill="var(--accent)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5 text-fg">
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-[-0.03em]">Naro</span>
    </span>
  );
}
