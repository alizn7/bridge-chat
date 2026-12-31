export function LogoMark({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true">
      <rect width="44" height="44" rx="13" fill="#ff7253" />
      <path d="M8.5 33V22.5a13.5 13.5 0 0 1 27 0V33h-6.7V23a6.8 6.8 0 0 0-13.6 0v10z" fill="#fff" />
      <circle cx="22" cy="26" r="3.2" fill="#0d3d47" />
      <rect x="5.5" y="32" width="33" height="4.2" fill="#ffc46b" />
    </svg>
  );
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex w-fit items-center gap-3 ${className}`}>
      <LogoMark />
      <span className="font-display text-[28px] leading-none">گذر</span>
    </span>
  );
}
