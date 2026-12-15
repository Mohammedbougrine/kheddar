/** Logo KHEddAR : sac de courses jaune avec repère de localisation, nom en blanc ou vert. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M16 15v-2a8 8 0 0 1 16 0v2" fill="none" stroke="#f8cb02" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M8 15h32l-2.5 25a4 4 0 0 1-4 3.6h-19a4 4 0 0 1-4-3.6z" fill="#f8cb02" />
      <path d="M24 20.5a7 7 0 0 0-7 7c0 5.2 7 11 7 11s7-5.8 7-11a7 7 0 0 0-7-7z" fill="#033c24" />
      <circle cx="24" cy="27.5" r="2.6" fill="#f8cb02" />
    </svg>
  );
}

export function Logo({ dark = true, tagline = false, size = 40 }: { dark?: boolean; tagline?: boolean | string; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2" dir="ltr">
      <LogoMark size={size} />
      <span className="leading-tight">
        <span className={`block font-extrabold tracking-tight ${dark ? 'text-white' : 'text-brand-900'}`} style={{ fontSize: size * 0.55 }}>
          KHEdd<span className="text-accent-500">AR</span>
        </span>
        {tagline && <span className={`block text-xs ${dark ? 'text-white/80' : 'text-brand-700'}`}>{typeof tagline === 'string' ? tagline : 'Commandez • Achetez • Recevez'}</span>}
      </span>
    </span>
  );
}
