import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AnalyticsProofData,
  MediaKitData,
  PackageType,
  formatCompactNumber,
  formatUsd,
  getKitAvatarSrc,
  getSafeExternalHttpsUrl,
} from '../types/kit';
import {
  AnimatedBarsIcon,
  AnimatedCopyCheckIcon,
  AnimatedGlobeIcon,
  AnimatedPlaySignalIcon,
  AnimatedSendPlaneIcon,
  AnimatedShieldVerifyIcon,
} from './AnimatedIcons';
import { SponsorKitBrand } from './SponsorKitLogo';
import { ArrowLeft, CheckCircle2, ExternalLink, Printer, X, ZoomIn } from 'lucide-react';

interface PublicMediaKitViewProps {
  kit: MediaKitData;
  onBack?: () => void;
  onGoHome?: () => void;
  onCloneToStudio?: (kit: MediaKitData) => void;
  isPreviewMode?: boolean;
  previewProofs?: AnalyticsProofData[];
}

const PACKAGE_OPTIONS: PackageType[] = [
  '60s Integration',
  'Dedicated Video',
  'Shorts Bundle',
  'Newsletter + Link',
];

export function PublicMediaKitView({
  kit,
  onBack,
  onGoHome,
  onCloneToStudio,
  isPreviewMode = false,
  previewProofs,
}: PublicMediaKitViewProps) {
  const [copied, setCopied] = useState(false);
  const [brandName, setBrandName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [packageType, setPackageType] = useState<PackageType>('60s Integration');
  const [budgetUsd, setBudgetUsd] = useState<number>(kit.rates.integration60s);
  const [targetWindow, setTargetWindow] = useState('Next Month');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [fetchedProofs, setFetchedProofs] = useState<AnalyticsProofData[]>([]);
  const [loadingProofs, setLoadingProofs] = useState(false);
  const [lightboxProof, setLightboxProof] = useState<AnalyticsProofData | null>(null);

  const proofs = previewProofs ?? fetchedProofs;
  const avatarSrc = getKitAvatarSrc(kit);

  useEffect(() => {
    setImgError(false);
  }, [avatarSrc]);

  useEffect(() => {
    if (previewProofs !== undefined || kit.isShowcaseSample || !kit.isPublished || !kit.id) {
      setFetchedProofs([]);
      return;
    }
    let cancelled = false;
    setLoadingProofs(true);
    const path = `mediaKits/${kit.id}/analyticsProofs`;
    const q = query(
      collection(db, 'mediaKits', kit.id, 'analyticsProofs'),
      orderBy('createdAt', 'desc'),
      limit(3)
    );
    getDocs(q)
      .then((snap) => {
        if (cancelled) return;
        const list: AnalyticsProofData[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AnalyticsProofData, 'id'>),
        }));
        setFetchedProofs(list);
      })
      .catch((error) => {
        if (!cancelled) {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProofs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [previewProofs, kit.id, kit.isShowcaseSample, kit.isPublished]);

  useEffect(() => {
    if (!lightboxProof) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxProof(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxProof]);

  const isOnCustomHost =
    Boolean(kit.customDomain) &&
    window.location.hostname.toLowerCase() === kit.customDomain.toLowerCase();
  const shareUrl = isOnCustomHost
    ? window.location.origin
    : `${window.location.origin}/?kit=${kit.id}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSelectPackage = (pkg: PackageType, price: number) => {
    setPackageType(pkg);
    setBudgetUsd(price);
    const el = document.getElementById('sponsor-inquiry-form');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanBrand = brandName.trim().slice(0, 80);
    const cleanContact = contactName.trim().slice(0, 80);
    const cleanEmail = contactEmail.trim().slice(0, 120);
    const cleanWindow = targetWindow.trim().slice(0, 60) || 'Flexible';
    const cleanMessage = message.trim().slice(0, 1000);

    if (cleanBrand.length < 1 || cleanContact.length < 1) {
      setFormError('Please enter your brand and contact name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid work email address.');
      return;
    }
    if (cleanMessage.length < 10) {
      setFormError('Please share a brief campaign note (at least 10 characters).');
      return;
    }

    if (kit.isShowcaseSample) {
      setSubmitting(true);
      setTimeout(() => {
        setSubmitting(false);
        setSubmitted(true);
      }, 350);
      return;
    }

    if (!kit.isPublished) {
      setFormError('This media kit is currently in draft mode. Publish it first to accept live sponsor inquiries.');
      return;
    }

    setSubmitting(true);
    const inquiryId = `inq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const path = `mediaKits/${kit.id}/inquiries/${inquiryId}`;

    try {
      await setDoc(doc(db, 'mediaKits', kit.id, 'inquiries', inquiryId), {
        kitId: kit.id,
        brandName: cleanBrand,
        contactName: cleanContact,
        contactEmail: cleanEmail,
        packageType,
        budgetUsd: Math.max(0, Math.min(1000000, Number(budgetUsd) || 0)),
        targetWindow: cleanWindow,
        message: cleanMessage,
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubmitted(true);
      setBrandName('');
      setContactName('');
      setContactEmail('');
      setMessage('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSubmitting(false);
    }
  };

  const remainingGeo = Math.max(0, 100 - kit.topGeoShare);
  const recentVideos = kit.recentVideos || [];

  return (
    <div className="bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 min-h-screen">
      {/* Contextual Top Toolbar */}
      {!isPreviewMode && (
        <div className="no-print border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center justify-between sm:justify-start gap-4">
              <div className="flex items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => {
                    if (onGoHome) {
                      onGoHome();
                    } else if (onBack) {
                      onBack();
                    } else {
                      window.location.href = '/';
                    }
                  }}
                  aria-label="Go to SponsorKit main page"
                  className="group inline-flex items-center min-h-[40px] cursor-pointer"
                >
                  <SponsorKitBrand size="sm" />
                </button>
                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 pl-3 sm:pl-4 border-l border-zinc-200 dark:border-zinc-700 min-h-[40px] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                )}
              </div>
              <span className="text-xs text-zinc-400 hidden md:inline">
                {kit.isShowcaseSample ? 'Showcase Media Kit Example' : kit.isPublished ? 'Live Public Media Kit' : 'Unpublished Draft Preview'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {onCloneToStudio && kit.isShowcaseSample && (
                <button
                  type="button"
                  onClick={() => onCloneToStudio(kit)}
                  className="min-h-[40px] px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-zinc-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Use Template
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyLink}
                className="group flex-1 sm:flex-initial min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 hover:border-zinc-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <AnimatedCopyCheckIcon copied={copied} className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 sm:flex-initial min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="sm:hidden">Save PDF</span>
                <span className="hidden sm:inline">Save Rate Card PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Media Kit Sheet */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-8 sm:space-y-12">
        {/* Creator Identity Header */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-5">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shrink-0 flex items-center justify-center">
                {!imgError ? (
                  <img
                    src={avatarSrc}
                    alt={kit.channelName}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <AnimatedPlaySignalIcon className="w-8 h-8 text-rose-600" />
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                  <span>{kit.channelHandle}</span>
                  <span aria-hidden="true">·</span>
                  <span>{kit.niche}</span>
                  {kit.isVerifiedOwner && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Verified Channel Owner
                      </span>
                    </>
                  )}
                  {kit.customDomain && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{kit.customDomain}</span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                    {kit.channelName}
                  </h1>
                  <span
                    className="group inline-flex items-center text-rose-600 dark:text-rose-400"
                    title={kit.isVerifiedOwner ? 'Verified Channel Owner' : 'Last-10 Upload Baseline'}
                  >
                    <AnimatedShieldVerifyIcon className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 mt-2 max-w-2xl leading-relaxed">
                  {kit.bio}
                </p>
              </div>
            </div>

            <div className="no-print shrink-0">
              <a
                href="#sponsor-inquiry-form"
                className="group w-full md:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap"
              >
                <AnimatedSendPlaneIcon className="w-4 h-4" />
                <span>Book Sponsorship</span>
              </a>
            </div>
          </div>

          {/* 4-Column Verified KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 mt-8 border-t border-zinc-200 dark:border-zinc-800">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Subscribers</p>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
                {formatCompactNumber(kit.subscribers)}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Avg Views (Last 10)</p>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
                {formatCompactNumber(kit.avgViewsLast10)}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Engagement Rate</p>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
                {kit.engagementRate.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Tier-1 Audience</p>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
                {kit.topGeoShare}%
              </p>
            </div>
          </div>
        </section>

        {/* Audience Geography & Rate Card Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Audience Profile */}
          <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-6">
                <AnimatedGlobeIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Audience Demographics</span>
              </div>

              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-zinc-700 dark:text-zinc-300 font-medium">{kit.topGeo}</span>
                    <span className="font-mono-tabular text-zinc-900 dark:text-zinc-100 font-semibold">
                      {kit.topGeoShare}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-rose-600 rounded-full transition-all duration-300"
                      style={{ width: `${kit.topGeoShare}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-zinc-500 dark:text-zinc-400">Rest of World</span>
                    <span className="font-mono-tabular text-zinc-600 dark:text-zinc-400">
                      {remainingGeo}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-zinc-400 dark:bg-zinc-600 rounded-full transition-all duration-300"
                      style={{ width: `${remainingGeo}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-8 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500 dark:text-zinc-400">Core Age Bracket</span>
                <span className="font-mono-tabular font-medium text-zinc-900 dark:text-zinc-100">
                  {kit.audienceAge}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500 dark:text-zinc-400">Effective Niche CPM</span>
                <span className="font-mono-tabular font-medium text-zinc-900 dark:text-zinc-100">
                  ${kit.cpmRate} USD
                </span>
              </div>
            </div>
          </div>

          {/* Sponsorship Rate Card */}
          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                <AnimatedBarsIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Standard Sponsorship Rate Card</span>
              </div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">USD · Net 30</span>
            </div>

            <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {[
                {
                  type: '60s Integration' as PackageType,
                  title: '60-Second Mid-Roll Integration',
                  desc: 'Custom host-read segment, top description link & pinned comment UTM',
                  price: kit.rates.integration60s,
                },
                {
                  type: 'Dedicated Video' as PackageType,
                  title: 'Dedicated Deep-Dive Video',
                  desc: 'Full 8–12 minute standalone review or tutorial with 48h sponsor review',
                  price: kit.rates.dedicatedVideo,
                },
                {
                  type: 'Shorts Bundle' as PackageType,
                  title: '3× YouTube Shorts Bundle',
                  desc: 'Three vertical native product hooks published across 14 days',
                  price: kit.rates.shortsPack,
                },
                {
                  type: 'Newsletter + Link' as PackageType,
                  title: 'Pinned Comment + Top Link Add-On',
                  desc: '30-day pinned placement across 4 back-catalog evergreen uploads',
                  price: kit.rates.pinnedLink,
                },
              ].map((item) => (
                <div
                  key={item.type}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <span className="font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                      {formatUsd(item.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectPackage(item.type, item.price)}
                      className="no-print min-h-[40px] sm:min-h-[34px] px-4 py-1.5 text-xs font-medium rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Recent YouTube Uploads (when synced via YouTube Scanner) */}
        {recentVideos.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AnimatedPlaySignalIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                  Recent YouTube Uploads
                </h2>
              </div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Public channel feed verification
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recentVideos.map((vid) => {
                const safeWatchUrl = getSafeExternalHttpsUrl(vid.videoUrl);
                const safeThumbUrl = getSafeExternalHttpsUrl(vid.thumbnailUrl);
                return (
                  <div
                    key={vid.videoId}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-video bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        {safeThumbUrl ? (
                          <img
                            src={safeThumbUrl}
                            alt={vid.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <AnimatedPlaySignalIcon className="w-6 h-6 text-zinc-400" />
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-2 leading-snug">
                          {vid.title}
                        </h3>
                      </div>
                    </div>
                    <div className="px-4 pb-4 flex items-center justify-between text-xs">
                      <span className="font-mono-tabular font-medium text-rose-600 dark:text-rose-400">
                        {formatCompactNumber(vid.views)} views
                      </span>
                      {safeWatchUrl && (
                        <a
                          href={safeWatchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                        >
                          <span>Watch</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Verified YouTube Studio Analytics Screenshots */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AnimatedShieldVerifyIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                Verified YouTube Studio Analytics
              </h2>
            </div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {proofs.length > 0
                ? 'Unedited Studio captures · Click any screenshot to zoom'
                : 'Audience & reach verification'}
            </span>
          </div>

          {loadingProofs ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2].map((item) => (
                <div
                  key={item}
                  className="h-52 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse"
                />
              ))}
            </div>
          ) : proofs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {proofs.map((proof) => (
                <button
                  key={proof.id}
                  type="button"
                  onClick={() => setLightboxProof(proof)}
                  className="group text-left bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-rose-500 rounded-xl overflow-hidden transition-colors cursor-pointer"
                >
                  <div className="relative aspect-[16/10] bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <img
                      src={proof.imageDataUrl}
                      alt={proof.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                    <span className="no-print absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-950/80 text-white text-[11px] font-medium">
                      <ZoomIn className="w-3 h-3" />
                      <span>Inspect</span>
                    </span>
                  </div>
                  <div className="p-4">
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {proof.category} · Studio Proof
                    </p>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mt-1 line-clamp-2">
                      {proof.caption}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 text-sm text-zinc-600 dark:text-zinc-400">
              {kit.isShowcaseSample
                ? 'On live creator kits, sponsors can inspect unedited YouTube Studio screenshots (Audience Geography, Age & Gender, Views & Reach) right here to verify every figure before booking.'
                : 'This creator has not uploaded YouTube Studio analytics screenshots yet.'}
            </div>
          )}
        </section>

        {/* Past Brand Placements (Clean Typographic Proof Cards — No Generic Stock Photos) */}
        {kit.pastSponsors.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                Recent Brand Collaborations
              </h2>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Verified delivery metrics
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {kit.pastSponsors.map((sponsor, idx) => {
                const safeVideoUrl = getSafeExternalHttpsUrl(sponsor.videoUrl);
                return (
                  <div
                    key={`${sponsor.brandName}-${idx}`}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {sponsor.campaignType}
                      </p>
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mt-1">
                        {sponsor.brandName}
                      </h3>
                    </div>

                    <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tabular font-semibold text-rose-600 dark:text-rose-400">
                        {formatCompactNumber(sponsor.viewsDelivered)} views delivered
                      </span>
                      {safeVideoUrl && (
                        <a
                          href={safeVideoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
                        >
                          <span>Watch</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Sponsor Booking & Inquiry Form */}
        <section
          id="sponsor-inquiry-form"
          className="no-print bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                Book a slot with {kit.channelName}
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2 leading-relaxed">
                Send your product brief, preferred package, and launch window directly to the creator’s sponsor inbox. Most inquiries receive a response within 24 hours.
              </p>

              <div className="mt-6 pt-6 border-t border-zinc-200 dark:border-zinc-800 space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                <p>Selected package: <strong className="text-zinc-900 dark:text-zinc-100">{packageType}</strong></p>
                <p>Estimated budget: <strong className="font-mono-tabular text-zinc-900 dark:text-zinc-100">{formatUsd(budgetUsd)}</strong></p>
              </div>
            </div>

            <div className="lg:col-span-7">
              {submitted ? (
                <div className="p-6 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
                  <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-300 mb-2">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <h3 className="text-base font-semibold">
                      {kit.isShowcaseSample ? 'Sample Inquiry Simulated' : 'Sponsorship Inquiry Sent'}
                    </h3>
                  </div>
                  <p className="text-sm text-emerald-800 dark:text-emerald-200/90 leading-relaxed mb-4">
                    {kit.isShowcaseSample
                      ? 'This is a showcase example media kit. Create your own free media kit in Studio to receive real brand inquiries directly in your private inbox.'
                      : `Your sponsorship brief has been delivered to ${kit.channelName}'s private inbox.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="px-4 py-2 text-xs font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-600 transition-colors cursor-pointer"
                  >
                    Send Another Inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitInquiry} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Brand / Company
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder="e.g. Raycast"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Your Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Work Email
                      </label>
                      <input
                        type="email"
                        required
                        maxLength={120}
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="partnerships@company.com"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Target Publish Window
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={targetWindow}
                        onChange={(e) => setTargetWindow(e.target.value)}
                        placeholder="e.g. January 2027"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Placement Package
                      </label>
                      <select
                        value={packageType}
                        onChange={(e) => setPackageType(e.target.value as PackageType)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      >
                        {PACKAGE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Proposed Budget (USD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        value={budgetUsd}
                        onChange={(e) => setBudgetUsd(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Campaign Brief &amp; Talking Points
                    </label>
                    <textarea
                      required
                      rows={3}
                      minLength={10}
                      maxLength={1000}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share your product URL, key callouts, and preferred deliverable format..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  {formError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                      {formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="group inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <AnimatedSendPlaneIcon className="w-4 h-4" />
                    <span>{submitting ? 'Sending Brief...' : 'Send Sponsorship Brief'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Quiet Attribution Footer */}
        {!kit.hideBranding && (
          <footer className="pt-4 pb-8 flex items-center justify-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Live sponsor media kit powered by</span>
            <button
              type="button"
              onClick={() => {
                if (onGoHome) {
                  onGoHome();
                } else if (onBack) {
                  onBack();
                } else {
                  window.location.href = '/';
                }
              }}
              aria-label="Go to SponsorKit main page"
              className="group inline-flex items-center cursor-pointer"
            >
              <SponsorKitBrand size="sm" />
            </button>
          </footer>
        )}
      </main>

      {/* Full-Size Analytics Proof Lightbox */}
      {lightboxProof && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxProof.caption}
          onClick={() => setLightboxProof(null)}
          className="no-print fixed inset-0 z-50 bg-zinc-950/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-5xl w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
              <div className="min-w-0">
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {lightboxProof.category} · Verified Studio Capture
                </p>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 truncate mt-0.5">
                  {lightboxProof.caption}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxProof(null)}
                aria-label="Close analytics preview"
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 sm:p-6 bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center">
              <img
                src={lightboxProof.imageDataUrl}
                alt={lightboxProof.caption}
                referrerPolicy="no-referrer"
                className="max-h-[76vh] w-auto max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
