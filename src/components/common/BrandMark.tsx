import {useState} from 'react';

interface BrandMarkProps {
  name?: string;
  logoUrl?: string;
  lightText?: boolean;
}

export function BrandMark({name = 'RDX OTP PANEL', logoUrl, lightText = false}: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);
  const safeLogo =
    logoUrl && (logoUrl.startsWith('https://') || logoUrl.startsWith('/')) && !imgError ? logoUrl : null;

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      {safeLogo ? (
        <img
          src={safeLogo}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-8 w-8 rounded-lg object-cover"
        />
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 text-white shadow-sm">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4.5 w-4.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2L4 5.5v6.2c0 5.1 3.4 9.7 8 11 4.6-1.3 8-5.9 8-11V5.5L12 2z" />
            <path d="M9.5 12l1.8 1.8 3.6-3.8" />
          </svg>
        </span>
      )}
      <span
        className={`font-display text-lg font-bold tracking-tight whitespace-nowrap ${
          lightText ? 'text-white' : 'text-slate-900'
        }`}
      >
        {name}
      </span>
    </span>
  );
}
