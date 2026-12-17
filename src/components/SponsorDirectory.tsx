import React, { useMemo, useState } from 'react';
import {
  CHANNEL_NICHES,
  ChannelNiche,
  MediaKitData,
  ORDERED_SPONSOR_PLANS,
  SPONSOR_PLAN_DETAILS,
  SponsorPlanTier,
  formatCompactNumber,
  formatUsd,
  getKitAvatarSrc,
} from '../types/kit';
import {
  AnimatedBarsIcon,
  AnimatedCrownIcon,
  AnimatedGlobeIcon,
  AnimatedShieldVerifyIcon,
  AnimatedSlidersIcon,
} from './AnimatedIcons';
import { Briefcase, Check, ExternalLink, Lock, LockOpen, Search, X } from 'lucide-react';

interface SponsorDirectoryProps {
  channels: MediaKitData[];
  sponsorPlan: SponsorPlanTier;
  unlockedCreatorIds: string[];
  currentUserId?: string;
  savingSponsorPlan: boolean;
  onSelectChannel: (kit: MediaKitData) => void;
  onUnlockChannel: (kit: MediaKitData) => Promise<boolean> | boolean;
  onSelectSponsorPlan: (tier: SponsorPlanTier) => Promise<void> | void;
  onRequestPaidSponsorPlan: (tier: Exclude<SponsorPlanTier, 'sponsor_free'>) => void;
  onRequireSignIn: () => void;
  onSwitchToCreatorPortal: () => void;
  onOpenCampaignBoard?: () => void;
}

type SortOption = 'views_desc' | 'rate_asc' | 'engagement_desc' | 'geo_desc';

export function SponsorDirectory({
  channels,
  sponsorPlan,
  unlockedCreatorIds,
  currentUserId,
  savingSponsorPlan,
  onSelectChannel,
  onUnlockChannel,
  onSelectSponsorPlan,
  onRequestPaidSponsorPlan,
  onRequireSignIn,
  onSwitchToCreatorPortal,
  onOpenCampaignBoard,
}: SponsorDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNiche, setSelectedNiche] = useState<ChannelNiche | 'All'>('All');
  const [maxBudget, setMaxBudget] = useState<number>(0);
  const [minViews, setMinViews] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortOption>('views_desc');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showPlans, setShowPlans] = useState(false);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);

  const planSpec = SPONSOR_PLAN_DETAILS[sponsorPlan];
  const isUnlimited = planSpec.maxUnlocks === null;
  const maxUnlocks = planSpec.maxUnlocks ?? Infinity;
  const usedUnlocks = unlockedCreatorIds.length;
  const remainingUnlocks = isUnlimited ? Infinity : Math.max(0, maxUnlocks - usedUnlocks);

  const isKitUnlocked = (kit: MediaKitData) => {
    if (isUnlimited) return true;
    if (currentUserId && kit.ownerId === currentUserId) return true;
    return unlockedCreatorIds.includes(kit.id);
  };

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return channels
      .filter((ch) => {
        if (selectedNiche !== 'All' && ch.niche !== selectedNiche) return false;
        if (maxBudget > 0 && ch.rates.integration60s > maxBudget) return false;
        if (minViews > 0 && ch.avgViewsLast10 < minViews) return false;
        if (q.length > 0) {
          const hay = `${ch.channelName} ${ch.channelHandle} ${ch.niche} ${ch.bio} ${ch.topGeo}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rate_asc') return a.rates.integration60s - b.rates.integration60s;
        if (sortBy === 'engagement_desc') return b.engagementRate - a.engagementRate;
        if (sortBy === 'geo_desc') return b.topGeoShare - a.topGeoShare;
        return b.avgViewsLast10 - a.avgViewsLast10;
      });
  }, [channels, searchQuery, selectedNiche, maxBudget, minViews, sortBy]);

  const compareChannels = useMemo(
    () => channels.filter((c) => compareIds.includes(c.id)),
    [channels, compareIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedNiche('All');
    setMaxBudget(0);
    setMinViews(0);
    setSortBy('views_desc');
  };

  const handleOpenOrUnlock = async (kit: MediaKitData) => {
    if (isKitUnlocked(kit)) {
      onSelectChannel(kit);
      return;
    }
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (remainingUnlocks <= 0) {
      setShowPlans(true);
      document.getElementById('sponsor-plan-selector')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
      return;
    }
    setUnlockingId(kit.id);
    try {
      const ok = await onUnlockChannel(kit);
      if (ok) {
        onSelectChannel(kit);
      } else {
        setShowPlans(true);
      }
    } finally {
      setUnlockingId(null);
    }
  };

  return (
    <section className="py-8 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">
        {/* Directory Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-2">
              <AnimatedGlobeIcon className="w-4 h-4" />
              <span>For Brands &amp; Sponsors · Channel Discovery</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance max-w-2xl">
              Browse vetted YouTube channels with verified analytics proof
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 mt-2.5 max-w-2xl leading-relaxed">
              Filter creators by niche and audience reach. Sign in to unlock 1 creator free, or choose a Sponsor Plan for 10, 20, or unlimited channels.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
            {onOpenCampaignBoard && (
              <button
                type="button"
                onClick={onOpenCampaignBoard}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Open Campaign Board</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSwitchToCreatorPortal}
              className="min-h-[44px] px-4 py-2.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-zinc-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              Are you a YouTuber? List your channel
            </button>
          </div>
        </div>

        {/* Sponsor Plan & Unlock Allowance Bar */}
        <div
          id="sponsor-plan-selector"
          className="bg-zinc-900 text-white border border-zinc-800 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <AnimatedCrownIcon className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="font-semibold text-white">
                {planSpec.name} (${planSpec.priceMonthly}/mo)
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-zinc-200">
                {!currentUserId
                  ? 'Sign in with Google to claim 1 free creator unlock'
                  : isUnlimited
                    ? 'Unlimited creator unlocks active'
                    : `${usedUnlocks} of ${maxUnlocks} ${maxUnlocks === 1 ? 'creator' : 'creators'} unlocked (${remainingUnlocks} left)`}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              {!currentUserId
                ? 'Account verification prevents duplicate trial abuse and saves your unlocked channels across sessions.'
                : isUnlimited
                  ? 'Every creator rate card, YouTube Studio screenshot gallery, and booking form is unlocked.'
                  : remainingUnlocks > 0
                    ? 'Pick any channel below to reveal full sponsorship rates, Studio analytics screenshots, and booking.'
                    : 'You have used all creator unlocks on your current tier. Upgrade to unlock 10, 20, or unlimited creators.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
            {!currentUserId && (
              <button
                type="button"
                onClick={onRequireSignIn}
                className="min-h-[44px] px-4 py-2.5 text-xs font-medium rounded-lg border border-zinc-700 text-white hover:border-zinc-500 transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPlans((prev) => !prev)}
              className="min-h-[44px] px-4 py-2.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showPlans
                ? 'Hide Sponsor Plans'
                : remainingUnlocks === 0
                  ? 'Upgrade Sponsor Plan'
                  : 'View Sponsor Plans'}
            </button>
          </div>
        </div>

        {/* Expandable 4-Tier Sponsor Plans ($0, $9, $19, $29) */}
        {showPlans && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {ORDERED_SPONSOR_PLANS.map((tier) => {
              const spec = SPONSOR_PLAN_DETAILS[tier];
              const isCurrent = sponsorPlan === tier;
              const isHighlighted = tier === 'sponsor_20' || tier === 'sponsor_unlimited';
              return (
                <div
                  key={tier}
                  className={`rounded-2xl p-6 border flex flex-col justify-between transition-colors ${
                    isCurrent
                      ? 'bg-white dark:bg-zinc-900 border-rose-500 ring-1 ring-rose-500/30'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        {spec.audience}
                      </span>
                      {isCurrent && (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          Active
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mt-1">
                      {spec.name}
                    </h3>

                    <div className="flex items-baseline gap-1.5 mt-2">
                      <span className="font-mono-tabular text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
                        ${spec.priceMonthly}
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">/ month</span>
                    </div>

                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-2.5 leading-relaxed">
                      {spec.summary}
                    </p>

                    <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500 dark:text-zinc-400">Creators</span>
                        <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
                          {spec.unlockLimitLabel}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500 dark:text-zinc-400">Analytics</span>
                        <span className="font-medium">{spec.analyticsLabel}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500 dark:text-zinc-400">Briefs</span>
                        <span className="font-medium">{spec.briefsLabel}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent || savingSponsorPlan}
                    onClick={async () => {
                      if (tier === 'sponsor_free') {
                        await onSelectSponsorPlan('sponsor_free');
                      } else {
                        onRequestPaidSponsorPlan(tier);
                      }
                    }}
                    className={`mt-6 w-full py-2.5 px-4 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      isCurrent
                        ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-default'
                        : isHighlighted
                          ? 'bg-rose-600 text-white hover:bg-rose-500'
                          : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200'
                    }`}
                  >
                    {isCurrent
                      ? `Active ($${spec.priceMonthly}/mo)`
                      : `Choose ${spec.name} ($${spec.priceMonthly}/mo)`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Filter & Search Toolbar */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search channel, @handle, topic, or region..."
                aria-label="Search channels"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={maxBudget}
                onChange={(e) => setMaxBudget(Number(e.target.value))}
                aria-label="Maximum 60s integration budget"
                className="w-full px-3 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-rose-500"
              >
                <option value={0}>Any Budget</option>
                <option value={1500}>Up to $1,500</option>
                <option value={3000}>Up to $3,000</option>
                <option value={5500}>Up to $5,500</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={minViews}
                onChange={(e) => setMinViews(Number(e.target.value))}
                aria-label="Minimum average views"
                className="w-full px-3 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-rose-500"
              >
                <option value={0}>Any Avg Views</option>
                <option value={50000}>50K+ Views</option>
                <option value={90000}>90K+ Views</option>
                <option value={120000}>120K+ Views</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort channels"
                className="w-full px-3 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-rose-500"
              >
                <option value="views_desc">Sort: Highest Avg Views</option>
                <option value="rate_asc">Sort: Lowest 60s Rate</option>
                <option value="engagement_desc">Sort: Highest Engagement</option>
                <option value="geo_desc">Sort: Highest Tier-1 Share</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mr-1.5 shrink-0">
              <AnimatedSlidersIcon className="w-3.5 h-3.5" />
              <span>Niche:</span>
            </span>
            {(['All', ...CHANNEL_NICHES] as const).map((item) => {
              const active = selectedNiche === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSelectedNiche(item)}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* Side-by-Side Comparison Drawer: Stacked Cards on Mobile, Table on Desktop */}
        {compareChannels.length > 0 && (
          <div className="bg-zinc-900 text-white border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <AnimatedBarsIcon className="w-4 h-4 text-rose-400" />
                <span>Side-by-Side Comparison ({compareChannels.length}/3)</span>
              </div>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="min-h-[36px] px-2 text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Clear comparison
              </button>
            </div>

            {/* Mobile Stacked Comparison Cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {compareChannels.map((ch) => {
                const unlocked = isKitUnlocked(ch);
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {ch.channelName}
                        </p>
                        <p className="text-xs text-zinc-400 truncate">{ch.niche}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCompare(ch.id)}
                        aria-label={`Remove ${ch.channelName} from comparison`}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs pt-2 border-t border-zinc-800">
                      <div>
                        <span className="text-zinc-400 block">Avg Views</span>
                        <span className="font-mono-tabular font-semibold text-white">
                          {formatCompactNumber(ch.avgViewsLast10)}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block">60s Integration</span>
                        <span className="font-mono-tabular font-semibold text-rose-400">
                          {unlocked ? formatUsd(ch.rates.integration60s) : 'Locked'}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block">Engagement · Geo</span>
                        <span className="font-mono-tabular font-semibold text-zinc-200">
                          {ch.engagementRate.toFixed(1)}% · {ch.topGeoShare}% Tier-1
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block">Dedicated</span>
                        <span className="font-mono-tabular font-semibold text-zinc-200">
                          {unlocked ? formatUsd(ch.rates.dedicatedVideo) : 'Locked'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenOrUnlock(ch)}
                      className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-rose-600 text-white hover:bg-rose-500 text-xs font-medium cursor-pointer"
                    >
                      {unlocked
                        ? 'Book Sponsorship'
                        : !currentUserId
                          ? 'Sign In to Unlock'
                          : remainingUnlocks > 0
                            ? 'Unlock Channel'
                            : 'Upgrade Plan'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Desktop Side-by-Side Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-400">
                    <th className="py-2.5 pr-4 font-medium">Channel</th>
                    <th className="py-2.5 px-4 font-medium">Niche</th>
                    <th className="py-2.5 px-4 font-medium text-right">Avg Views</th>
                    <th className="py-2.5 px-4 font-medium text-right">Engagement</th>
                    <th className="py-2.5 px-4 font-medium text-right">Tier-1 Geo</th>
                    <th className="py-2.5 px-4 font-medium text-right">60s Rate</th>
                    <th className="py-2.5 px-4 font-medium text-right">Dedicated</th>
                    <th className="py-2.5 pl-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {compareChannels.map((ch) => {
                    const unlocked = isKitUnlocked(ch);
                    return (
                      <tr key={ch.id} className="hover:bg-zinc-800/40">
                        <td className="py-3 pr-4 font-semibold text-white whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span>{ch.channelName}</span>
                            <button
                              type="button"
                              onClick={() => toggleCompare(ch.id)}
                              aria-label={`Remove ${ch.channelName} from comparison`}
                              className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-zinc-300 whitespace-nowrap">{ch.niche}</td>
                        <td className="py-3 px-4 text-right font-mono-tabular">
                          {formatCompactNumber(ch.avgViewsLast10)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular">
                          {ch.engagementRate.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular">
                          {ch.topGeoShare}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-rose-400 font-semibold">
                          {unlocked ? formatUsd(ch.rates.integration60s) : 'Locked'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular">
                          {unlocked ? formatUsd(ch.rates.dedicatedVideo) : 'Locked'}
                        </td>
                        <td className="py-3 pl-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenOrUnlock(ch)}
                            className="px-3 py-1.5 rounded-md bg-rose-600 text-white hover:bg-rose-500 font-medium cursor-pointer"
                          >
                            {unlocked
                              ? 'Book'
                              : !currentUserId
                                ? 'Sign In'
                                : remainingUnlocks > 0
                                  ? 'Unlock'
                                  : 'Upgrade'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Result Count */}
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            Showing{' '}
            <strong className="font-mono-tabular text-zinc-900 dark:text-zinc-100">
              {filteredChannels.length}
            </strong>{' '}
            available creator channels
          </span>
          {(searchQuery || selectedNiche !== 'All' || maxBudget > 0 || minViews > 0) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>

        {/* Channel Cards Grid */}
        {filteredChannels.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-12 text-center max-w-lg mx-auto">
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              No channels match those filters
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 mb-5">
              Try raising your budget ceiling or clearing the niche filter to see more creators.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredChannels.map((kit) => {
              const isCompared = compareIds.includes(kit.id);
              const unlocked = isKitUnlocked(kit);
              const isUnlockingThis = unlockingId === kit.id;
              return (
                <div
                  key={kit.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-start gap-3.5">
                      <img
                        src={getKitAvatarSrc(kit)}
                        alt={kit.channelName}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          <span className="truncate">{kit.channelHandle}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{kit.niche}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 truncate">
                            {kit.channelName}
                          </h3>
                          <AnimatedShieldVerifyIcon className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                          {kit.isVerifiedOwner ? 'Verified Owner · ' : ''}
                          {kit.topGeo} · {unlocked ? 'Unlocked' : 'Locked Rate Card'}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed line-clamp-2">
                      {kit.bio}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 py-3.5 border-y border-zinc-100 dark:border-zinc-800">
                      <div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">Avg Views</p>
                        <p className="font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                          {formatCompactNumber(kit.avgViewsLast10)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">60s Integration</p>
                        <p className="font-mono-tabular text-sm font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                          {unlocked ? formatUsd(kit.rates.integration60s) : 'Unlock to view'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">Engagement</p>
                        <p className="font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                          {kit.engagementRate.toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">Tier-1 Geo</p>
                        <p className="font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                          {kit.topGeoShare}%
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleCompare(kit.id)}
                        className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                          isCompared
                            ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                            : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                        }`}
                      >
                        {isCompared && <Check className="w-3.5 h-3.5" />}
                        <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isUnlockingThis}
                        onClick={() => handleOpenOrUnlock(kit)}
                        className={`flex-1 min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          unlocked
                            ? 'bg-rose-600 text-white hover:bg-rose-500'
                            : remainingUnlocks > 0
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200'
                              : 'border border-rose-500 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                        }`}
                      >
                        {unlocked ? (
                          <>
                            <span>View &amp; Book</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </>
                        ) : !currentUserId ? (
                          <>
                            <LockOpen className="w-3.5 h-3.5" />
                            <span>Sign In to Unlock Free</span>
                          </>
                        ) : remainingUnlocks > 0 ? (
                          <>
                            <LockOpen className="w-3.5 h-3.5" />
                            <span>
                              {isUnlockingThis
                                ? 'Unlocking...'
                                : `Unlock (${remainingUnlocks} left)`}
                            </span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Upgrade to Unlock</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
