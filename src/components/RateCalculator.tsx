import React, { useMemo, useState } from 'react';
import {
  CHANNEL_NICHES,
  ChannelNiche,
  NICHE_BENCHMARKS,
  SponsorRates,
  calculateSponsorRates,
  formatCompactNumber,
  formatUsd,
} from '../types/kit';
import {
  AnimatedBarsIcon,
  AnimatedCalculatorPulseIcon,
  AnimatedGlobeIcon,
  AnimatedSlidersIcon,
} from './AnimatedIcons';
import { YouTubeScannerBar } from './YouTubeScannerBar';
import { ArrowRight, Check } from 'lucide-react';

interface RateCalculatorProps {
  avgViewsLast10: number;
  niche: ChannelNiche;
  engagementRate: number;
  topGeoShare: number;
  onChange: (patch: {
    avgViewsLast10?: number;
    niche?: ChannelNiche;
    engagementRate?: number;
    topGeoShare?: number;
  }) => void;
  onApplyToKit?: (rates: SponsorRates, cpmRate: number) => void;
  appliedRecently?: boolean;
  ctaLabel?: string;
}

export function RateCalculator({
  avgViewsLast10,
  niche,
  engagementRate,
  topGeoShare,
  onChange,
  onApplyToKit,
  appliedRecently = false,
  ctaLabel = 'Apply Rates to Media Kit',
}: RateCalculatorProps) {
  const { effectiveCpm, rates } = useMemo(
    () =>
      calculateSponsorRates({
        avgViewsLast10,
        niche,
        engagementRate,
        topGeoShare,
      }),
    [avgViewsLast10, niche, engagementRate, topGeoShare]
  );

  const benchmark = NICHE_BENCHMARKS[niche];
  const [scanFailed, setScanFailed] = useState(false);
  // Slider range grows with scanned channels so big channels are not
  // flagged invalid or pinned past the end of the slider.
  const sliderMax =
    [500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000].find(
      (tier) => avgViewsLast10 <= tier
    ) ?? 10_000_000;

  return (
    <section
      id="calculator"
      className="py-12 sm:py-16 border-t border-zinc-200 dark:border-zinc-800"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <div className="flex items-center gap-2.5 text-sm font-medium text-rose-600 dark:text-rose-400 mb-2">
              <AnimatedCalculatorPulseIcon className="w-4 h-4" />
              <span>01. Transparent Rate Engine</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 max-w-xl">
              Price every sponsorship from your last 10 uploads
            </h2>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md">
            Stop guessing brand deal quotes. Adjust your real 10-video average, niche CPM, and Tier-1 audience share to compute fair market rates.
          </p>
        </div>

        <div className="mb-8">
          <YouTubeScannerBar
            compact
            onScanError={() => setScanFailed(true)}
            onScanned={(data) => {
              setScanFailed(false);
              onChange({
                avgViewsLast10: data.avgViewsLast10,
                niche: data.suggestedNiche,
                engagementRate: data.engagementRate,
              });
            }}
          />
          {scanFailed && (
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-2.5" role="status">
              That scan failed, so the rates below still show your previous values — they
              have not been updated from the channel you just tried.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Inputs */}
          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-7">
            <div className="space-y-6">
              {/* Niche Selector */}
              <div>
                <label className="flex items-center justify-between text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-3">
                  <span className="inline-flex items-center gap-2">
                    <AnimatedSlidersIcon className="w-4 h-4 text-zinc-500" />
                    Channel Niche
                  </span>
                  <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
                    Baseline {benchmark.rangeLabel}
                  </span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CHANNEL_NICHES.map((item) => {
                    const active = item === niche;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => onChange({ niche: item })}
                        className={`min-h-[44px] px-3 py-2.5 text-xs font-medium rounded-lg border text-left transition-colors whitespace-nowrap truncate cursor-pointer ${
                          active
                            ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-400 dark:bg-zinc-950 dark:text-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-600'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">
                  {benchmark.summary}
                </p>
              </div>

              {/* Average Views Last 10 */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <label
                    htmlFor="calc-views"
                    className="inline-flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    <AnimatedBarsIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    Average Views (Last 10 Videos)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="calc-views"
                      type="number"
                      min={1000}
                      max={10000000}
                      step={1}
                      value={avgViewsLast10}
                      onChange={(e) => {
                        const val = Math.max(1000, Math.min(10000000, Number(e.target.value) || 1000)); setScanFailed(false);
                        onChange({ avgViewsLast10: val });
                      }}
                      className="w-28 min-h-[40px] px-2.5 py-1.5 text-right font-mono-tabular text-sm bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min={5000}
                  max={sliderMax}
                  step={Math.max(2500, Math.round(sliderMax / 200))}
                  value={Math.min(sliderMax, avgViewsLast10)}
                  onChange={(e) => onChange({ avgViewsLast10: Number(e.target.value) })}
                  className="w-full kit-slider bg-zinc-200 dark:bg-zinc-800"
                  aria-label="Average views slider"
                />
                <div className="flex justify-between text-xs font-mono-tabular text-zinc-400 mt-1.5">
                  <span>5K</span>
                  <span>{formatCompactNumber(Math.round(sliderMax / 4))}</span>
                  <span>{formatCompactNumber(Math.round(sliderMax / 2))}</span>
                  <span>{formatCompactNumber(sliderMax)}+</span>
                </div>
              </div>

              {/* Engagement Rate + Tier-1 Geo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="calc-engagement"
                      className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Engagement Rate
                    </label>
                    <span className="font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {engagementRate.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    id="calc-engagement"
                    type="range"
                    min={1.0}
                    max={12.0}
                    step={0.2}
                    value={engagementRate}
                    onChange={(e) => onChange({ engagementRate: Number(e.target.value) })}
                    className="w-full kit-slider bg-zinc-200 dark:bg-zinc-800"
                  />
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                    Likes + comments / views ({engagementRate >= 4 ? '+8–20% retention lift' : 'standard baseline'})
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="calc-geo"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      <AnimatedGlobeIcon className="w-4 h-4 text-zinc-500" />
                      Tier-1 Audience
                    </label>
                    <span className="font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {topGeoShare}%
                    </span>
                  </div>
                  <input
                    id="calc-geo"
                    type="range"
                    min={15}
                    max={95}
                    step={1}
                    value={topGeoShare}
                    onChange={(e) => onChange({ topGeoShare: Number(e.target.value) })}
                    className="w-full kit-slider bg-zinc-200 dark:bg-zinc-800"
                  />
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                    US, UK, Canada, Australia &amp; DACH share
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
              <span>
                Formula: ({formatCompactNumber(avgViewsLast10)} views / 1,000) × ${effectiveCpm} adjusted CPM
              </span>
              <span className="font-mono-tabular font-medium text-zinc-800 dark:text-zinc-200">
                Effective CPM: ${effectiveCpm}
              </span>
            </div>
          </div>

          {/* Right: Live Quote Output */}
          <div className="lg:col-span-5 bg-zinc-900 dark:bg-zinc-900 text-zinc-50 border border-zinc-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-zinc-800">
                <div>
                  <p className="text-xs text-zinc-400">Recommended Rate Card</p>
                  <h3 className="text-lg font-semibold text-white mt-0.5">
                    {niche} Benchmarks
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-400">Effective CPM</p>
                  <p className="font-mono-tabular text-lg font-semibold text-rose-400">
                    ${effectiveCpm}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-zinc-800/80 my-2">
                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-white">60s Mid-Roll Integration</p>
                    <p className="text-xs text-zinc-400 mt-0.5">Custom script + pinned link + UTM</p>
                  </div>
                  <p className="font-mono-tabular text-2xl font-semibold text-white">
                    {formatUsd(rates.integration60s)}
                  </p>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-white">Dedicated Deep-Dive Video</p>
                    <p className="text-xs text-zinc-400 mt-0.5">Full 8–12 min product showcase</p>
                  </div>
                  <p className="font-mono-tabular text-2xl font-semibold text-white">
                    {formatUsd(rates.dedicatedVideo)}
                  </p>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-white">3× YouTube Shorts Bundle</p>
                    <p className="text-xs text-zinc-400 mt-0.5">Vertical cuts with product hook</p>
                  </div>
                  <p className="font-mono-tabular text-xl font-semibold text-zinc-200">
                    {formatUsd(rates.shortsPack)}
                  </p>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-white">Pinned Comment + Top Link</p>
                    <p className="text-xs text-zinc-400 mt-0.5">30-day catalog placement add-on</p>
                  </div>
                  <p className="font-mono-tabular text-xl font-semibold text-zinc-200">
                    {formatUsd(rates.pinnedLink)}
                  </p>
                </div>
              </div>
            </div>

            {onApplyToKit && (
              <button
                type="button"
                onClick={() => onApplyToKit(rates, effectiveCpm)}
                className="group w-full min-h-[48px] mt-4 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap cursor-pointer"
              >
                {appliedRecently ? (
                  <>
                    <Check className="w-4 h-4 animate-check-pop" />
                    <span>Applied to Your Media Kit</span>
                  </>
                ) : (
                  <>
                    <span>{ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
