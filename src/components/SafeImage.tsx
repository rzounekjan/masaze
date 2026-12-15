import { useState } from 'react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'Masáže na Ládví',
  fallbackSubtitle = 'Praha 8 · OD Ládví',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative overflow-hidden bg-gradient-to-br from-[#EDF4F1] via-[#F4F6F4] to-[#E1EBE6] flex flex-col items-center justify-center p-8 text-center ${className}`}
      >
        <svg
          className="w-12 h-12 text-[#14533C]/40 mb-4"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="1" />
          <path
            d="M24 8C24 18 16 24 10 24C16 24 24 30 24 40C24 30 32 24 38 24C32 24 24 18 24 8Z"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>
        <span className="font-editorial text-2xl font-medium text-[#111A17]">
          {fallbackTitle}
        </span>
        <span className="mt-1.5 text-xs text-[#4A5852] tracking-wide">
          {fallbackSubtitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
