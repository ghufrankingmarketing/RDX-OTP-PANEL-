import {useState} from 'react';

interface BrandMarkProps {
  name?: string;
  tagline?: string;
  logoUrl?: string;
  lightText?: boolean;
}

export function BrandMark({name = 'RDX OTP PANEL', tagline, logoUrl, lightText = false}: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);
  const safeLogo =
    logoUrl && (logoUrl.startsWith('https://') || logoUrl.startsWith('/')) && !imgError ? logoUrl : null;

  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
      {safeLogo ? (
        <img
          src={safeLogo}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg object-cover shrink-0"
        />
      ) : (
        <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0F2A5F] via-[#1D4ED8] to-[#2563EB] text-white shadow-sm ring-1 ring-blue-500/30">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4 sm:h-5 sm:w-5"
            aria-hidden="true"
          >
            <path
              d="M12 2.5L4.5 5.8v5.9c0 4.8 3.2 9.1 7.5 10.3 4.3-1.2 7.5-5.5 7.5-10.3V5.8L12 2.5z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path
              d="M8.8 14.8V9.2h2.7c1.2 0 1.9.6 1.9 1.6 0 .8-.5 1.4-1.4 1.6l1.7 2.4M8.8 12.2h2.6"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="15.7" cy="9.6" r="1" fill="currentColor" />
          </svg>
        </span>
      )}
      <span className="flex flex-col text-left leading-tight min-w-0">
        <span
          className={`font-display text-sm sm:text-base lg:text-lg font-bold tracking-tight whitespace-nowrap truncate ${
            lightText ? 'text-white' : 'text-slate-900'
          }`}
        >
          {name}
        </span>
        {tagline && (
          <span
            className={`text-[10px] sm:text-[11px] font-medium whitespace-nowrap truncate ${
              lightText ? 'text-blue-200/80' : 'text-blue-700'
            }`}
          >
            {tagline}
          </span>
        )}
      </span>
    </span>
  );
}
