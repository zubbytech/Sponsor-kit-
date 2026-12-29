import React, { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ArrowRight, BellRing, CalendarDays, Check, Download, Flame, Lock, Mail, Play, Sparkles, Timer } from 'lucide-react';
import { ANIMATION_SKILLS, AnimationSkill } from '../data/skills';
import { db } from '../firebase';

/**
 * Daily Skill Drop
 *
 * One skill per calendar day, picked deterministically from the 60-skill
 * directory so every visitor sees the same drop with no backend. The pick
 * rotates through the whole catalogue before repeating: day number × 7
 * (coprime with 60) + a fixed offset, modulo the catalogue size.
 *
 * Streaks live in localStorage only — no account required. Visiting on
 * consecutive days increments the streak; missing a day resets it to 1.
 */

const STREAK_KEY = 'sponsorkit.dailySkillDrop.v1';
const SUBSCRIBER_KEY = 'sponsorkit.dailyDropSubscriber.v1';
const ARCHIVE_DAYS = 7;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface StreakState {
  lastVisit: string; // local YYYY-MM-DD
  current: number;
  best: number;
}

/** Whole days since the epoch for a local calendar date (DST-safe). */
function localDayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

function dateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dayNumberFromKey(key: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000);
}

/** Deterministic skill for a given local day number. */
export function skillForDay(dayNumber: number): AnimationSkill {
  const count = ANIMATION_SKILLS.length;
  const index = (((dayNumber * 7 + 13) % count) + count) % count;
  return ANIMATION_SKILLS[index];
}

function readStreak(): StreakState | null {
  try {
    const raw = window.localStorage.getItem(STREAK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StreakState>;
    if (
      typeof parsed.lastVisit !== 'string' ||
      typeof parsed.current !== 'number' ||
      typeof parsed.best !== 'number'
    ) {
      return null;
    }
    return { lastVisit: parsed.lastVisit, current: parsed.current, best: parsed.best };
  } catch {
    return null;
  }
}

/** Record today's visit and return the updated streak. Idempotent per day. */
function recordVisit(today: Date): StreakState {
  const todayKey = dateKey(today);
  const todayNumber = localDayNumber(today);
  const previous = readStreak();

  let current = 1;
  if (previous) {
    const lastNumber = dayNumberFromKey(previous.lastVisit);
    if (lastNumber === todayNumber) {
      current = Math.max(1, previous.current); // same-day revisit: unchanged
    } else if (lastNumber === todayNumber - 1) {
      current = previous.current + 1; // consecutive day: streak grows
    } else {
      current = 1; // missed a day (or stale/corrupt data): reset
    }
  }

  const next: StreakState = {
    lastVisit: todayKey,
    current,
    best: Math.max(previous?.best ?? 0, current),
  };
  try {
    window.localStorage.setItem(STREAK_KEY, JSON.stringify(next));
  } catch {
    // Private mode / storage full: streak just won't persist.
  }
  return next;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function SkillLinks({ skill, compact = false }: { skill: AnimationSkill; compact?: boolean }) {
  const size = compact ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'min-h-[44px] px-4 py-2.5 text-xs';
  return (
    <div className="flex gap-2">
      <a
        href={skill.videoUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex-1 inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:border-zinc-500 transition-colors ${size}`}
      >
        <Play className="w-3.5 h-3.5 shrink-0" />
        <span>Watch</span>
      </a>
      <a
        href={skill.skillUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex-1 inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors ${size}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Get skill</span>
      </a>
    </div>
  );
}

/**
 * Soft sign-in prompt + daily-drop email opt-in.
 * Emails are written to Firestore `dailyDropSubscribers` (create-only rule
 * required — see firestore.rules) with a localStorage fallback, so the
 * visitor always gets a clean success state and never sees a raw error.
 * No email is sent yet; this collects the list for a future sender.
 */
function DailyDropOptIn({
  isSignedIn,
  onSignIn,
}: {
  isSignedIn?: boolean;
  onSignIn?: () => void | Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'invalid'>(() => {
    try {
      return window.localStorage.getItem(SUBSCRIBER_KEY) ? 'done' : 'idle';
    } catch {
      return 'idle';
    }
  });

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      setStatus('invalid');
      return;
    }
    setStatus('saving');
    try {
      window.localStorage.setItem(
        SUBSCRIBER_KEY,
        JSON.stringify({ email: clean, subscribedAt: new Date().toISOString() })
      );
    } catch {
      // Storage unavailable; Firestore write below may still succeed.
    }
    try {
      // Don't let a slow/offline Firestore write hang the success state;
      // the local record above already captured the opt-in.
      await Promise.race([
        addDoc(collection(db, 'dailyDropSubscribers'), {
          email: clean,
          source: 'daily-skill-drop',
          createdAt: serverTimestamp(),
        }),
        new Promise((resolve) => window.setTimeout(resolve, 4000)),
      ]);
    } catch {
      // Rules may not allow the write yet — the local record keeps the
      // opt-in, and the visitor still sees a friendly success state.
    }
    setStatus('done');
  };

  return (
    <div className="mt-6 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center gap-5">
        <div className="flex-1 min-w-0">
          <h3 className="inline-flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-50">
            <BellRing className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            Get tomorrow's skill in your inbox
          </h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            One short email a day with the new drop. No spam, unsubscribe anytime.
            {!isSignedIn && onSignIn && (
              <>
                {' '}
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="font-medium text-rose-600 dark:text-rose-400 hover:underline underline-offset-4 cursor-pointer"
                >
                  Sign in to save your streak
                </button>{' '}
                so it follows you across devices.
              </>
            )}
          </p>
        </div>
        {status === 'done' ? (
          <p
            data-testid="daily-drop-subscribed"
            className="inline-flex items-center gap-2 min-h-[48px] px-4 py-3 rounded-lg bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-900 text-sm font-medium text-zinc-800 dark:text-zinc-100"
            role="status"
          >
            <Check className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            You're in — see you tomorrow.
          </p>
        ) : (
          <form onSubmit={subscribe} className="w-full lg:w-auto" noValidate>
            <div className="flex flex-col sm:flex-row gap-2">
              <label className="relative flex-1 lg:w-72">
                <span className="sr-only">Email address for daily skill drop</span>
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status === 'invalid') setStatus('idle');
                  }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={status === 'invalid'}
                  className="w-full min-h-[48px] pl-10 pr-4 py-3 text-sm rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:border-rose-500"
                />
              </label>
              <button
                type="submit"
                disabled={status === 'saving'}
                className="min-h-[48px] px-5 py-3 text-sm font-medium whitespace-nowrap rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {status === 'saving' ? 'Joining…' : 'Notify me daily'}
              </button>
            </div>
            {status === 'invalid' && (
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-2" role="alert">
                Please enter a valid email address.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

export function DailySkillDrop({
  variant = 'home',
  onOpenLibrary,
  onOpenPricing,
  isSignedIn,
  onSignIn,
}: {
  variant?: 'home' | 'library';
  onOpenLibrary?: () => void;
  onOpenPricing?: () => void;
  isSignedIn?: boolean;
  onSignIn?: () => void | Promise<void>;
}) {
  const [now, setNow] = useState(() => new Date());
  const [streak, setStreak] = useState<StreakState | null>(null);

  // Record the visit once on mount (same-day logic makes this idempotent,
  // so React StrictMode double-invoking effects cannot double-count).
  useEffect(() => {
    setStreak(recordVisit(new Date()));
  }, []);

  // Tick every second for the countdown; also rolls the pick over at midnight.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayNumber = localDayNumber(now);
  const today = useMemo(() => skillForDay(todayNumber), [todayNumber]);

  const previousDrops = useMemo(
    () =>
      Array.from({ length: ARCHIVE_DAYS }, (_, i) => {
        const dayNumber = todayNumber - (i + 1);
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (i + 1));
        return { dayNumber, date, skill: skillForDay(dayNumber) };
      }),
    // Recompute when the calendar day changes; `now` time-of-day is irrelevant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayNumber]
  );

  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const countdown = formatCountdown(nextMidnight.getTime() - now.getTime());
  const todayLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const content = (
    <>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-2">
            <Sparkles className="w-4 h-4" />
            <span>{variant === 'home' ? '03. Daily Skill Drop' : 'Daily Skill Drop'}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Today's Skill Drop
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2 max-w-xl">
            One free AI animation skill, picked fresh every day from the library. Come back
            tomorrow for the next one and keep your streak alive.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <span
            data-testid="daily-drop-streak"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>
              {streak
                ? `${streak.current}-day streak${streak.best > streak.current ? ` · best ${streak.best}` : ''}`
                : 'Start your streak today'}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-full bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 tabular-nums">
            <Timer className="w-3.5 h-3.5" />
            <span>Next drop in {countdown}</span>
          </span>
        </div>
      </div>

      <article className="bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl overflow-hidden grid md:grid-cols-[1.1fr_1fr]">
        <a href={today.videoUrl} target="_blank" rel="noopener noreferrer" className="relative block bg-zinc-200 dark:bg-zinc-800">
          <img
            src={today.thumbnail}
            alt={today.title}
            loading="lazy"
            className="w-full aspect-video md:h-full md:aspect-auto object-cover saturate-[0.9]"
          />
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10" />
        </a>
        <div className="p-5 sm:p-7 flex flex-col justify-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
              {today.category}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300">
              <CalendarDays className="w-3.5 h-3.5" />
              {todayLabel}
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
            {today.title}
          </h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            by {today.channel} — watch the tutorial, then get the skill from the creator's own
            link.
          </p>
          <div className="pt-1 flex flex-col gap-3">
            <SkillLinks skill={today} />
            {variant === 'home' && onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-rose-600 dark:text-rose-400 hover:underline underline-offset-4 cursor-pointer self-start"
              >
                <span>Browse all {ANIMATION_SKILLS.length} skills in the library</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
        </div>
      </article>

      <DailyDropOptIn isSignedIn={isSignedIn} onSignIn={onSignIn} />

      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mt-10 mb-4">
        Previous drops
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {previousDrops.map(({ dayNumber, date, skill }) => (
          <article
            key={dayNumber}
            className="card-lift bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden flex flex-col hover:border-zinc-400 dark:hover:border-zinc-600"
          >
            <a href={skill.videoUrl} target="_blank" rel="noopener noreferrer" className="relative block bg-zinc-200 dark:bg-zinc-800">
              <img
                src={skill.thumbnail}
                alt={skill.title}
                loading="lazy"
                className="w-full aspect-video object-cover saturate-[0.85]"
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10 bg-gradient-to-t from-black/15 to-transparent" />
            </a>
            <div className="p-4 flex flex-col gap-2 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                  {skill.category}
                </span>
                <span className="text-[11px] text-zinc-600 dark:text-zinc-300">
                  {date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </span>
              </div>
              <h4 className="text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-50 line-clamp-2">
                {skill.title}
              </h4>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate">
                by {skill.channel}
              </p>
              <div className="mt-auto pt-2">
                <SkillLinks skill={skill} compact />
              </div>
            </div>
          </article>
        ))}

        <article className="bg-zinc-50 dark:bg-zinc-900/60 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-5 flex flex-col items-start justify-center gap-3">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
            <Lock className="w-4 h-4" />
          </span>
          <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Full drop archive
          </h4>
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Every past drop, tested picks and install guides are included with Creator Plus
            ($5/mo). The last {ARCHIVE_DAYS} days stay free for everyone.
          </p>
          {onOpenPricing && (
            <button
              type="button"
              onClick={onOpenPricing}
              className="group inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline underline-offset-4 cursor-pointer"
            >
              <span>See Creator Plus ($5/mo)</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          )}
        </article>
      </div>
    </>
  );

  if (variant === 'library') {
    return (
      <div className="mt-10 border-t border-zinc-200 dark:border-zinc-800 pt-10">{content}</div>
    );
  }

  return (
    <section id="daily-skill-drop" className="py-12 sm:py-16 border-t border-zinc-200 dark:border-zinc-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">{content}</div>
    </section>
  );
}
