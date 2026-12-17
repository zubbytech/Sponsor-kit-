import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ApplicationStatus,
  CHANNEL_NICHES,
  CampaignApplicationData,
  CampaignStatus,
  ChannelNiche,
  MediaKitData,
  PackageType,
  SHOWCASE_CAMPAIGNS,
  SPONSOR_PLAN_DETAILS,
  SponsorCampaignData,
  SponsorPlanTier,
  formatCompactNumber,
  formatUsd,
  getSafeExternalHttpsUrl,
} from '../types/kit';
import {
  AnimatedBarsIcon,
  AnimatedGlobeIcon,
  AnimatedSendPlaneIcon,
} from './AnimatedIcons';
import {
  Briefcase,
  Check,
  ExternalLink,
  Lock,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';

interface CampaignBoardProps {
  user: User | null;
  authReady: boolean;
  userKits: MediaKitData[];
  sponsorPlan: SponsorPlanTier;
  onSignIn: () => void;
  onOpenStudio: () => void;
  onOpenKitPreview: (kit: MediaKitData) => void;
  onRequestPaidSponsorPlan: (tier: Exclude<SponsorPlanTier, 'sponsor_free'>) => void;
}

const PACKAGE_OPTIONS: PackageType[] = [
  '60s Integration',
  'Dedicated Video',
  'Shorts Bundle',
  'Newsletter + Link',
];

export function CampaignBoard({
  user,
  authReady,
  userKits,
  sponsorPlan,
  onSignIn,
  onOpenStudio,
  onOpenKitPreview,
  onRequestPaidSponsorPlan,
}: CampaignBoardProps) {
  const [campaigns, setCampaigns] = useState<SponsorCampaignData[]>([]);
  const [myCampaigns, setMyCampaigns] = useState<SponsorCampaignData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNiche, setSelectedNiche] = useState<ChannelNiche | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Sponsor post-brief state
  const [showPostForm, setShowPostForm] = useState(false);
  const [brandName, setBrandName] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [niche, setNiche] = useState<ChannelNiche>('Tech & Software');
  const [packageType, setPackageType] = useState<PackageType>('60s Integration');
  const [budgetUsd, setBudgetUsd] = useState(2500);
  const [targetWindow, setTargetWindow] = useState('Next Month');
  const [brief, setBrief] = useState('');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [postSuccess, setPostSuccess] = useState<string | null>(null);

  // Creator pitch modal state
  const [pitchTarget, setPitchTarget] = useState<SponsorCampaignData | null>(null);
  const [pitchKitId, setPitchKitId] = useState<string>('');
  const [proposedRate, setProposedRate] = useState<number>(1500);
  const [pitchNote, setPitchNote] = useState('');
  const [submittingPitch, setSubmittingPitch] = useState(false);
  const [pitchError, setPitchError] = useState<string | null>(null);
  const [pitchSuccess, setPitchSuccess] = useState<string | null>(null);

  // Sponsor applicant review state
  const [reviewCampaign, setReviewCampaign] = useState<SponsorCampaignData | null>(null);
  const [applicants, setApplicants] = useState<CampaignApplicationData[]>([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);

  const canPostCampaigns =
    sponsorPlan === 'sponsor_20' || sponsorPlan === 'sponsor_unlimited';

  // Load open public campaigns
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const q = query(
      collection(db, 'sponsorCampaigns'),
      where('status', '==', 'open'),
      limit(30)
    );
    getDocs(q)
      .then((snap) => {
        if (cancelled) return;
        const list: SponsorCampaignData[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SponsorCampaignData, 'id'>),
        }));
        setCampaigns(list);
      })
      .catch(() => {
        if (!cancelled) setCampaigns([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load current user's own posted campaigns
  useEffect(() => {
    if (!authReady || !user) {
      setMyCampaigns([]);
      return;
    }
    const q = query(
      collection(db, 'sponsorCampaigns'),
      where('sponsorId', '==', user.uid),
      limit(20)
    );
    getDocs(q)
      .then((snap) => {
        const list: SponsorCampaignData[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SponsorCampaignData, 'id'>),
        }));
        setMyCampaigns(list);
      })
      .catch((error) => {
        handleFirestoreError(error, OperationType.LIST, 'sponsorCampaigns');
      });
  }, [authReady, user]);

  // Keep pitchKitId synced with user's kits
  useEffect(() => {
    if (userKits.length > 0 && !userKits.some((k) => k.id === pitchKitId)) {
      setPitchKitId(userKits[0].id);
      setProposedRate(userKits[0].rates.integration60s);
    }
  }, [userKits, pitchKitId]);

  const allOpenCampaigns = useMemo(() => {
    const merged = [
      ...campaigns,
      ...SHOWCASE_CAMPAIGNS.filter((s) => !campaigns.some((c) => c.id === s.id)),
    ];
    const q = searchQuery.trim().toLowerCase();
    return merged.filter((c) => {
      if (selectedNiche !== 'All' && c.niche !== selectedNiche) return false;
      if (q.length > 0) {
        const hay = `${c.brandName} ${c.niche} ${c.packageType} ${c.brief}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [campaigns, selectedNiche, searchQuery]);

  const handlePostCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (!canPostCampaigns) {
      onRequestPaidSponsorPlan('sponsor_20');
      return;
    }

    setPostError(null);
    setPostSuccess(null);

    const cleanBrand = brandName.trim().slice(0, 80);
    const cleanWindow = targetWindow.trim().slice(0, 60);
    const cleanBrief = brief.trim().slice(0, 1000);
    let cleanUrl = productUrl.trim().slice(0, 200);
    if (cleanUrl && !/^https:\/\//i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl.replace(/^http:\/\//i, '')}`;
    }
    if (cleanUrl && !getSafeExternalHttpsUrl(cleanUrl)?.startsWith('https://')) {
      setPostError('Enter a valid https:// website URL or leave it blank.');
      return;
    }
    if (cleanBrand.length < 2) {
      setPostError('Enter your brand name.');
      return;
    }
    if (cleanBrief.length < 15) {
      setPostError('Write at least 15 characters describing your campaign deliverables.');
      return;
    }

    setPosting(true);
    const campaignId = `camp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `sponsorCampaigns/${campaignId}`;

    try {
      const payload = {
        sponsorId: user.uid,
        brandName: cleanBrand,
        productUrl: cleanUrl,
        niche,
        packageType,
        budgetUsd: Math.max(50, Math.min(1_000_000, Number(budgetUsd) || 500)),
        targetWindow: cleanWindow || 'Next Month',
        brief: cleanBrief,
        status: 'open' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'sponsorCampaigns', campaignId), payload);
      const created: SponsorCampaignData = { id: campaignId, ...payload };
      setCampaigns((prev) => [created, ...prev]);
      setMyCampaigns((prev) => [created, ...prev]);
      setBrandName('');
      setProductUrl('');
      setBrief('');
      setShowPostForm(false);
      setPostSuccess('Campaign brief published! Creators can now pitch their channels.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setPosting(false);
    }
  };

  const handleOpenPitchModal = (campaign: SponsorCampaignData) => {
    setPitchError(null);
    setPitchSuccess(null);
    setPitchTarget(campaign);
    setProposedRate(campaign.budgetUsd);
    setPitchNote('');
  };

  const handleSubmitPitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pitchTarget) return;
    if (!user) {
      onSignIn();
      return;
    }

    const chosenKit = userKits.find((k) => k.id === pitchKitId);
    if (!chosenKit) {
      setPitchError('Create and save a Media Kit in Creator Studio before pitching.');
      return;
    }

    const cleanNote = pitchNote.trim().slice(0, 800);
    if (cleanNote.length < 10) {
      setPitchError('Write at least 10 characters explaining why your channel fits this brief.');
      return;
    }

    setSubmittingPitch(true);
    setPitchError(null);

    if (pitchTarget.isShowcaseSample) {
      setTimeout(() => {
        setSubmittingPitch(false);
        setPitchSuccess(
          `Preview pitch ready! Sample briefs demonstrate how creators pitch live sponsor campaigns with ${chosenKit.channelName}.`
        );
      }, 250);
      return;
    }

    const appId = `app_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `sponsorCampaigns/${pitchTarget.id}/applications/${appId}`;
    try {
      await setDoc(doc(db, 'sponsorCampaigns', pitchTarget.id, 'applications', appId), {
        campaignId: pitchTarget.id,
        creatorId: user.uid,
        kitId: chosenKit.id,
        channelName: chosenKit.channelName.slice(0, 80),
        channelHandle: chosenKit.channelHandle.slice(0, 64),
        avgViewsLast10: Math.max(0, chosenKit.avgViewsLast10),
        proposedRateUsd: Math.max(0, Math.min(1_000_000, Number(proposedRate) || 0)),
        pitchNote: cleanNote,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPitchSuccess(`Pitch sent to ${pitchTarget.brandName} with ${chosenKit.channelName}!`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSubmittingPitch(false);
    }
  };

  const handleOpenApplicants = async (campaign: SponsorCampaignData) => {
    setReviewCampaign(campaign);
    setLoadingApplicants(true);
    const path = `sponsorCampaigns/${campaign.id}/applications`;
    try {
      const q = query(
        collection(db, 'sponsorCampaigns', campaign.id, 'applications'),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      const list: CampaignApplicationData[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CampaignApplicationData, 'id'>),
      }));
      setApplicants(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    } finally {
      setLoadingApplicants(false);
    }
  };

  const handleUpdateApplicationStatus = async (
    campaignId: string,
    appId: string,
    nextStatus: ApplicationStatus
  ) => {
    const path = `sponsorCampaigns/${campaignId}/applications/${appId}`;
    try {
      await updateDoc(doc(db, 'sponsorCampaigns', campaignId, 'applications', appId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setApplicants((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: nextStatus } : a))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleInspectApplicantKit = async (kitId: string) => {
    const localMatch = userKits.find((k) => k.id === kitId);
    if (localMatch) {
      onOpenKitPreview(localMatch);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'mediaKits', kitId));
      if (snap.exists()) {
        onOpenKitPreview({ id: snap.id, ...(snap.data() as Omit<MediaKitData, 'id'>) });
      }
    } catch {
      // ignore if unpublished or deleted
    }
  };

  const handleUpdateCampaignStatus = async (
    campaignId: string,
    nextStatus: CampaignStatus
  ) => {
    const path = `sponsorCampaigns/${campaignId}`;
    try {
      await updateDoc(doc(db, 'sponsorCampaigns', campaignId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setMyCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, status: nextStatus } : c))
      );
      if (nextStatus === 'open') {
        const target = myCampaigns.find((c) => c.id === campaignId);
        if (target) {
          setCampaigns((prev) =>
            prev.some((c) => c.id === campaignId)
              ? prev.map((c) => (c.id === campaignId ? { ...c, status: 'open' } : c))
              : [{ ...target, status: 'open' }, ...prev]
          );
        }
      } else {
        setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    const path = `sponsorCampaigns/${campaignId}`;
    try {
      await deleteDoc(doc(db, 'sponsorCampaigns', campaignId));
      setMyCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
      setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
      if (reviewCampaign?.id === campaignId) {
        setReviewCampaign(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  return (
    <section className="py-8 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-2">
              <Briefcase className="w-4 h-4" />
              <span>Reverse Marketplace · Sponsor Campaign Board</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance max-w-2xl">
              Open sponsorship briefs from brands hiring YouTubers
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 mt-2.5 max-w-2xl leading-relaxed">
              Creators pitch active campaigns with one click using their live media kit. Growth 20 ($19/mo) and Brand Unlimited ($29/mo) sponsors can post briefs here.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 shrink-0">
            {canPostCampaigns ? (
              <button
                type="button"
                onClick={() => setShowPostForm((prev) => !prev)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showPostForm ? 'Hide Campaign Form' : 'Post Sponsor Brief'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRequestPaidSponsorPlan('sponsor_20')}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  Post a Brief ({SPONSOR_PLAN_DETAILS.sponsor_20.name} $19+)
                </span>
              </button>
            )}
          </div>
        </div>

        {postSuccess && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{postSuccess}</span>
          </div>
        )}

        {/* Sponsor Post Brief Form */}
        {showPostForm && canPostCampaigns && (
          <form
            onSubmit={handlePostCampaign}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Publish a New Sponsor Campaign Brief
              </h2>
              <button
                type="button"
                onClick={() => setShowPostForm(false)}
                className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Brand Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="Acme Cloud"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Product URL (https://)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="https://acme.dev"
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Target Channel Niche
                </label>
                <select
                  value={niche}
                  onChange={(e) => setNiche(e.target.value as ChannelNiche)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                >
                  {CHANNEL_NICHES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Placement Type
                </label>
                <select
                  value={packageType}
                  onChange={(e) => setPackageType(e.target.value as PackageType)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                >
                  {PACKAGE_OPTIONS.map((pkg) => (
                    <option key={pkg} value={pkg}>
                      {pkg}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Target Budget (USD)
                </label>
                <input
                  type="number"
                  min={50}
                  max={1000000}
                  value={budgetUsd}
                  onChange={(e) => setBudgetUsd(Number(e.target.value) || 50)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Publish Window
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={targetWindow}
                  onChange={(e) => setTargetWindow(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Deliverables &amp; Audience Fit ({brief.length}/1000)
              </label>
              <textarea
                rows={3}
                required
                minLength={15}
                maxLength={1000}
                placeholder="Describe target channel views, geographies, and key product talking points..."
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
              />
            </div>

            {postError && (
              <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                {postError}
              </p>
            )}

            <button
              type="submit"
              disabled={posting}
              className="px-5 py-2.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {posting ? 'Publishing Brief...' : 'Publish Campaign Brief'}
            </button>
          </form>
        )}

        {/* My Posted Campaigns Management (if user posted any) */}
        {myCampaigns.length > 0 && (
          <div className="bg-zinc-900 text-white border border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Users className="w-4 h-4 text-rose-400" />
                <span>Your Posted Campaigns ({myCampaigns.length})</span>
              </div>
            </div>
            <div className="divide-y divide-zinc-800">
              {myCampaigns.map((mc) => (
                <div
                  key={mc.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-white text-sm">
                        {mc.brandName} · {mc.packageType}
                      </p>
                      <span
                        className={`text-[11px] font-medium ${
                          mc.status === 'open'
                            ? 'text-emerald-400'
                            : mc.status === 'paused'
                              ? 'text-amber-400'
                              : 'text-zinc-400'
                        }`}
                      >
                        {mc.status === 'open'
                          ? 'Open'
                          : mc.status === 'paused'
                            ? 'Paused'
                            : 'Closed'}
                      </span>
                    </div>
                    <p className="text-zinc-400 mt-0.5">
                      {mc.niche} · {formatUsd(mc.budgetUsd)} · {mc.targetWindow}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenApplicants(mc)}
                      className="min-h-[38px] px-3.5 py-2 rounded-lg bg-rose-600 text-white hover:bg-rose-500 font-medium cursor-pointer"
                    >
                      Review Creator Pitches
                    </button>
                    {mc.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateCampaignStatus(
                            mc.id,
                            mc.status === 'open' ? 'paused' : 'open'
                          )
                        }
                        className="min-h-[38px] px-3 py-2 rounded-lg border border-zinc-700 text-zinc-200 hover:border-zinc-500 font-medium cursor-pointer"
                      >
                        {mc.status === 'open' ? 'Pause' : 'Reopen'}
                      </button>
                    )}
                    {mc.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateCampaignStatus(mc.id, 'closed')}
                        className="min-h-[38px] px-3 py-2 rounded-lg border border-zinc-700 text-zinc-300 hover:border-zinc-500 font-medium cursor-pointer"
                      >
                        Close
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteCampaign(mc.id)}
                      className="min-h-[38px] px-3 py-2 rounded-lg text-zinc-400 hover:text-rose-400 font-medium cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search & Niche Filter Bar */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search brand campaigns by name, deliverable, or keywords..."
              aria-label="Search open campaigns"
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(['All', ...CHANNEL_NICHES] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setSelectedNiche(item)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedNiche === item
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Campaigns Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 rounded-xl bg-zinc-200 dark:bg-zinc-800 animate-pulse"
              />
            ))}
          </div>
        ) : allOpenCampaigns.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-12 text-center">
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              No open campaigns match those filters
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5">
              Try clearing your search or switching niches.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {allOpenCampaigns.map((camp) => {
              const safeProductUrl = getSafeExternalHttpsUrl(camp.productUrl);
              return (
                <div
                  key={camp.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          {camp.niche}
                        </p>
                        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                          {camp.brandName}
                        </h3>
                      </div>
                      <span className="font-mono-tabular text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        {formatUsd(camp.budgetUsd)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>{camp.packageType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{camp.targetWindow}</span>
                      {camp.isShowcaseSample && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Featured Brief</span>
                        </>
                      )}
                    </div>

                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      {camp.brief}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
                    {safeProductUrl ? (
                      <a
                        href={safeProductUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
                      >
                        <AnimatedGlobeIcon className="w-3.5 h-3.5" />
                        <span>Brand Site</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-zinc-500">Direct Payout</span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenPitchModal(camp)}
                      className="min-h-[42px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <AnimatedSendPlaneIcon className="w-3.5 h-3.5" />
                      <span>Pitch Channel</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Creator Pitch Modal */}
      {pitchTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pitch ${pitchTarget.brandName}`}
          onClick={() => setPitchTarget(null)}
          className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {pitchTarget.packageType} · Budget {formatUsd(pitchTarget.budgetUsd)}
                </p>
                <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                  Pitch {pitchTarget.brandName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPitchTarget(null)}
                aria-label="Close pitch modal"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user ? (
              <div className="space-y-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-300">
                  Sign in with Google and select your saved Media Kit to pitch this campaign.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
                >
                  Sign in with Google
                </button>
              </div>
            ) : userKits.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-300">
                  Save at least one Media Kit in Creator Studio first so the sponsor can inspect your verified stats and rate card.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPitchTarget(null);
                    onOpenStudio();
                  }}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 cursor-pointer"
                >
                  Open Creator Studio
                </button>
              </div>
            ) : pitchSuccess ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                  {pitchSuccess}
                </div>
                <button
                  type="button"
                  onClick={() => setPitchTarget(null)}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitPitch} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Select Media Kit to Attach
                  </label>
                  <select
                    value={pitchKitId}
                    onChange={(e) => setPitchKitId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                  >
                    {userKits.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.channelName} ({formatCompactNumber(k.avgViewsLast10)} avg views)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Your Proposed Rate (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={proposedRate}
                    onChange={(e) => setProposedRate(Number(e.target.value) || 0)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Short Channel Pitch
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    maxLength={800}
                    placeholder="Share an upcoming video angle where this product fits naturally..."
                    value={pitchNote}
                    onChange={(e) => setPitchNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                {pitchError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{pitchError}</p>
                )}

                <button
                  type="submit"
                  disabled={submittingPitch}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submittingPitch ? 'Sending Pitch...' : 'Send Channel Pitch'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Sponsor Applicants Review Modal */}
      {reviewCampaign && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Creator pitches for ${reviewCampaign.brandName}`}
          onClick={() => setReviewCampaign(null)}
          className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <AnimatedBarsIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Creator Pitches · {reviewCampaign.brandName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setReviewCampaign(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {loadingApplicants ? (
                <div className="space-y-3">
                  {[1, 2].map((n) => (
                    <div key={n} className="h-20 rounded-xl bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
                  ))}
                </div>
              ) : applicants.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400 py-8 text-center">
                  No creator pitches received yet for this campaign brief.
                </p>
              ) : (
                applicants.map((app) => (
                  <div
                    key={app.id}
                    className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                          {app.channelName}{' '}
                          <span className="text-xs font-normal text-zinc-500">
                            {app.channelHandle} · {formatCompactNumber(app.avgViewsLast10)} avg views
                          </span>
                        </p>
                      </div>
                      <span className="font-mono-tabular text-sm font-semibold text-rose-600 dark:text-rose-400">
                        {formatUsd(app.proposedRateUsd)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {app.pitchNote}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => handleInspectApplicantKit(app.kitId)}
                        className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Open Creator Media Kit
                      </button>
                      <select
                        value={app.status}
                        disabled={app.status === 'declined'}
                        onChange={(e) =>
                          handleUpdateApplicationStatus(
                            reviewCampaign.id,
                            app.id,
                            e.target.value as ApplicationStatus
                          )
                        }
                        className="px-2.5 py-1 text-xs rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200"
                      >
                        <option value="pending">Pending</option>
                        <option value="shortlisted">Shortlisted</option>
                        <option value="declined">Declined</option>
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
