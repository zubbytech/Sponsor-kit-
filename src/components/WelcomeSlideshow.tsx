import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Handshake, LibraryBig, X, Zap } from 'lucide-react';
import { ANIMATION_SKILLS } from '../data/skills';
import { SponsorKitLogo } from './SponsorKitLogo';
import heroStudioImg from '../assets/images/hero_creator_studio_1797420672995.jpg';
import sponsorDeskImg from '../assets/images/sponsor_showcase_desk_1797420673113.jpg';

/**
 * Welcome slideshow — first visit only, fully animated.
 *
 * A dismissible full-screen carousel introducing SponsorKit: animated logo
 * intro, then one animated slide per thing the site does (live rate card,
 * sponsor matching, free animation skills, daily skill drop). This is NOT a
 * sign-in wall: "Explore first" always skips straight into the site, and
 * dismissal/completion is remembered in localStorage so it shows once.
 * It can be replayed anytime from the footer's "See how it works" link.
 * Sign-in reuses the app's existing Google flow via the onSignIn prop.
 * All motion is CSS keyframes (see index.css "Welcome slideshow") and is
 * disabled under prefers-reduced-motion.
 */

export const WELCOME_SEEN_KEY = 'sponsorkit.welcomeSeen.v1';
const SLIDE_MS = 6000;

export function hasSeenWelcome(): boolean {
  try {
    return window.localStorage.getItem(WELCOME_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markWelcomeSeen() {
  try {
    window.localStorage.setItem(WELCOME_SEEN_KEY, '1');
  } catch {
    // Private mode: slideshow may reappear next visit; harmless.
  }
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Stagger helper: animation-delay for the i-th element in a sequence. */
const delay = (ms: number): React.CSSProperties => ({ animationDelay: `${ms}ms` });

/** Headline words stagger in one by one. */
function StaggerWords({ text, base = 250, step = 90 }: { text: string; base?: number; step?: number }) {
  return (
    <>
      {text.split(' ').map((word, i) => (
        <span key={`${word}-${i}`} className="welcome-word" style={delay(base + i * step)}>
          {word}
          {i < text.split(' ').length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </>
  );
}

/** Animated number that counts up when its slide appears. */
function CountUp({
  to,
  prefix = '',
  suffix = '',
  duration = 1400,
  startDelay = 500,
}: {
  to: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  startDelay?: number;
}) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? to : 0));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(to);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const timer = window.setTimeout(() => {
      const tick = (now: number) => {
        if (start === null) start = now;
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setValue(Math.round(to * eased));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, startDelay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [to, duration, startDelay]);

  return (
    <span className="tabular-nums">
      {prefix}
      {value.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

/** Bolt-"K" from the wordmark, for the animated logo intro. */
function BoltK({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 22" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="welcome-k-grad" x1="6" y1="3" x2="16" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="55%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
      </defs>
      <rect x="1.6" y="3" width="3.2" height="16" rx="0.6" fill="currentColor" />
      <path d="M12.1 3H15.6L8.6 10.4H11.6L16.0 19H12.4L8.6 11.7H6.0L12.1 3Z" fill="url(#welcome-k-grad)" />
    </svg>
  );
}

/** Slide 1 visual: the logo builds itself — tile pops, letters stagger in. */
function LogoIntroVisual() {
  const letters = 'Sponsor'.split('');
  return (
    <div className="relative flex h-full min-h-0 flex-col items-center justify-center px-5 pt-8 pb-1 sm:pt-14 sm:pb-2 overflow-hidden" aria-hidden="true">
      <span className="welcome-blob welcome-blob-a" />
      <span className="welcome-blob welcome-blob-b" />
      <span className="welcome-ring" style={delay(150)} />
      <span className="welcome-ring welcome-ring-late" style={delay(900)} />
      <span className="welcome-spark welcome-spark-1" style={delay(650)}>✦</span>
      <span className="welcome-spark welcome-spark-2" style={delay(850)}>✦</span>
      <span className="welcome-spark welcome-spark-3" style={delay(1050)}>✦</span>

      <div className="welcome-logo-tile relative">
        <SponsorKitLogo className="w-[min(12dvh,7rem)] h-[min(12dvh,7rem)] sm:w-28 sm:h-28 drop-shadow-[0_18px_35px_rgba(225,29,72,0.35)]" />
        <span className="welcome-logo-shine" />
      </div>

      <p className="mt-3 sm:mt-5 font-display font-bold tracking-tight whitespace-nowrap text-[clamp(2.25rem,7dvh,3.75rem)] sm:text-6xl leading-none text-zinc-900 dark:text-white">
        {letters.map((letter, i) => (
          <span key={i} className="welcome-letter" style={delay(450 + i * 70)}>
            {letter}
          </span>
        ))}
        <span className="welcome-letter" style={delay(450 + letters.length * 70)}>
          <BoltK className="inline-block w-[0.8em] h-[0.98em] ml-[0.04em] mr-[0.01em] translate-y-[0.11em]" />
        </span>
        <span className="welcome-letter text-rose-600 dark:text-rose-400" style={delay(450 + (letters.length + 1) * 70)}>
          i
        </span>
        <span className="welcome-letter text-rose-600 dark:text-rose-400" style={delay(450 + (letters.length + 2) * 70)}>
          t
        </span>
      </p>
    </div>
  );
}

/** Slide 2 visual: a live rate card building itself, prices counting up. */
function RateCardVisual() {
  const rows = [
    { label: '60s integration', value: 2600, bar: '82%' },
    { label: 'Dedicated video', value: 5600, bar: '100%' },
    { label: 'Shorts mention', value: 650, bar: '34%' },
  ];
  return (
    <div className="relative flex h-full min-h-0 flex-col justify-center px-5 sm:px-10 pt-10 sm:pt-16" aria-hidden="true">
      <img
        src={heroStudioImg}
        alt=""
        className="welcome-kenburns absolute inset-x-5 sm:inset-x-10 top-10 sm:top-16 h-[32dvh] max-h-52 sm:h-64 sm:max-h-none w-[calc(100%-2.5rem)] sm:w-[calc(100%-5rem)] object-cover rounded-2xl opacity-25 dark:opacity-20"
      />
      <div className="welcome-card-in relative mx-auto w-full max-w-sm rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 shadow-xl p-3.5 sm:p-5" style={delay(150)}>
        <div className="flex items-center justify-between pr-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Your live rate card
          </p>
          <span className="welcome-rise inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400" style={delay(500)}>
            <span className="welcome-live-dot" />
            LIVE
          </span>
        </div>
        <p className="welcome-rise mt-1 text-sm text-zinc-600 dark:text-zinc-300" style={delay(350)}>
          From your last 10 uploads
        </p>
        <div className="mt-3 sm:mt-4 space-y-2.5 sm:space-y-3.5">
          {rows.map((row, i) => (
            <div key={row.label} className="welcome-rise" style={delay(600 + i * 280)}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">{row.label}</span>
                <span className="text-lg font-bold text-zinc-900 dark:text-white">
                  <CountUp to={row.value} prefix="$" startDelay={700 + i * 280} />
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="welcome-bar h-full rounded-full bg-gradient-to-r from-rose-600 to-amber-500"
                  style={{ width: row.bar, animationDelay: `${750 + i * 280}ms` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Slide 3 visual: sponsor matching — photo zoom + match cards popping in. */
function MatchingVisual() {
  const matches = [
    { brand: 'Tech brand', detail: 'Paid brief posted', amount: '$3,200' },
    { brand: 'Finance app', detail: 'Wants your niche', amount: '$1,850' },
  ];
  return (
    <div className="relative flex h-full min-h-0 flex-col justify-center px-5 sm:px-10 pt-10 sm:pt-16" aria-hidden="true">
      <div className="relative overflow-hidden rounded-2xl bg-zinc-200 dark:bg-zinc-800">
        <img src={sponsorDeskImg} alt="" className="welcome-kenburns w-full h-[27dvh] min-h-[120px] max-h-64 sm:h-64 sm:max-h-none object-cover" />
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
        <span className="welcome-pop absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold px-3 py-1.5 shadow-lg" style={delay(450)}>
          <Handshake className="w-3.5 h-3.5" />
          New match
        </span>
      </div>
      <div className="relative -mt-6 sm:-mt-8 mx-auto w-full max-w-sm space-y-2 sm:space-y-2.5 px-1">
        {matches.map((match, i) => (
          <div
            key={match.brand}
            className="welcome-card-in flex items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg px-4 py-2.5 sm:py-3"
            style={delay(700 + i * 350)}
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">{match.brand}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{match.detail}</p>
            </div>
            <span className="text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">{match.amount}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Slide 4 visual: skill thumbnails cascading in. */
function SkillsVisual() {
  const thumbs = ANIMATION_SKILLS.slice(0, 8);
  return (
    <div className="flex h-full min-h-0 flex-col justify-center px-5 sm:px-10 pt-10 sm:pt-16" aria-hidden="true">
      <div className="grid w-full grid-cols-4 gap-2 sm:gap-2.5">
        {thumbs.map((skill, i) => (
          <img
            key={skill.thumbnail}
            src={skill.thumbnail}
            alt=""
            loading="lazy"
            className="welcome-thumb w-full h-[12.5dvh] min-h-[52px] max-h-24 sm:h-24 sm:max-h-none object-cover rounded-xl saturate-[0.9] ring-1 ring-black/10 bg-zinc-200 dark:bg-zinc-800"
            style={delay(200 + i * 110)}
          />
        ))}
      </div>
      <p className="welcome-pop mt-3 sm:mt-4 text-center text-[13px] sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200" style={delay(1150)}>
        <span className="text-rose-600 dark:text-rose-400 text-xl font-bold">
          <CountUp to={ANIMATION_SKILLS.length} startDelay={1200} duration={900} />
        </span>{' '}
        free skills · 3D shorts · what-if · Blender · Remotion
      </p>
    </div>
  );
}

/** Slide 5 visual: today's drop flipping in, streak flame pulsing. */
function DailyDropVisual() {
  const drop = ANIMATION_SKILLS[8] || ANIMATION_SKILLS[0];
  return (
    <div className="flex h-full min-h-0 flex-col justify-center px-5 sm:px-10 pt-10 sm:pt-16" aria-hidden="true">
      <div className="welcome-flip-in relative mx-auto w-full max-w-md overflow-hidden rounded-2xl ring-1 ring-black/10 bg-zinc-200 dark:bg-zinc-800 shadow-xl" style={delay(150)}>
        <img src={drop.thumbnail} alt="" loading="lazy" className="welcome-kenburns w-full h-[27dvh] min-h-[120px] max-h-56 sm:h-56 sm:max-h-none object-cover saturate-[0.9]" />
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        <span className="welcome-pop absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-zinc-950/80 text-white text-xs font-semibold px-3 py-1.5" style={delay(600)}>
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          Today&apos;s drop
        </span>
        <p className="welcome-rise absolute bottom-3 inset-x-4 text-white text-sm sm:text-base font-semibold leading-snug line-clamp-2" style={delay(750)}>
          {drop.title}
        </p>
      </div>
      <div className="mt-3 sm:mt-5 flex items-center justify-center gap-3">
        <span className="welcome-flame inline-flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
          <Flame className="w-6 h-6" />
        </span>
        <div className="flex items-center gap-1.5">
          {Array.from({ length: 7 }).map((_, i) => (
            <span
              key={i}
              className={`welcome-streak-dot block w-3 h-3 rounded-full ${i < 5 ? 'bg-rose-600' : 'bg-zinc-300 dark:bg-zinc-700'}`}
              style={delay(900 + i * 160)}
            />
          ))}
        </div>
        <span className="welcome-rise text-sm font-semibold text-zinc-700 dark:text-zinc-200" style={delay(1900)}>
          5-day streak
        </span>
      </div>
    </div>
  );
}

interface Slide {
  eyebrow: string;
  title: string;
  body: string;
  icon: React.ReactNode;
  visual: React.ReactNode;
}

const SLIDES: Slide[] = [
  {
    eyebrow: 'Welcome to SponsorKit',
    title: 'Know your worth. Get sponsored.',
    body: 'SponsorKit is the home for YouTube creators and the brands who sponsor them — live rate cards, sponsor matching, and free animation skills, all in one place.',
    icon: <Zap className="w-5 h-5" />,
    visual: <LogoIntroVisual />,
  },
  {
    eyebrow: 'Live rate card',
    title: 'Publish your live rate card',
    body: 'Stop sending outdated PDF rate cards. SponsorKit calculates fair sponsorship rates from your last 10 uploads and publishes a verified, always-current media kit sponsors can trust.',
    icon: <Zap className="w-5 h-5" />,
    visual: <RateCardVisual />,
  },
  {
    eyebrow: 'For creators & sponsors',
    title: 'Get matched with sponsors',
    body: 'Brands browse verified channels and post paid campaign briefs. You pitch directly — no agency middlemen, and creators keep 100% of deal payouts.',
    icon: <Handshake className="w-5 h-5" />,
    visual: <MatchingVisual />,
  },
  {
    eyebrow: 'Animation Library',
    title: `${ANIMATION_SKILLS.length} free animation skills`,
    body: 'A curated directory of free AI animation skills from creators across YouTube — 3D shorts, what-if cartoons, Remotion, Blender and more. Browse free, no account needed.',
    icon: <LibraryBig className="w-5 h-5" />,
    visual: <SkillsVisual />,
  },
  {
    eyebrow: 'Daily Skill Drop',
    title: 'A new skill drop every day',
    body: 'One fresh animation skill featured daily, with a streak to keep alive. Sign in with Google to save your streak and get tomorrow\'s drop in your inbox.',
    icon: <Flame className="w-5 h-5" />,
    visual: <DailyDropVisual />,
  },
];

export function WelcomeSlideshow({
  onSignIn,
  onClose,
}: {
  onSignIn: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const isLast = index === SLIDES.length - 1;
  const slide = SLIDES[index];

  const dismiss = useCallback(() => {
    markWelcomeSeen();
    onClose();
  }, [onClose]);

  const goTo = useCallback(
    (nextIndex: number) => {
      setDirection(nextIndex >= index ? 1 : -1);
      setIndex(Math.max(0, Math.min(SLIDES.length - 1, nextIndex)));
    },
    [index],
  );

  const next = useCallback(() => {
    if (isLast) {
      dismiss();
    } else {
      setDirection(1);
      setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
    }
  }, [isLast, dismiss]);

  const back = useCallback(() => {
    setDirection(-1);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  // Auto-advance until the visitor interacts.
  useEffect(() => {
    if (paused || isLast) return;
    const id = window.setTimeout(() => {
      setDirection(1);
      setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
    }, SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [index, paused, isLast]);

  // Esc closes; arrow keys navigate. Lock body scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
      else if (e.key === 'ArrowRight') { setPaused(true); next(); }
      else if (e.key === 'ArrowLeft') { setPaused(true); back(); }
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [dismiss, next, back]);

  const handleSignIn = async () => {
    markWelcomeSeen();
    onClose();
    await onSignIn();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex h-[100dvh] items-center justify-center overflow-hidden bg-zinc-950/70 backdrop-blur-sm p-2 sm:p-6 welcome-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to SponsorKit"
        data-testid="welcome-slideshow"
        className="welcome-dialog relative flex h-full max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#faf9f7] dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl outline-none sm:h-auto sm:max-h-[92dvh]"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
          setPaused(true);
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;
          if (dx <= -48) next();
          else if (dx >= 48) back();
        }}
      >
        {/* Story-style progress segments */}
        <div className="absolute top-3 inset-x-4 sm:inset-x-6 z-10 flex gap-1.5" role="tablist" aria-label="Welcome slides">
          {SLIDES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Go to slide ${i + 1}: ${s.title}`}
              onClick={() => {
                setPaused(true);
                goTo(i);
              }}
              className="flex-1 min-h-[24px] inline-flex items-center cursor-pointer"
            >
              <span className="relative block w-full h-1.5 rounded-full bg-zinc-900/15 dark:bg-white/20 overflow-hidden">
                {i < index && <span className="absolute inset-0 bg-rose-600" />}
                {i === index &&
                  (paused || isLast ? (
                    <span className="absolute inset-0 bg-rose-600" />
                  ) : (
                    <span
                      key={index}
                      className="welcome-progress absolute inset-y-0 left-0 bg-rose-600"
                      style={{ animationDuration: `${SLIDE_MS}ms` }}
                    />
                  ))}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label="Close welcome slideshow"
          className="absolute top-8 right-2 sm:top-9 sm:right-3 z-10 inline-flex items-center justify-center min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] rounded-full bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div
          key={index}
          className={`welcome-slide flex min-h-0 flex-1 flex-col overflow-hidden ${direction === 1 ? 'welcome-slide-next' : 'welcome-slide-prev'}`}
          aria-live="polite"
        >
          <div className="min-h-0 flex-1 overflow-hidden">{slide.visual}</div>

          <div className="shrink-0 px-5 sm:px-10 pt-3 sm:pt-7 pb-1 sm:pb-2 text-center">
            <p className="welcome-rise inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400" style={delay(150)}>
              <span className="inline-flex items-center justify-center w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-rose-50 dark:bg-rose-950/40">
                {slide.icon}
              </span>
              {slide.eyebrow}
            </p>
            <h2 className="mt-1.5 sm:mt-3 text-2xl min-[390px]:text-[28px] sm:text-4xl leading-tight font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
              <StaggerWords text={slide.title} />
            </h2>
            <p className="welcome-rise mt-1.5 sm:mt-3 text-[13px] sm:text-base leading-snug sm:leading-relaxed text-zinc-600 dark:text-zinc-300 max-w-xl mx-auto" style={delay(700)}>
              {slide.body}
            </p>
          </div>
        </div>

        <div className="shrink-0 px-4 sm:px-10 pb-3 sm:pb-8 pt-2.5 sm:pt-5">
          <div className="flex flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={dismiss}
              className="min-h-[44px] flex-1 px-3 sm:flex-none sm:px-5 py-2.5 sm:py-3 text-[13px] sm:text-sm whitespace-nowrap font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:border-zinc-500 transition-colors cursor-pointer"
            >
              Explore first
            </button>
            <button
              type="button"
              onClick={handleSignIn}
              className="min-h-[44px] flex-1 px-3 sm:flex-none sm:px-6 py-2.5 sm:py-3 text-[13px] sm:text-sm whitespace-nowrap font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                <path fill="#fff" d="M12 5.04c1.62 0 3.06.56 4.2 1.64l3.12-3.12C17.46 1.8 14.96.75 12 .75 7.62.75 3.84 3.27 1.94 6.96l3.66 2.84C6.48 7.02 9.05 5.04 12 5.04z" opacity=".95"/>
                <path fill="#fff" d="M23.25 12.27c0-.92-.08-1.6-.26-2.31H12v4.19h6.44c-.13 1.08-.83 2.7-2.39 3.79l3.57 2.77c2.14-1.97 3.63-4.87 3.63-8.44z" opacity=".8"/>
                <path fill="#fff" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4L1.94 6.96a11.24 11.24 0 0 0 0 10.08L5.6 14.2z" opacity=".65"/>
                <path fill="#fff" d="M12 23.25c3.04 0 5.6-1.01 7.46-2.74l-3.57-2.77c-.95.66-2.23 1.13-3.89 1.13-2.95 0-5.52-1.98-6.4-4.67l-3.66 2.84c1.9 3.69 5.68 6.21 10.06 6.21z" opacity=".9"/>
              </svg>
              Sign in with Google
            </button>
          </div>

          <div className="mt-1.5 sm:mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                back();
              }}
              disabled={index === 0}
              aria-label="Previous slide"
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[44px] px-3 text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white disabled:opacity-35 disabled:cursor-default transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums" aria-hidden="true">
              {index + 1} / {SLIDES.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                next();
              }}
              aria-label={isLast ? 'Finish welcome slideshow' : 'Next slide'}
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[44px] px-3 text-sm font-medium text-rose-600 dark:text-rose-400 hover:underline underline-offset-4 transition-colors cursor-pointer"
            >
              {isLast ? 'Start exploring' : 'Next'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
