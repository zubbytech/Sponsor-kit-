import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Handshake, LibraryBig, X, Zap } from 'lucide-react';
import { ANIMATION_SKILLS } from '../data/skills';
import heroStudioImg from '../assets/images/hero_creator_studio_1797420672995.jpg';
import sponsorDeskImg from '../assets/images/sponsor_showcase_desk_1797420673113.jpg';

/**
 * Welcome slideshow — first visit only.
 *
 * A dismissible full-screen carousel introducing SponsorKit. This is NOT a
 * sign-in wall: "Explore first" always skips straight into the site, and
 * dismissal/completion is remembered in localStorage so it shows once.
 * Sign-in reuses the app's existing Google flow via the onSignIn prop.
 */

export const WELCOME_SEEN_KEY = 'sponsorkit.welcomeSeen.v1';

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

interface Slide {
  eyebrow: string;
  title: string;
  body: string;
  icon: React.ReactNode;
  image?: string;
  imageAlt?: string;
  thumbnails?: string[];
}

const SLIDES: Slide[] = [
  {
    eyebrow: 'Welcome to SponsorKit',
    title: 'Publish your live rate card',
    body: 'Stop sending outdated PDF rate cards. SponsorKit calculates fair sponsorship rates from your last 10 uploads and publishes a verified, always-current media kit sponsors can trust.',
    icon: <Zap className="w-5 h-5" />,
    image: heroStudioImg,
    imageAlt: 'YouTube creator filming in a studio',
  },
  {
    eyebrow: 'For creators & sponsors',
    title: 'Get matched with sponsors',
    body: 'Brands browse verified channels and post paid campaign briefs. You pitch directly — no agency middlemen, and creators keep 100% of deal payouts.',
    icon: <Handshake className="w-5 h-5" />,
    image: sponsorDeskImg,
    imageAlt: 'Sponsor reviewing creator channels at a desk',
  },
  {
    eyebrow: 'Animation Library',
    title: `${ANIMATION_SKILLS.length} free animation skills`,
    body: 'A curated directory of free AI animation skills from creators across YouTube — 3D shorts, what-if cartoons, Remotion, Blender and more. Browse free, no account needed.',
    icon: <LibraryBig className="w-5 h-5" />,
    thumbnails: ANIMATION_SKILLS.slice(0, 4).map((s) => s.thumbnail),
  },
  {
    eyebrow: 'Daily Skill Drop',
    title: 'A new skill drop every day',
    body: 'One fresh animation skill featured daily, with a streak to keep alive. Sign in with Google to save your streak and get tomorrow\'s drop in your inbox.',
    icon: <Flame className="w-5 h-5" />,
    thumbnails: ANIMATION_SKILLS.slice(4, 8).map((s) => s.thumbnail),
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

  const goTo = useCallback((next: number) => {
    setDirection(next >= index ? 1 : -1);
    setIndex(Math.max(0, Math.min(SLIDES.length - 1, next)));
  }, [index]);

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
    }, 6000);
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
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [dismiss, next, back]);

  const handleSignIn = async () => {
    markWelcomeSeen();
    onClose();
    await onSignIn();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/70 backdrop-blur-sm p-3 sm:p-6 welcome-overlay"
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
        className="relative w-full max-w-3xl max-h-[92dvh] overflow-y-auto no-scrollbar rounded-3xl bg-[#faf9f7] dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl outline-none"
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
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close welcome slideshow"
          className="absolute top-3 right-3 z-10 inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div
          key={index}
          className={`welcome-slide ${direction === 1 ? 'welcome-slide-next' : 'welcome-slide-prev'}`}
          aria-live="polite"
        >
          {slide.image ? (
            <div className="relative bg-zinc-200 dark:bg-zinc-800">
              <img
                src={slide.image}
                alt={slide.imageAlt || ''}
                className="w-full h-52 sm:h-72 object-cover"
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 p-3 pb-0 sm:p-4 sm:pb-0" aria-hidden="true">
              {slide.thumbnails?.map((src) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  loading="lazy"
                  className="w-full h-24 sm:h-36 object-cover rounded-xl saturate-[0.9] ring-1 ring-black/10"
                />
              ))}
            </div>
          )}

          <div className="px-5 sm:px-10 pt-6 sm:pt-8 pb-2 text-center">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/40">
                {slide.icon}
              </span>
              {slide.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
              {slide.title}
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-zinc-600 dark:text-zinc-300 max-w-xl mx-auto">
              {slide.body}
            </p>
          </div>
        </div>

        <div className="px-5 sm:px-10 pb-6 sm:pb-8 pt-4">
          <div className="flex items-center justify-center gap-2 mb-5" role="tablist" aria-label="Welcome slides">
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
                className={`min-h-[24px] inline-flex items-center cursor-pointer`}
              >
                <span
                  className={`block h-2 rounded-full transition-all duration-300 ${
                    i === index ? 'w-8 bg-rose-600' : 'w-2 bg-zinc-300 dark:bg-zinc-700'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={dismiss}
              className="min-h-[48px] px-5 py-3 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:border-zinc-500 transition-colors cursor-pointer"
            >
              Explore first
            </button>
            <button
              type="button"
              onClick={handleSignIn}
              className="min-h-[48px] px-6 py-3 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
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

          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                back();
              }}
              disabled={index === 0}
              aria-label="Previous slide"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white disabled:opacity-35 disabled:cursor-default transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm font-medium text-rose-600 dark:text-rose-400 hover:underline underline-offset-4 transition-colors cursor-pointer"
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
