import React, { useMemo, useState } from 'react';
import { ArrowRight, Download, Play, Search, Sparkles } from 'lucide-react';
import { ANIMATION_SKILLS, AnimationSkill } from '../data/skills';

// Categories with fewer than 3 skills are grouped under "Other" so the
// filter row stays tidy; counts below are derived from the data.
const MIN_CATEGORY_SIZE = 3;
const CATEGORY_COUNTS = ANIMATION_SKILLS.reduce<Record<string, number>>((acc, s) => {
  acc[s.category] = (acc[s.category] ?? 0) + 1;
  return acc;
}, {});
const TINY_CATEGORIES = Object.keys(CATEGORY_COUNTS).filter(
  (c) => CATEGORY_COUNTS[c] < MIN_CATEGORY_SIZE
);
const FILTER_CATEGORIES = [
  'All',
  ...Object.keys(CATEGORY_COUNTS)
    .filter((c) => !TINY_CATEGORIES.includes(c))
    .sort((a, b) => CATEGORY_COUNTS[b] - CATEGORY_COUNTS[a]),
  ...(TINY_CATEGORIES.length ? ['Other'] : []),
];
const matchesCategory = (skill: AnimationSkill, category: string) =>
  category === 'All' ||
  skill.category === category ||
  (category === 'Other' && TINY_CATEGORIES.includes(skill.category));
import { DailySkillDrop } from './DailySkillDrop';

const PAGE_SIZE = 24;

function SkillCard({ skill }: { skill: AnimationSkill }) {
  return (
    <article className="card-lift bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden flex flex-col hover:border-zinc-400 dark:hover:border-zinc-600">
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
          <span className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate">
            by {skill.channel}
          </span>
        </div>
        <h3 className="text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-50 line-clamp-2">
          {skill.title}
        </h3>
        <div className="mt-auto pt-2 flex gap-2">
          <a
            href={skill.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium whitespace-nowrap rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:border-zinc-500 transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Watch</span>
          </a>
          <a
            href={skill.skillUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium whitespace-nowrap rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Get skill</span>
          </a>
        </div>
      </div>
    </article>
  );
}

export function AnimationLibraryTeaser({ onOpenLibrary }: { onOpenLibrary: () => void }) {
  const featured = ANIMATION_SKILLS.slice(0, 8);
  return (
    <section id="animation-library" className="py-12 sm:py-16 border-t border-zinc-200 dark:border-zinc-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-2">
              <Sparkles className="w-4 h-4" />
              <span>04. Animation Skill Library</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {ANIMATION_SKILLS.length} free AI animation skills, in one place
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2 max-w-xl">
              A curated directory of free Claude animation skills from creators across YouTube —
              3D shorts, what-if cartoons, Remotion, Blender and more. Watch the tutorial, then
              get the skill from the creator's own link.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="group inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap w-full sm:w-auto self-start md:self-auto cursor-pointer"
          >
            <span>View all {ANIMATION_SKILLS.length} skills</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featured.map((skill) => (
            <SkillCard key={skill.id} skill={skill} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function AnimationLibrary({
  onOpenPricing,
  isSignedIn,
  onSignIn,
}: {
  onOpenPricing: () => void;
  isSignedIn?: boolean;
  onSignIn?: () => void | Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ANIMATION_SKILLS.filter((s) => {
      if (!matchesCategory(s, category)) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.channel.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const shown = filtered.slice(0, visible);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-2">
        <Sparkles className="w-4 h-4" />
        <span>Animation Skill Library</span>
      </div>
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        {ANIMATION_SKILLS.length} free AI animation skills
      </h1>
      <p className="text-base text-zinc-600 dark:text-zinc-300 mt-3 max-w-2xl leading-relaxed">
        Browse free. Every skill here was made and shared by its own creator — SponsorKit simply
        curates the directory. "Watch" opens the creator's YouTube video and "Get skill"
        goes to the creator's own download link; we don't host or own these files. Tested
        picks and install guides are included with Creator Plus ($5/mo).
      </p>
      <button
        type="button"
        onClick={onOpenPricing}
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-rose-600 dark:text-rose-400 hover:underline underline-offset-4 cursor-pointer"
      >
        <span>See Creator Plus ($5/mo)</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>

      <DailySkillDrop variant="library" onOpenPricing={onOpenPricing} isSignedIn={isSignedIn} onSignIn={onSignIn} />

      <div className="mt-8 flex flex-col gap-4">
        <label className="relative block max-w-xl">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder="Search skills or creators…"
            aria-label="Search animation skills"
            className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:border-rose-500"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {FILTER_CATEGORIES.map((cat) => {
            const count = ANIMATION_SKILLS.filter((s) => matchesCategory(s, cat)).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setVisible(PAGE_SIZE);
                }}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium whitespace-nowrap rounded-full border transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600'
                }`}
              >
                {cat} <span className="opacity-70">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-6">
        Showing {shown.length} of {filtered.length} skills
        {category !== 'All' ? ` in ${category}` : ''}
        {query.trim() ? ` matching "${query.trim()}"` : ''}
      </p>

      {shown.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-8">
          No skills match that search. Try a different keyword or category.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mt-4">
          {shown.map((skill) => (
            <SkillCard key={skill.id} skill={skill} />
          ))}
        </div>
      )}

      {visible < filtered.length && (
        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE_SIZE)}
            className="min-h-[44px] px-6 py-2.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            Load more ({filtered.length - visible} remaining)
          </button>
        </div>
      )}

      <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed mt-12 border-t border-zinc-200 dark:border-zinc-800 pt-6">
        Credit &amp; disclaimer: all thumbnails, tutorials and skill files belong to their
        respective creators, who shared them for free. SponsorKit is a curated directory that
        links out to each creator's own video and download — please support the creators, check
        each skill's licence before commercial use, and scan downloaded code before running it.
        If you're a creator and want your listing updated or removed, contact
        support@sponsorkit.app.
      </p>
    </section>
  );
}
