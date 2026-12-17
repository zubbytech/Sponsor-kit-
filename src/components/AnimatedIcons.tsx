import React from 'react';

interface IconProps {
  className?: string;
  active?: boolean;
}

export function AnimatedPlaySignalIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="4.5"
        width="19"
        height="15"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M10 9.25L15.25 12L10 14.75V9.25Z"
        fill="currentColor"
        className="animate-signal-wave"
      />
    </svg>
  );
}

export function AnimatedBarsIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 20H21"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect
        x="5.5"
        y="11"
        width="3"
        height="6.5"
        rx="1"
        fill="currentColor"
        className="animate-bar-1"
      />
      <rect
        x="10.5"
        y="6.5"
        width="3"
        height="11"
        rx="1"
        fill="currentColor"
        className="animate-bar-2"
      />
      <rect
        x="15.5"
        y="4"
        width="3"
        height="13.5"
        rx="1"
        fill="currentColor"
        className="animate-bar-3"
      />
    </svg>
  );
}

export function AnimatedShieldVerifyIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} group-hover:scale-105 transition-transform duration-200`}
      aria-hidden="true"
    >
      <path
        d="M12 2.75L4.5 5.75V11.25C4.5 16.05 7.7 20.42 12 21.75C16.3 20.42 19.5 16.05 19.5 11.25V5.75L12 2.75Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M8.75 12.25L11 14.5L15.5 9.75"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-signal-wave"
      />
    </svg>
  );
}

export function AnimatedCalculatorPulseIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} transition-transform duration-200 ${active ? 'scale-110' : 'group-hover:-translate-y-0.5'}`}
      aria-hidden="true"
    >
      <rect
        x="4.5"
        y="2.75"
        width="15"
        height="18.5"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <rect
        x="7.5"
        y="5.75"
        width="9"
        height="3.5"
        rx="1"
        fill="currentColor"
        className="animate-signal-wave"
      />
      <circle cx="8.5" cy="12.75" r="1" fill="currentColor" />
      <circle cx="12" cy="12.75" r="1" fill="currentColor" />
      <circle cx="15.5" cy="12.75" r="1" fill="currentColor" />
      <circle cx="8.5" cy="16.5" r="1" fill="currentColor" />
      <circle cx="12" cy="16.5" r="1" fill="currentColor" />
      <path
        d="M15.5 15.5V17.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AnimatedSendPlaneIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5`}
      aria-hidden="true"
    >
      <path
        d="M21.25 3.25L10.5 14"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21.25 3.25L14.5 21L10.5 14L3.5 10L21.25 3.25Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AnimatedGlobeIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} animate-globe-tilt`}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M3.6 9H20.4M3.6 15H20.4"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <ellipse cx="12" cy="12" rx="4" ry="9" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function AnimatedSlidersIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 7H20M4 17H20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle
        cx="9"
        cy="7"
        r="2.25"
        fill="currentColor"
        className="transition-transform duration-200 group-hover:translate-x-2"
      />
      <circle
        cx="15"
        cy="17"
        r="2.25"
        fill="currentColor"
        className="transition-transform duration-200 group-hover:-translate-x-2"
      />
    </svg>
  );
}

export function AnimatedCopyCheckIcon({ copied, className = 'w-4 h-4' }: { copied: boolean; className?: string }) {
  if (copied) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`${className} animate-check-pop`}
        aria-hidden="true"
      >
        <path
          d="M5 12.5L9.5 17L19 7"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} transition-transform duration-200 group-hover:scale-105`}
      aria-hidden="true"
    >
      <rect
        x="8.5"
        y="8.5"
        width="11"
        height="11"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M5.5 15.5H4.5C3.67 15.5 3 14.83 3 14V5C3 4.17 3.67 3.5 4.5 3.5H13.5C14.33 3.5 15 4.17 15 5V6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AnimatedCrownIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} animate-icon-float`}
      aria-hidden="true"
    >
      <path
        d="M3.5 17.5L5.25 7.5L9.75 11.5L12 5.5L14.25 11.5L18.75 7.5L20.5 17.5H3.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M5 20.5H19" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
