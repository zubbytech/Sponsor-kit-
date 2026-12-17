import React, { useId } from 'react';

interface SponsorKitLogoProps {
  className?: string;
}

export function SponsorKitLogo({ className = 'w-8 h-8' }: SponsorKitLogoProps) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const boltId = `${uid}-bolt`;

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="2"
          y1="2"
          x2="34"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#18181B" />
          <stop offset="55%" stopColor="#4C0519" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
        <linearGradient
          id={boltId}
          x1="22"
          y1="5"
          x2="14"
          y2="31"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FB7185" />
        </linearGradient>
      </defs>

      {/* Architectural Dark-Crimson Shield Frame */}
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="9"
        fill={`url(#${bgId})`}
        stroke="#F43F5E"
        strokeOpacity="0.5"
        strokeWidth="1.2"
      />

      {/* Sharp Lightning Strike */}
      <path
        d="M22.2 5.5L11.2 19.6H18.1L14.8 30.5L26.8 16H19.4L22.2 5.5Z"
        fill={`url(#${boltId})`}
      />

      {/* Floating Dollar Sign with Subtle Aura */}
      <g className="animate-icon-float">
        <circle cx="9.8" cy="10.2" r="4.6" fill="#F43F5E" fillOpacity="0.32" />
        <path
          d="M9.8 5.8V14.6M11.9 7.8C11.9 7 11 6.5 9.8 6.5C8.5 6.5 7.7 7.1 7.7 8C7.7 9 8.6 9.4 9.8 9.8C11.1 10.2 12 10.7 12 11.8C12 12.8 11 13.5 9.8 13.5C8.5 13.5 7.6 12.9 7.5 12"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>

      {/* Electric Diamond Spark */}
      <path
        d="M26.5 23.5L27.9 25L26.5 26.5L25.1 25L26.5 23.5Z"
        fill="#FEF08A"
      />
    </svg>
  );
}

interface SponsorKitBrandProps {
  size?: 'sm' | 'md' | 'lg';
  showEmblem?: boolean;
  className?: string;
}

export function SponsorKitBrand({
  size = 'md',
  showEmblem = true,
  className = '',
}: SponsorKitBrandProps) {
  const kGradId = useId();
  const iconSize =
    size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-9 h-9' : 'w-8 h-8';
  const textSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <span
      className={`inline-flex items-center gap-2.5 font-display font-bold tracking-tight whitespace-nowrap shrink-0 ${textSize} ${className}`}
    >
      {showEmblem && (
        <SponsorKitLogo
          className={`${iconSize} transition-transform duration-200 group-hover:scale-105`}
        />
      )}
      <span className="inline-flex items-baseline leading-none text-zinc-900 dark:text-white">
        <span>Sponsor</span>
        {/* Custom Lightning-Bolt 'K' Logo Letter */}
        <svg
          viewBox="0 0 18 22"
          fill="none"
          aria-label="K"
          className="inline-block w-[0.8em] h-[0.98em] ml-[0.04em] mr-[0.01em] translate-y-[0.11em] shrink-0"
        >
          <defs>
            <linearGradient
              id={kGradId}
              x1="6"
              y1="3"
              x2="16"
              y2="19"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="55%" stopColor="#F43F5E" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
          </defs>
          <rect
            x="1.6"
            y="3"
            width="3.2"
            height="16"
            rx="0.6"
            fill="currentColor"
          />
          <path
            d="M12.1 3H15.6L8.6 10.4H11.6L16.0 19H12.4L8.6 11.7H6.0L12.1 3Z"
            fill={`url(#${kGradId})`}
          />
        </svg>
        <span className="text-rose-600 dark:text-rose-400">it</span>
      </span>
    </span>
  );
}
