import React, { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}) => {
  const [hasError, setHasError] = useState(false);

  if (src === 'svg:breadboard') {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center p-6 select-none"
      >
        <svg
          viewBox="0 0 320 220"
          className="w-full h-full max-w-[260px]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="24"
            y="36"
            width="272"
            height="120"
            rx="6"
            className="fill-light-surface-container-lowest dark:fill-dark-surface-container stroke-light-outline-variant dark:stroke-dark-outline-variant"
            strokeWidth="2"
          />
          <line
            x1="40"
            y1="52"
            x2="280"
            y2="52"
            className="stroke-light-primary dark:stroke-dark-primary"
            strokeWidth="2"
          />
          <line
            x1="40"
            y1="140"
            x2="280"
            y2="140"
            className="stroke-light-secondary dark:stroke-dark-secondary"
            strokeWidth="2"
          />
          <rect
            x="36"
            y="88"
            width="248"
            height="16"
            rx="2"
            className="fill-light-surface-container dark:fill-dark-surface-container-high"
          />
          {Array.from({ length: 14 }).map((_, i) => (
            <g key={i}>
              <circle
                cx={48 + i * 17}
                cy="68"
                r="2.5"
                className="fill-light-on-surface-variant/60 dark:fill-dark-on-surface-variant/60"
              />
              <circle
                cx={48 + i * 17}
                cy="78"
                r="2.5"
                className="fill-light-on-surface-variant/60 dark:fill-dark-on-surface-variant/60"
              />
              <circle
                cx={48 + i * 17}
                cy="114"
                r="2.5"
                className="fill-light-on-surface-variant/60 dark:fill-dark-on-surface-variant/60"
              />
              <circle
                cx={48 + i * 17}
                cy="124"
                r="2.5"
                className="fill-light-on-surface-variant/60 dark:fill-dark-on-surface-variant/60"
              />
            </g>
          ))}
          <path
            d="M82 68 C 82 32, 167 32, 167 78"
            className="stroke-light-secondary dark:stroke-dark-secondary"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M116 124 C 116 178, 218 178, 218 114"
            className="stroke-light-primary dark:stroke-dark-primary"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect
            x="134"
            y="84"
            width="52"
            height="24"
            rx="3"
            className="fill-light-on-surface dark:fill-dark-surface-container-highest"
          />
          <text
            x="160"
            y="100"
            textAnchor="middle"
            className="fill-light-surface-container-lowest dark:fill-dark-on-surface font-mono text-[10px]"
          >
            830-PTS
          </text>
        </svg>
      </div>
    );
  }

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full bg-light-surface-container dark:bg-dark-surface-container flex flex-col items-center justify-center gap-2 p-4 text-center"
      >
        <span className="material-symbols-outlined text-[32px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          inventory_2
        </span>
        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 max-w-[200px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
