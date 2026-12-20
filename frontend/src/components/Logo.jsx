export function BrandLogo({ size = 36, darkText = true }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="csGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B9A5" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill="#101C2C" stroke="url(#csGrad)" strokeWidth="2.5" />
        <path
          d="M32 13C22.611 13 15 20.611 15 30C15 41.2 28.5 51.4 31.1 53.2C31.65 53.58 32.35 53.58 32.9 53.2C35.5 51.4 49 41.2 49 30C49 20.611 41.389 13 32 13Z"
          fill="url(#csGrad)"
        />
        <circle cx="32" cy="29" r="10.5" fill="#101C2C" />
        <path
          d="M27.5 29.2L30.6 32.3L36.8 26.1"
          stroke="#36CFC9"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="leading-tight">
        <div className={`font-display font-bold tracking-tight text-base ${darkText ? 'text-[#101C2C]' : 'text-white'}`}>
          CivicSense <span className="text-[#10B9A5]">AI</span>
        </div>
        <div className={`text-[10px] font-semibold tracking-widest uppercase ${darkText ? 'text-slate-500' : 'text-slate-400'}`}>
          Verified Resolution
        </div>
      </div>
    </div>
  );
}
