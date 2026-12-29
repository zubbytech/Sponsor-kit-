import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import heroStudioImg from '../assets/images/hero_creator_studio_1797420672995.jpg';
import financeCreatorImg from '../assets/images/slide_finance_creator_1797428406324.jpg';
import designCreatorImg from '../assets/images/slide_design_creator_1797428407951.jpg';
import scienceCreatorImg from '../assets/images/slide_science_creator_1797428407431.jpg';

interface CreatorSlide {
  image: string;
  alt: string;
  creatorName: string;
  niche: string;
  featureOffered: string;
  metricsSummary: string;
  quoteLabel: string;
  earningUsd: string;
}

const CREATOR_SLIDES: CreatorSlide[] = [
  {
    image: heroStudioImg,
    alt: 'Tech and software YouTube creator filming inside an acoustic wood studio',
    creatorName: 'Daniel Mercer Lab',
    niche: 'Tech & Software',
    featureOffered: 'Live Rate Card & Verified Studio Proof',
    metricsSummary: '94.5K Avg Views · 74% Tier-1 Audience',
    quoteLabel: '60s Integration',
    earningUsd: '$3,675',
  },
  {
    image: financeCreatorImg,
    alt: 'Personal finance YouTube host recording market analysis with dual studio lights',
    creatorName: 'Ledger & Yield',
    niche: 'Personal Finance',
    featureOffered: 'Direct Brand Briefs & Sponsor Inbox',
    metricsSummary: '112K Avg Views · 86% Tier-1 Audience',
    quoteLabel: '60s Integration',
    earningUsd: '$5,250',
  },
  {
    image: designCreatorImg,
    alt: 'Design and productivity creator filming an overhead desk workflow tutorial',
    creatorName: 'Claire Vance Studio',
    niche: 'Design & Productivity',
    featureOffered: 'Instant YouTube Link Auto-Scanner',
    metricsSummary: '52K Avg Views · 6.2% Engagement',
    quoteLabel: 'Dedicated Video',
    earningUsd: '$3,450',
  },
  {
    image: scienceCreatorImg,
    alt: 'Education and science creator presenting physics experiments in a maker lab',
    creatorName: 'Applied Curiosity',
    niche: 'Education & Science',
    featureOffered: 'Sponsor Directory Listing & PDF Export',
    metricsSummary: '148K Avg Views · 6.8% Engagement',
    quoteLabel: 'Dedicated Sponsor',
    earningUsd: '$10,500',
  },
];

export function CreatorHeroSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % CREATOR_SLIDES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + CREATOR_SLIDES.length) % CREATOR_SLIDES.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % CREATOR_SLIDES.length);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    setPaused(true);
    setTouchStartX(e.touches[0]?.clientX ?? null);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX !== null && e.changedTouches[0]) {
      const deltaX = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(deltaX) > 40) {
        if (deltaX < 0) goNext();
        else goPrev();
      }
    }
    setTouchStartX(null);
    setPaused(false);
  };

  const current = CREATOR_SLIDES[activeIndex];

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative h-full min-h-[260px] sm:min-h-[360px] lg:min-h-[390px] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-200 dark:bg-zinc-800 select-none"
      aria-roledescription="carousel"
      aria-label="Creator earnings and platform features slideshow"
    >
      {/* Cross-fading slide photographs */}
      {CREATOR_SLIDES.map((slide, idx) => (
        <img
          key={slide.image}
          src={slide.image}
          alt={slide.alt}
          referrerPolicy="no-referrer"
          aria-hidden={idx !== activeIndex}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            idx === activeIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      ))}

      {/* Scrim for guaranteed 4.5:1+ white text contrast */}
      <div className="relative z-10 h-full min-h-[260px] sm:min-h-[360px] lg:min-h-[390px] bg-gradient-to-t from-black/95 via-black/55 to-black/30 flex flex-col justify-between p-4 sm:p-7">
        {/* Top Row: Slide progress bars & Prev/Next controls */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-1 max-w-[170px]" role="tablist" aria-label="Choose creator slide">
            {CREATOR_SLIDES.map((slide, idx) => (
              <button
                key={slide.creatorName}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`Slide ${idx + 1}: ${slide.creatorName}`}
                onClick={() => setActiveIndex(idx)}
                className="py-2 flex-1 flex items-center cursor-pointer"
              >
                <span
                  className={`block h-1.5 w-full rounded-sm transition-all ${
                    idx === activeIndex
                      ? 'bg-rose-500'
                      : 'bg-white/35 hover:bg-white/60'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous creator slide"
              className="min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-lg bg-black/50 text-white hover:bg-black/75 border border-white/15 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next creator slide"
              className="min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-lg bg-black/50 text-white hover:bg-black/75 border border-white/15 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Row: Creator Identity, Feature & Earning Quote */}
        <div className="flex items-end justify-between gap-3 sm:gap-4 text-white pt-12 sm:pt-16">
          <div className="min-w-0 flex-1">
            <p className="inline-block max-w-full text-xs text-rose-200 font-medium truncate bg-black/55 rounded-md px-2 py-1">
              {current.featureOffered}
            </p>
            <p className="text-xs text-zinc-300 mt-1 truncate">
              {current.creatorName} · {current.niche}
            </p>
            <p className="text-sm sm:text-lg font-semibold mt-0.5 text-white leading-snug">
              {current.metricsSummary}
            </p>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[11px] sm:text-xs text-zinc-300 whitespace-nowrap">{current.quoteLabel}</p>
            <p className="font-mono-tabular text-xl sm:text-2xl font-semibold text-rose-400">
              {current.earningUsd}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
