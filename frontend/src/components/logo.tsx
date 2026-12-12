/** skim. mark: a page with a lightning bolt, read any page fast. */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="11" fill="var(--brand)" />
      <path d="M13.5 8.5h9.2c.5 0 1 .2 1.4.6l5.3 5.3c.4.4.6.9.6 1.4v14.7a2 2 0 0 1-2 2H13.5a2 2 0 0 1-2-2v-20a2 2 0 0 1 2-2Z" fill="#fff" />
      <path d="M22.6 8.6v5.4c0 .8.7 1.5 1.5 1.5h5.4Z" fill="var(--brand)" fillOpacity=".22" />
      <path d="M21.6 16.2 16.2 24h4l-1 6.3 5.6-8.1h-4.1l.9-6Z" fill="var(--brand)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="font-heading text-[28px] leading-none tracking-tight">
      skim<span className="text-brand">.</span>
    </span>
  );
}
