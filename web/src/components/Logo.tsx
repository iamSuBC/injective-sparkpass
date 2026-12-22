export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="logo-mark" style={{ width: size, height: size }}>
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id="sparkpass-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4f8cff" />
            <stop offset="1" stopColor="#38e1ff" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11" fill="#0a1022" />
        <rect x="1" y="1" width="38" height="38" rx="10" fill="url(#sparkpass-logo)" fillOpacity="0.16" stroke="url(#sparkpass-logo)" strokeOpacity="0.55" />
        <path d="M22.4 6.5 11.8 22.3h7.6l-1.2 11.2 10.6-16.4h-7.3l0.9-10.6Z" fill="url(#sparkpass-logo)" />
      </svg>
    </span>
  );
}
