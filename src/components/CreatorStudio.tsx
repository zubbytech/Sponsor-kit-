import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ANALYTICS_CATEGORIES,
  AVATAR_IMAGES,
  AnalyticsCategory,
  AnalyticsProofData,
  AvatarPreset,
  CHANNEL_NICHES,
  ChannelNiche,
  InquiryStatus,
  MediaKitData,
  PLAN_DETAILS,
  PastSponsor,
  PlanTier,
  SponsorInquiryData,
  calculateSponsorRates,
  compressAnalyticsImage,
  compressAvatarImage,
  formatCompactNumber,
  formatUsd,
  getKitAvatarSrc,
  getSafeExternalHttpsUrl,
  getVerificationCodeForKit,
  isValidCustomDomain,
  normalizeCustomDomain,
  sanitizeSlug,
} from '../types/kit';
import {
  AnimatedCopyCheckIcon,
  AnimatedCrownIcon,
  AnimatedShieldVerifyIcon,
} from './AnimatedIcons';
import { DealInvoiceModal } from './DealInvoiceModal';
import { PublicMediaKitView } from './PublicMediaKitView';
import { YouTubeScannerBar } from './YouTubeScannerBar';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  ImagePlus,
  Inbox,
  Loader2,
  Lock,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';

interface CreatorStudioProps {
  user: User | null;
  authReady: boolean;
  userKits: MediaKitData[];
  selectedKitId: string | null;
  onSelectKitId: (id: string | null) => void;
  onSignIn: () => void;
  onOpenPublicView: (kit: MediaKitData) => void;
  initialTemplate?: MediaKitData | null;
  onConsumeTemplate?: () => void;
  onKitSaved?: (savedKit: MediaKitData) => void;
  onKitDeleted?: (deletedKitId: string) => void;
  onRefreshUnreadCount?: () => void;
  initialTab?: StudioTab;
  activePlan: PlanTier;
  unreadInquiriesCount?: number;
  onOpenProfile?: () => void;
  onRequestUpgradePlan?: (tier: 'plus' | 'pro') => void;
  onTestCustomDomain?: (domain: string) => void;
}

interface DomainVerifyResult {
  domain: string;
  expectedCnameTarget: string;
  txtRecordName: string;
  expectedTxtValue: string;
  dnsResolved: boolean;
  cnameRecords: string[];
  aRecords: string[];
  aaaaRecords: string[];
  pointsToPlatform: boolean;
  txtVerified: boolean;
  sslReachable: boolean;
  httpStatus: number | null;
  sslError: string | null;
  ready: boolean;
  statusMessage: string;
}

export type StudioTab = 'editor' | 'preview' | 'inquiries';

function buildDefaultDraft(ownerId: string, template?: MediaKitData | null): MediaKitData {
  const freshId = `kit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const verificationCode = getVerificationCodeForKit(freshId);

  if (template) {
    return {
      ...template,
      id: freshId,
      ownerId,
      slug: sanitizeSlug(`${template.channelName}-kit`),
      isVerifiedOwner: false,
      verificationCode,
      isPublished: true,
      isShowcaseSample: false,
      hideBranding: false,
      customDomain: '',
    };
  }
  const calc = calculateSponsorRates({
    avgViewsLast10: 45000,
    niche: 'Tech & Software',
    engagementRate: 4.8,
    topGeoShare: 68,
  });
  return {
    id: freshId,
    ownerId,
    slug: '',
    channelName: '',
    channelHandle: '',
    niche: 'Tech & Software',
    bio: '',
    avatarPreset: 'tech',
    avatarUrl: '',
    subscribers: 85000,
    avgViewsLast10: 45000,
    engagementRate: 4.8,
    topGeo: 'United States · UK · Canada',
    topGeoShare: 68,
    audienceAge: '25 – 34 (62%)',
    cpmRate: calc.effectiveCpm,
    rates: calc.rates,
    pastSponsors: [],
    recentVideos: [],
    isVerifiedOwner: false,
    verificationCode,
    isPublished: true,
    listedInDirectory: true,
    hideBranding: false,
    customDomain: '',
  };
}

export function CreatorStudio({
  user,
  authReady,
  userKits,
  selectedKitId,
  onSelectKitId,
  onSignIn,
  onOpenPublicView,
  initialTemplate,
  onConsumeTemplate,
  onKitSaved,
  onKitDeleted,
  onRefreshUnreadCount,
  initialTab = 'editor',
  activePlan,
  unreadInquiriesCount = 0,
  onOpenProfile,
  onRequestUpgradePlan,
  onTestCustomDomain,
}: CreatorStudioProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const [draft, setDraft] = useState<MediaKitData>(() =>
    buildDefaultDraft(user?.uid || 'guest', initialTemplate)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [inquiries, setInquiries] = useState<SponsorInquiryData[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [invoiceInquiry, setInvoiceInquiry] = useState<SponsorInquiryData | null>(null);

  const [analyticsProofs, setAnalyticsProofs] = useState<AnalyticsProofData[]>([]);
  const [pendingProofs, setPendingProofs] = useState<AnalyticsProofData[]>([]);
  const [loadingProofs, setLoadingProofs] = useState(false);
  const [proofCategory, setProofCategory] = useState<AnalyticsCategory>('Audience Geography');
  const [proofCaption, setProofCaption] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [verifyingOwner, setVerifyingOwner] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [copiedVerifyCode, setCopiedVerifyCode] = useState(false);

  const [checkingDomain, setCheckingDomain] = useState(false);
  const [domainResult, setDomainResult] = useState<DomainVerifyResult | null>(null);
  const [domainCheckError, setDomainCheckError] = useState<string | null>(null);

  const isExistingSavedKit = userKits.some((k) => k.id === draft.id);
  const currentPlanSpec = PLAN_DETAILS[activePlan];
  const maxKits = currentPlanSpec.maxKits;
  const atKitLimit = maxKits !== null && !isExistingSavedKit && userKits.length >= maxKits;
  const canHideBranding = activePlan !== 'free';
  const canUseCustomDomain = true;
  const activeProofs = isExistingSavedKit ? analyticsProofs : pendingProofs;
  const verificationCode = draft.verificationCode || getVerificationCodeForKit(draft.id);

  const newInquiryCount =
    inquiries.length > 0
      ? inquiries.filter((i) => i.status === 'new').length
      : unreadInquiriesCount;

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Consume incoming calculator/sample template once so edits aren't overwritten
  useEffect(() => {
    if (!initialTemplate) return;
    setDraft(buildDefaultDraft(user?.uid || 'guest', initialTemplate));
    setPendingProofs([]);
    setVerifyMessage(null);
    setDomainResult(null);
    setDomainCheckError(null);
    onConsumeTemplate?.();
  }, [initialTemplate, user?.uid, onConsumeTemplate]);

  // Sync draft when user picks an existing saved kit
  useEffect(() => {
    if (!selectedKitId) return;
    const found = userKits.find((k) => k.id === selectedKitId);
    if (found) {
      setDraft(found);
      setVerifyMessage(null);
      setDomainResult(null);
      setDomainCheckError(null);
    }
  }, [selectedKitId, userKits]);

  // Load saved analytics screenshots when viewing an existing saved kit
  useEffect(() => {
    if (!authReady || !user || !isExistingSavedKit) {
      setAnalyticsProofs([]);
      return;
    }
    let cancelled = false;
    setLoadingProofs(true);
    const path = `mediaKits/${draft.id}/analyticsProofs`;
    const q = query(
      collection(db, 'mediaKits', draft.id, 'analyticsProofs'),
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
        setAnalyticsProofs(list);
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
  }, [authReady, user, isExistingSavedKit, draft.id]);

  // Listen to private Sponsor Inquiries when viewing Inquiries tab on a saved kit
  useEffect(() => {
    if (!authReady || !user || !isExistingSavedKit || activeTab !== 'inquiries') {
      return;
    }
    setLoadingInquiries(true);
    const path = `mediaKits/${draft.id}/inquiries`;
    const q = query(
      collection(db, 'mediaKits', draft.id, 'inquiries'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: SponsorInquiryData[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SponsorInquiryData, 'id'>),
        }));
        setInquiries(list);
        setLoadingInquiries(false);
      },
      (error) => {
        setLoadingInquiries(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, user, isExistingSavedKit, draft.id, activeTab]);

  const handleRecalculateFromMetrics = (patch: Partial<MediaKitData>) => {
    const next = { ...draft, ...patch };
    const { effectiveCpm, rates } = calculateSponsorRates({
      avgViewsLast10: next.avgViewsLast10,
      niche: next.niche,
      engagementRate: next.engagementRate,
      topGeoShare: next.topGeoShare,
    });
    setDraft({
      ...next,
      cpmRate: effectiveCpm,
      rates,
    });
  };

  const handleSaveKit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    setStatusError(null);

    if (maxKits !== null && !isExistingSavedKit && userKits.length >= maxKits) {
      setStatusError(
        `Your ${currentPlanSpec.name} plan allows up to ${maxKits} live media ${
          maxKits === 1 ? 'kit' : 'kits'
        }. Upgrade to Creator Plus ($5/mo) for up to 5 kits, or edit your existing kit.`
      );
      return;
    }

    const rawDomainInput = draft.customDomain.trim();
    const cleanDomain = rawDomainInput ? normalizeCustomDomain(rawDomainInput) : '';
    if (rawDomainInput && !isValidCustomDomain(rawDomainInput)) {
      setStatusError(
        'Enter a valid custom domain or subdomain (for example, sponsors.yourchannel.com), without localhost or .run.app.'
      );
      return;
    }

    if (
      draft.isPublished &&
      (!draft.channelName.trim() ||
        draft.channelName.trim() === 'Your Channel Name' ||
        !draft.channelHandle.trim() ||
        draft.channelHandle.trim() === '@yourchannel')
    ) {
      setStatusError(
        'Add your real channel name and YouTube handle before publishing — placeholder text cannot go live.'
      );
      return;
    }

    setSaving(true);

    const cleanSlug = sanitizeSlug(draft.slug || draft.channelName);
    const cleanName = draft.channelName.trim().slice(0, 80) || 'Untitled Channel';
    const cleanHandle = draft.channelHandle.trim().slice(0, 64) || '@channel';
    const cleanBio =
      draft.bio.trim().slice(0, 500).length >= 10
        ? draft.bio.trim().slice(0, 500)
        : 'YouTube creator sharing weekly deep-dives and brand collaborations.';
    const cleanTopGeo = draft.topGeo.trim().slice(0, 80) || 'United States';
    const cleanAge = draft.audienceAge.trim().slice(0, 40) || '25 – 34';
    const enforcedHideBranding = canHideBranding ? Boolean(draft.hideBranding) : false;

    const sanitizedPastSponsors: PastSponsor[] = draft.pastSponsors
      .slice(0, 6)
      .filter((s) => s.brandName.trim().length > 0)
      .map((s) => {
        const safeVideo = getSafeExternalHttpsUrl(s.videoUrl);
        return {
          brandName: s.brandName.trim().slice(0, 60),
          campaignType: s.campaignType.trim().slice(0, 60) || '60s Integration',
          viewsDelivered: Math.max(0, Math.min(100000000, Number(s.viewsDelivered) || 0)),
          ...(safeVideo ? { videoUrl: safeVideo.slice(0, 240) } : {}),
        };
      });

    const sanitizedRecentVideos = (draft.recentVideos || [])
      .slice(0, 4)
      .filter((v) => v.videoId && v.title)
      .map((v) => ({
        videoId: String(v.videoId).slice(0, 32),
        title: String(v.title).trim().slice(0, 140),
        thumbnailUrl: String(v.thumbnailUrl || '').slice(0, 300),
        videoUrl: String(v.videoUrl || '').slice(0, 300),
        views: Math.max(0, Math.min(500000000, Number(v.views) || 0)),
      }));

    const kitPath = `mediaKits/${draft.id}`;
    const payload = {
      ownerId: user.uid,
      slug: cleanSlug,
      channelName: cleanName,
      channelHandle: cleanHandle,
      niche: draft.niche,
      bio: cleanBio,
      avatarPreset: draft.avatarPreset,
      avatarUrl: (draft.avatarUrl || '').slice(0, 160000),
      subscribers: Math.max(0, Math.min(500000000, Number(draft.subscribers) || 0)),
      avgViewsLast10: Math.max(0, Math.min(100000000, Number(draft.avgViewsLast10) || 0)),
      engagementRate: Math.max(0, Math.min(100, Number(draft.engagementRate) || 0)),
      topGeo: cleanTopGeo,
      topGeoShare: Math.max(0, Math.min(100, Number(draft.topGeoShare) || 0)),
      audienceAge: cleanAge,
      cpmRate: Math.max(1, Math.min(500, Number(draft.cpmRate) || 20)),
      rates: {
        integration60s: Math.max(0, Math.min(1000000, Number(draft.rates.integration60s) || 0)),
        dedicatedVideo: Math.max(0, Math.min(1000000, Number(draft.rates.dedicatedVideo) || 0)),
        shortsPack: Math.max(0, Math.min(1000000, Number(draft.rates.shortsPack) || 0)),
        pinnedLink: Math.max(0, Math.min(1000000, Number(draft.rates.pinnedLink) || 0)),
      },
      pastSponsors: sanitizedPastSponsors,
      recentVideos: sanitizedRecentVideos,
      isVerifiedOwner: Boolean(draft.isVerifiedOwner),
      verificationCode: verificationCode.slice(0, 24),
      isPublished: Boolean(draft.isPublished),
      listedInDirectory: Boolean(draft.listedInDirectory ?? true),
      hideBranding: enforcedHideBranding,
      customDomain: cleanDomain,
      updatedAt: serverTimestamp(),
    };

    try {
      if (isExistingSavedKit) {
        await updateDoc(doc(db, 'mediaKits', draft.id), payload);
      } else {
        await setDoc(doc(db, 'mediaKits', draft.id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        if (pendingProofs.length > 0) {
          const savedList: AnalyticsProofData[] = [];
          for (const proof of pendingProofs.slice(0, 3)) {
            const proofPath = `mediaKits/${draft.id}/analyticsProofs/${proof.id}`;
            try {
              await setDoc(doc(db, 'mediaKits', draft.id, 'analyticsProofs', proof.id), {
                kitId: draft.id,
                ownerId: user.uid,
                category: proof.category,
                caption: proof.caption,
                imageDataUrl: proof.imageDataUrl,
                createdAt: serverTimestamp(),
              });
              savedList.push({ ...proof, kitId: draft.id, ownerId: user.uid });
            } catch (proofErr) {
              handleFirestoreError(proofErr, OperationType.CREATE, proofPath);
            }
          }
          setAnalyticsProofs(savedList);
          setPendingProofs([]);
        }
        onSelectKitId(draft.id);
      }
      const nextDraft: MediaKitData = {
        ...draft,
        ownerId: user.uid,
        slug: payload.slug,
        channelName: payload.channelName,
        channelHandle: payload.channelHandle,
        bio: payload.bio,
        avatarUrl: payload.avatarUrl,
        subscribers: payload.subscribers,
        avgViewsLast10: payload.avgViewsLast10,
        engagementRate: payload.engagementRate,
        topGeo: payload.topGeo,
        topGeoShare: payload.topGeoShare,
        audienceAge: payload.audienceAge,
        cpmRate: payload.cpmRate,
        rates: payload.rates,
        pastSponsors: payload.pastSponsors,
        recentVideos: payload.recentVideos,
        isVerifiedOwner: payload.isVerifiedOwner,
        verificationCode,
        isPublished: payload.isPublished,
        listedInDirectory: payload.listedInDirectory,
        hideBranding: enforcedHideBranding,
        customDomain: cleanDomain,
      };
      setDraft(nextDraft);
      onKitSaved?.(nextDraft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (error) {
      handleFirestoreError(
        error,
        isExistingSavedKit ? OperationType.UPDATE : OperationType.CREATE,
        kitPath
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (avatarInputRef.current) avatarInputRef.current.value = '';
    if (!file) return;

    setAvatarError(null);
    setUploadingAvatar(true);
    try {
      const dataUrl = await compressAvatarImage(file);
      setDraft((prev) => ({ ...prev, avatarUrl: dataUrl }));
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Could not process that portrait image.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleVerifyChannelOwner = async () => {
    setVerifyMessage(null);
    const trimmedHandle = draft.channelHandle.trim();
    if (!trimmedHandle || trimmedHandle === '@yourchannel') {
      setVerifyMessage('Enter or scan your real YouTube @handle first before verifying.');
      return;
    }

    setVerifyingOwner(true);
    try {
      const resp = await fetch('/api/verify-youtube-owner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelInput: trimmedHandle,
          verificationCode,
        }),
      });
      const payload = await resp.json();
      if (payload.verified) {
        setDraft((prev) => ({
          ...prev,
          isVerifiedOwner: true,
          verificationCode,
        }));
        setVerifyMessage(
          payload.message ||
            `Ownership verified for ${trimmedHandle}! Click Save Changes to update your live kit.`
        );
      } else {
        setVerifyMessage(
          payload.message ||
            payload.error ||
            `Code ${verificationCode} not detected in ${trimmedHandle} yet.`
        );
      }
    } catch {
      setVerifyMessage('Network error checking channel description. Please try again.');
    } finally {
      setVerifyingOwner(false);
    }
  };

  const handleUploadProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (!file) return;

    setProofError(null);
    if (activeProofs.length >= 3) {
      setProofError('Maximum 3 analytics screenshots per media kit. Remove one to upload another.');
      return;
    }

    setUploadingProof(true);
    try {
      const imageDataUrl = await compressAnalyticsImage(file);
      const rawCaption = proofCaption.trim().slice(0, 100);
      const cleanCaption = rawCaption.length >= 2 ? rawCaption : `${proofCategory} screenshot`;
      const proofId = `proof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      if (user && isExistingSavedKit) {
        const path = `mediaKits/${draft.id}/analyticsProofs/${proofId}`;
        try {
          await setDoc(doc(db, 'mediaKits', draft.id, 'analyticsProofs', proofId), {
            kitId: draft.id,
            ownerId: user.uid,
            category: proofCategory,
            caption: cleanCaption,
            imageDataUrl,
            createdAt: serverTimestamp(),
          });
          setAnalyticsProofs((prev) => [
            {
              id: proofId,
              kitId: draft.id,
              ownerId: user.uid,
              category: proofCategory,
              caption: cleanCaption,
              imageDataUrl,
            },
            ...prev,
          ]);
          setProofCaption('');
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setPendingProofs((prev) => [
          {
            id: proofId,
            kitId: draft.id,
            ownerId: user?.uid || 'guest',
            category: proofCategory,
            caption: cleanCaption,
            imageDataUrl,
          },
          ...prev,
        ]);
        setProofCaption('');
      }
    } catch (err) {
      setProofError(
        err instanceof Error ? err.message : 'Unable to process the selected screenshot.'
      );
    } finally {
      setUploadingProof(false);
    }
  };

  const handleDeleteProof = async (proofId: string) => {
    setProofError(null);
    if (user && isExistingSavedKit) {
      const path = `mediaKits/${draft.id}/analyticsProofs/${proofId}`;
      try {
        await deleteDoc(doc(db, 'mediaKits', draft.id, 'analyticsProofs', proofId));
        setAnalyticsProofs((prev) => prev.filter((p) => p.id !== proofId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    } else {
      setPendingProofs((prev) => prev.filter((p) => p.id !== proofId));
    }
  };

  const handleCreateNewKit = () => {
    setStatusError(null);
    if (maxKits !== null && userKits.length >= maxKits) {
      setStatusError(
        `You already have ${userKits.length} of ${maxKits} ${
          maxKits === 1 ? 'kit' : 'kits'
        } allowed on ${currentPlanSpec.name}. Upgrade to Creator Plus ($5/mo) for up to 5 media kits.`
      );
      return;
    }
    onSelectKitId(null);
    const fresh = buildDefaultDraft(user?.uid || 'guest');
    setDraft(fresh);
    setPendingProofs([]);
    setAnalyticsProofs([]);
    setProofError(null);
    setVerifyMessage(null);
    setDomainResult(null);
    setDomainCheckError(null);
    setActiveTab('editor');
  };

  const handleVerifyDomainDns = async () => {
    const cleanDomain = normalizeCustomDomain(draft.customDomain);
    setDomainCheckError(null);
    if (!cleanDomain || !isValidCustomDomain(cleanDomain)) {
      setDomainCheckError(
        'Enter a valid custom domain or subdomain first (e.g. sponsors.yourchannel.com).'
      );
      return;
    }

    setCheckingDomain(true);
    try {
      const resp = await fetch('/api/domain/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: cleanDomain,
          verificationCode,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data) {
        setDomainCheckError(
          (data as { error?: string } | null)?.error || 'Unable to verify domain DNS right now.'
        );
        setDomainResult(null);
        return;
      }
      setDomainResult(data as DomainVerifyResult);
    } catch {
      setDomainCheckError('Network error while checking live DNS and SSL.');
      setDomainResult(null);
    } finally {
      setCheckingDomain(false);
    }
  };

  const handleDeleteKit = async () => {
    if (!user || !isExistingSavedKit) return;
    const deletedId = draft.id;
    const path = `mediaKits/${deletedId}`;
    try {
      const [proofSnap, inqSnap] = await Promise.all([
        getDocs(query(collection(db, 'mediaKits', deletedId, 'analyticsProofs'), limit(10))),
        getDocs(query(collection(db, 'mediaKits', deletedId, 'inquiries'), limit(50))),
      ]);
      await Promise.all([
        ...proofSnap.docs.map((d) => deleteDoc(d.ref)),
        ...inqSnap.docs.map((d) => deleteDoc(d.ref)),
      ]);
      await deleteDoc(doc(db, 'mediaKits', deletedId));
      onKitDeleted?.(deletedId);
      const remaining = userKits.filter((k) => k.id !== deletedId);
      if (remaining.length > 0) {
        onSelectKitId(remaining[0].id);
        setDraft(remaining[0]);
      } else {
        onSelectKitId(null);
        const fresh = buildDefaultDraft(user.uid);
        setDraft(fresh);
        setPendingProofs([]);
        setAnalyticsProofs([]);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleUpdateInquiryStatus = async (inquiryId: string, nextStatus: InquiryStatus) => {
    const path = `mediaKits/${draft.id}/inquiries/${inquiryId}`;
    try {
      await updateDoc(doc(db, 'mediaKits', draft.id, 'inquiries', inquiryId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      onRefreshUnreadCount?.();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleCopyShareUrl = async () => {
    const url = `${window.location.origin}/?kit=${draft.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const handleCopyVerifyCode = async () => {
    try {
      await navigator.clipboard.writeText(verificationCode);
      setCopiedVerifyCode(true);
      setTimeout(() => setCopiedVerifyCode(false), 2000);
    } catch {
      setCopiedVerifyCode(true);
      setTimeout(() => setCopiedVerifyCode(false), 2000);
    }
  };

  const handleAddSponsorRow = () => {
    if (draft.pastSponsors.length >= 6) return;
    setDraft({
      ...draft,
      pastSponsors: [
        ...draft.pastSponsors,
        {
          brandName: '',
          campaignType: '60s Mid-Roll Integration',
          viewsDelivered: draft.avgViewsLast10,
          videoUrl: '',
        },
      ],
    });
  };

  const handleRemoveSponsorRow = (idx: number) => {
    setDraft({
      ...draft,
      pastSponsors: draft.pastSponsors.filter((_, i) => i !== idx),
    });
  };

  return (
    <section id="studio" className="py-8 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Studio Header & Segmented Workspace Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6 mb-6 sm:mb-8">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-1.5">
              <AnimatedShieldVerifyIcon className="w-4 h-4" />
              <span>02. Creator Media Kit Studio</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Build, verify &amp; track sponsor inquiries
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
            {/* Segmented Mode Control */}
            <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              {(
                [
                  { id: 'editor', label: 'Edit Kit', shortLabel: 'Edit Kit' },
                  { id: 'preview', label: 'Live Preview', shortLabel: 'Preview' },
                  {
                    id: 'inquiries',
                    label:
                      newInquiryCount > 0
                        ? `Sponsor Inbox (${newInquiryCount})`
                        : 'Sponsor Inbox',
                    shortLabel:
                      newInquiryCount > 0 ? `Inbox (${newInquiryCount})` : 'Inbox',
                  },
                ] as { id: StudioTab; label: string; shortLabel: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] sm:min-h-[34px] px-2 sm:px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              ))}
            </div>

            {user && (
              <button
                type="button"
                onClick={handleCreateNewKit}
                className="min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-zinc-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  New Kit
                  {maxKits !== null ? ` (${userKits.length}/${maxKits})` : ''}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Plan Kit Limit Alert Banner */}
        {atKitLimit && activeTab === 'editor' && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              Your <strong>{currentPlanSpec.name}</strong> tier includes{' '}
              <strong>{currentPlanSpec.kitLimitLabel}</strong>. Edit your existing kit below or upgrade to Creator Plus ($5/mo) to publish up to 5 separate media kits.
            </p>
            {onRequestUpgradePlan && (
              <button
                type="button"
                onClick={() => onRequestUpgradePlan('plus')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Upgrade to Creator Plus ($5/mo)
              </button>
            )}
          </div>
        )}

        {/* Saved Kits Switcher Bar */}
        {user && userKits.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3.5 pb-5 sm:pb-6 mb-6 sm:mb-8 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mr-1 shrink-0">Your Kits:</span>
              {userKits.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => {
                    onSelectKitId(k.id);
                    setDraft(k);
                    setStatusError(null);
                    setVerifyMessage(null);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    draft.id === k.id
                      ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                      : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
                  }`}
                >
                  {k.channelName}
                </button>
              ))}
            </div>

            {isExistingSavedKit && (
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  className="group min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                >
                  <AnimatedCopyCheckIcon
                    copied={copiedUrl}
                    className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                  />
                  <span>{copiedUrl ? 'Copied Share URL' : 'Copy Public URL'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPublicView(draft)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  <span>Open Full Sponsor Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab 1: Editor */}
        {activeTab === 'editor' && (
          <div className="space-y-6">
            <YouTubeScannerBar
              onScanned={(data) => {
                const { effectiveCpm, rates } = calculateSponsorRates({
                  avgViewsLast10: data.avgViewsLast10,
                  niche: data.suggestedNiche,
                  engagementRate: data.engagementRate,
                  topGeoShare: draft.topGeoShare,
                });
                setDraft((prev) => ({
                  ...prev,
                  slug: sanitizeSlug(data.channelName),
                  channelName: data.channelName,
                  channelHandle: data.channelHandle,
                  avatarUrl: data.avatarUrl || prev.avatarUrl || '',
                  bio: data.bio,
                  niche: data.suggestedNiche,
                  subscribers: data.subscribers,
                  avgViewsLast10: data.avgViewsLast10,
                  engagementRate: data.engagementRate,
                  recentVideos: data.recentVideos || [],
                  isVerifiedOwner: false,
                  cpmRate: effectiveCpm,
                  rates,
                }));
                setVerifyMessage(null);
              }}
            />

            <form onSubmit={handleSaveKit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-6">
                {/* Channel Identity & Custom Avatar */}
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                      Channel Identity
                    </h3>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      Shown at top of your sponsor sheet
                    </span>
                  </div>

                  {/* Portrait Preview & Custom Upload */}
                  <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-zinc-100 dark:border-zinc-800">
                    <img
                      src={getKitAvatarSrc(draft)}
                      alt={draft.channelName}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                    <div className="flex-1 min-w-[200px] space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleUploadAvatarFile}
                          className="sr-only"
                          id="avatar-portrait-upload"
                        />
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={() => avatarInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-rose-500 transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          <span>{uploadingAvatar ? 'Uploading...' : 'Upload Portrait'}</span>
                        </button>
                        {draft.avatarUrl && (
                          <button
                            type="button"
                            onClick={() => setDraft({ ...draft, avatarUrl: '' })}
                            className="text-xs text-zinc-500 hover:text-rose-600 cursor-pointer"
                          >
                            Use studio fallback
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        YouTube avatar auto-syncs on scan, or upload a custom photo.
                      </p>
                      {avatarError && (
                        <p className="text-xs text-rose-600 dark:text-rose-400">{avatarError}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Channel Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={draft.channelName}
                        placeholder="Your Channel Name"
                        onChange={(e) => setDraft({ ...draft, channelName: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        YouTube Handle
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={64}
                        value={draft.channelHandle}
                        placeholder="@yourchannel"
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            channelHandle: e.target.value,
                            isVerifiedOwner: false,
                          })
                        }
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Primary Niche
                      </label>
                      <select
                        value={draft.niche}
                        onChange={(e) =>
                          handleRecalculateFromMetrics({ niche: e.target.value as ChannelNiche })
                        }
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      >
                        {CHANNEL_NICHES.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Fallback Studio Portrait
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {(['tech', 'design', 'studio'] as AvatarPreset[]).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setDraft({ ...draft, avatarPreset: preset, avatarUrl: '' })}
                            className={`min-h-[40px] flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors capitalize cursor-pointer ${
                              !draft.avatarUrl && draft.avatarPreset === preset
                                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                                : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                            }`}
                          >
                            <img
                              src={AVATAR_IMAGES[preset]}
                              alt={preset}
                              referrerPolicy="no-referrer"
                              className="w-5 h-5 rounded object-cover"
                            />
                            <span>{preset}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Channel Pitch Bio ({draft.bio.length}/500)
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={10}
                      maxLength={500}
                      value={draft.bio}
                      placeholder="In-depth tutorials, honest reviews, and practical gear workflows for creators and builders."
                      onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                {/* Channel Ownership Verification */}
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        YouTube Channel Ownership Verification
                      </h3>
                    </div>
                    {draft.isVerifiedOwner ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Verified Channel Owner</span>
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        Optional · Boosts brand trust
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    To prove you own <strong>{draft.channelHandle}</strong>, temporarily add this verification code anywhere in your YouTube Studio channel description, click Check Channel, then remove it once verified.
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                      <span className="font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                        {verificationCode}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyVerifyCode}
                        className="text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        {copiedVerifyCode ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={verifyingOwner}
                      onClick={handleVerifyChannelOwner}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {verifyingOwner && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>
                        {verifyingOwner ? 'Checking YouTube...' : 'Verify Channel Ownership'}
                      </span>
                    </button>
                  </div>

                  {verifyMessage && (
                    <p
                      className={`text-xs leading-relaxed ${
                        draft.isVerifiedOwner
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {verifyMessage}
                    </p>
                  )}
                </div>

                {/* Channel Metrics & Audience */}
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                      Channel Performance &amp; Audience
                    </h3>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      Auto-updates rate card pricing
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Subscribers
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={500000000}
                        value={draft.subscribers}
                        onChange={(e) =>
                          setDraft({ ...draft, subscribers: Number(e.target.value) })
                        }
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Avg Views (Last 10)
                      </label>
                      <input
                        type="number"
                        min={1000}
                        max={100000000}
                        value={draft.avgViewsLast10}
                        onChange={(e) =>
                          handleRecalculateFromMetrics({
                            avgViewsLast10: Number(e.target.value) || 1000,
                          })
                        }
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Engagement Rate (%)
                      </label>
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        max={100}
                        value={draft.engagementRate}
                        onChange={(e) =>
                          handleRecalculateFromMetrics({
                            engagementRate: Number(e.target.value) || 1,
                          })
                        }
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Top Geographies
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={draft.topGeo}
                        onChange={(e) => setDraft({ ...draft, topGeo: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Tier-1 Share (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draft.topGeoShare}
                        onChange={(e) =>
                          handleRecalculateFromMetrics({
                            topGeoShare: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Core Age Group
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={draft.audienceAge}
                        onChange={(e) => setDraft({ ...draft, audienceAge: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  {draft.recentVideos && draft.recentVideos.length > 0 && (
                    <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">
                          Synced Recent YouTube Uploads ({draft.recentVideos.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, recentVideos: [] })}
                          className="text-zinc-500 hover:text-rose-600 cursor-pointer"
                        >
                          Clear videos
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {draft.recentVideos.map((vid) => (
                          <div
                            key={vid.videoId}
                            className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden bg-zinc-50 dark:bg-zinc-950"
                          >
                            <img
                              src={vid.thumbnailUrl}
                              alt={vid.title}
                              referrerPolicy="no-referrer"
                              className="w-full aspect-video object-cover"
                            />
                            <div className="p-2">
                              <p className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200 line-clamp-1">
                                {vid.title}
                              </p>
                              <p className="font-mono-tabular text-[11px] text-zinc-500">
                                {formatCompactNumber(vid.views)} views
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Past Sponsor Case Studies */}
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        Past Brand Collaborations
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Optional real placements &amp; sponsored video links (leave empty if new to brand deals)
                      </p>
                    </div>
                    {draft.pastSponsors.length < 6 && (
                      <button
                        type="button"
                        onClick={handleAddSponsorRow}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-zinc-400 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Brand</span>
                      </button>
                    )}
                  </div>

                  {draft.pastSponsors.length === 0 ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 py-3">
                      No past brands added yet. Add a real collaboration only if you have worked with a sponsor before.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {draft.pastSponsors.map((sp, idx) => (
                        <div
                          key={idx}
                          className="space-y-2 pb-4 border-b border-zinc-100 dark:border-zinc-800 last:border-0 last:pb-0"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                            <input
                              type="text"
                              maxLength={60}
                              placeholder="Brand Name"
                              value={sp.brandName}
                              onChange={(e) => {
                                const updated = [...draft.pastSponsors];
                                updated[idx] = { ...updated[idx], brandName: e.target.value };
                                setDraft({ ...draft, pastSponsors: updated });
                              }}
                              className="sm:col-span-4 px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                            />
                            <input
                              type="text"
                              maxLength={60}
                              placeholder="Campaign Type"
                              value={sp.campaignType}
                              onChange={(e) => {
                                const updated = [...draft.pastSponsors];
                                updated[idx] = { ...updated[idx], campaignType: e.target.value };
                                setDraft({ ...draft, pastSponsors: updated });
                              }}
                              className="sm:col-span-5 px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                            />
                            <input
                              type="number"
                              min={0}
                              max={100000000}
                              placeholder="Views"
                              value={sp.viewsDelivered}
                              onChange={(e) => {
                                const updated = [...draft.pastSponsors];
                                updated[idx] = {
                                  ...updated[idx],
                                  viewsDelivered: Number(e.target.value) || 0,
                                };
                                setDraft({ ...draft, pastSponsors: updated });
                              }}
                              className="sm:col-span-2 px-3 py-2 text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveSponsorRow(idx)}
                              aria-label="Remove past sponsor"
                              className="sm:col-span-1 p-2 text-zinc-400 hover:text-rose-600 transition-colors cursor-pointer justify-self-end"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <input
                            type="url"
                            maxLength={240}
                            placeholder="Optional YouTube video link (https://youtube.com/watch?v=...)"
                            value={sp.videoUrl || ''}
                            onChange={(e) => {
                              const updated = [...draft.pastSponsors];
                              updated[idx] = { ...updated[idx], videoUrl: e.target.value };
                              setDraft({ ...draft, pastSponsors: updated });
                            }}
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Verified YouTube Studio Analytics Screenshots */}
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        YouTube Studio Analytics Screenshots
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Upload up to 3 unedited YouTube Studio screenshots so sponsors can inspect your real audience data directly.
                      </p>
                    </div>
                    <span className="font-mono-tabular text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      {activeProofs.length} / 3 uploaded
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Analytics Panel
                      </label>
                      <select
                        value={proofCategory}
                        onChange={(e) => setProofCategory(e.target.value as AnalyticsCategory)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      >
                        {ANALYTICS_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-5">
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Short Context Note
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        placeholder="e.g. Last 28 days US/UK viewer split"
                        value={proofCaption}
                        onChange={(e) => setProofCaption(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUploadProofFile}
                        className="sr-only"
                        id="analytics-proof-upload"
                      />
                      <button
                        type="button"
                        disabled={uploadingProof || activeProofs.length >= 3}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:border-rose-500 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        <span>{uploadingProof ? 'Compressing...' : 'Upload Image'}</span>
                      </button>
                    </div>
                  </div>

                  {proofError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                      {proofError}
                    </p>
                  )}

                  {loadingProofs ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {[1, 2].map((n) => (
                        <div
                          key={n}
                          className="h-32 rounded-lg bg-zinc-100 dark:bg-zinc-800 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : activeProofs.length === 0 ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                      No screenshots attached yet. Uploading your YouTube Studio Geography or Reach tab increases brand reply rates.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                      {activeProofs.map((proof) => (
                        <div
                          key={proof.id}
                          className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden bg-zinc-50 dark:bg-zinc-950"
                        >
                          <div className="aspect-[16/10] bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                            <img
                              src={proof.imageDataUrl}
                              alt={proof.caption}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-3 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-rose-600 dark:text-rose-400 truncate">
                                {proof.category}
                              </p>
                              <p className="text-xs text-zinc-700 dark:text-zinc-300 mt-0.5 line-clamp-2">
                                {proof.caption}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteProof(proof.id)}
                              aria-label={`Delete ${proof.caption}`}
                              className="p-1 text-zinc-400 hover:text-rose-600 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {!isExistingSavedKit && activeProofs.length > 0 && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Screenshots are staged with your draft and will save permanently when you click Save &amp; Publish Kit.
                    </p>
                  )}
                </div>
              </div>

              {/* Right Sidebar: Package Overrides, Plan Gated Controls & Publish */}
              <div className="lg:col-span-4 space-y-6">
                {/* Rate Overrides */}
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 space-y-4">
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                    Rate Card Prices (USD)
                  </h3>
                  <div className="space-y-3">
                    {[
                      { key: 'integration60s', label: '60s Integration' },
                      { key: 'dedicatedVideo', label: 'Dedicated Video' },
                      { key: 'shortsPack', label: '3× Shorts Bundle' },
                      { key: 'pinnedLink', label: 'Pinned Link Add-On' },
                    ].map((field) => (
                      <div key={field.key} className="flex items-center justify-between gap-3">
                        <label className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          {field.label}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          value={draft.rates[field.key as keyof typeof draft.rates]}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              rates: {
                                ...draft.rates,
                                [field.key]: Number(e.target.value) || 0,
                              },
                            })
                          }
                          className="w-28 px-3 py-1.5 text-right text-sm font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Publishing & Enforced Plan Controls */}
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AnimatedCrownIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        Publishing &amp; Plan
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="font-mono-tabular text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      {currentPlanSpec.name} (${currentPlanSpec.priceMonthly}/mo)
                    </button>
                  </div>

                  <label className="flex items-start justify-between gap-3 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        Publicly Live
                      </span>
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                        Allow brands to view kit &amp; submit inquiries
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.isPublished}
                      onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })}
                      className="mt-1 h-4 w-4 accent-rose-600 rounded cursor-pointer"
                    />
                  </label>

                  <label className="flex items-start justify-between gap-3 cursor-pointer pt-3 border-t border-zinc-100 dark:border-zinc-800">
                    <div>
                      <span className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        List in Sponsor Directory
                      </span>
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                        Let sponsors find your channel in search
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.listedInDirectory ?? true}
                      onChange={(e) => setDraft({ ...draft, listedInDirectory: e.target.checked })}
                      className="mt-1 h-4 w-4 accent-rose-600 rounded cursor-pointer"
                    />
                  </label>

                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5">
                    <label
                      className={`flex items-start justify-between gap-3 ${
                        canHideBranding ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                          {!canHideBranding && <Lock className="w-3.5 h-3.5 text-zinc-400" />}
                          <span>Hide SponsorKit Branding</span>
                        </span>
                        <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                          White-label footer on your public pitch link
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        disabled={!canHideBranding}
                        checked={canHideBranding && draft.hideBranding}
                        onChange={(e) => setDraft({ ...draft, hideBranding: e.target.checked })}
                        className="mt-1 h-4 w-4 accent-rose-600 rounded"
                      />
                    </label>
                    {!canHideBranding && onRequestUpgradePlan && (
                      <button
                        type="button"
                        onClick={() => onRequestUpgradePlan('plus')}
                        className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Requires Creator Plus ($5/mo)
                      </button>
                    )}
                  </div>

                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        <Globe className="w-3.5 h-3.5 text-rose-500" />
                        <span>Custom Domain Mapping</span>
                      </label>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        Free Beta
                      </span>
                    </div>
                    <input
                      type="text"
                      disabled={!canUseCustomDomain}
                      maxLength={120}
                      placeholder="sponsors.yourchannel.com"
                      value={draft.customDomain}
                      onChange={(e) => {
                        setDraft({ ...draft, customDomain: e.target.value });
                        setDomainResult(null);
                        setDomainCheckError(null);
                      }}
                      onBlur={() => {
                        const normalized = normalizeCustomDomain(draft.customDomain);
                        if (normalized && normalized !== draft.customDomain) {
                          setDraft({ ...draft, customDomain: normalized });
                        }
                      }}
                      className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                    />

                    {(() => {
                      const cleanDraftDomain = normalizeCustomDomain(draft.customDomain);
                      if (!cleanDraftDomain) {
                        return (
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                            Point any subdomain or domain (for example, sponsors.yourchannel.com) to your published kit. Free while in beta.
                          </p>
                        );
                      }

                      const savedKit = userKits.find((k) => k.id === draft.id);
                      const isSavedDomainActive = Boolean(
                        savedKit &&
                          normalizeCustomDomain(savedKit.customDomain) === cleanDraftDomain &&
                          savedKit.isPublished
                      );
                      const cnameTarget =
                        domainResult?.expectedCnameTarget ||
                        (typeof window !== 'undefined' && window.location.hostname.endsWith('.run.app')
                          ? window.location.hostname.replace(/^ais-dev-/, 'ais-pre-')
                          : typeof window !== 'undefined' &&
                              window.location.hostname.endsWith('.onrender.com')
                            ? window.location.hostname
                            : 'ais-pre-6u4yg2etablbdc7exs3dps-1025389053173.europe-west2.run.app');

                      return (
                        <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 space-y-2.5 text-xs">
                          <div className="space-y-1.5">
                            <p className="font-medium text-zinc-800 dark:text-zinc-200">
                              DNS Records to Configure
                            </p>
                            <div className="space-y-1 font-mono-tabular text-[11px] text-zinc-600 dark:text-zinc-400 break-all">
                              <p>
                                <span className="font-semibold text-zinc-700 dark:text-zinc-300">CNAME:</span>{' '}
                                {cleanDraftDomain} → {cnameTarget}
                              </p>
                              <p>
                                <span className="font-semibold text-zinc-700 dark:text-zinc-300">TXT:</span>{' '}
                                _sponsorkit.{cleanDraftDomain} → sponsorkit-verify={verificationCode}
                              </p>
                            </div>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                              For custom-domain HTTPS, enable Cloudflare DNS Proxy (Orange Cloud, SSL mode: Full) or Cloud Run Domain Mapping — direct *.run.app CNAMEs alone hit SSL certificate mismatches.
                            </p>
                          </div>

                          {!isSavedDomainActive && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400">
                              Save and publish this kit first so incoming traffic for {cleanDraftDomain} maps to it.
                            </p>
                          )}

                          <div className="flex flex-col sm:flex-row gap-2">
                            <button
                              type="button"
                              onClick={handleVerifyDomainDns}
                              disabled={checkingDomain}
                              className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-900 disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              {checkingDomain ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Checking DNS...</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Verify Live DNS &amp; SSL</span>
                                </>
                              )}
                            </button>

                            {onTestCustomDomain && (
                              <button
                                type="button"
                                onClick={() => onTestCustomDomain(cleanDraftDomain)}
                                className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 transition-opacity cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Test Domain Route</span>
                              </button>
                            )}
                          </div>

                          {domainCheckError && (
                            <div
                              className="flex items-start gap-2 p-2.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[11px]"
                              role="alert"
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{domainCheckError}</span>
                            </div>
                          )}

                          {domainResult && (
                            <div
                              className={`p-2.5 rounded-md border text-[11px] space-y-1.5 ${
                                domainResult.ready
                                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              <div className="grid grid-cols-2 gap-1.5 font-mono-tabular">
                                <span>DNS: {domainResult.dnsResolved ? 'Resolved' : 'Missing'}</span>
                                <span>TXT: {domainResult.txtVerified ? 'Matched' : 'Not set'}</span>
                                <span>
                                  CNAME: {domainResult.pointsToPlatform ? 'Points here' : 'Other / Proxy'}
                                </span>
                                <span>
                                  HTTPS:{' '}
                                  {domainResult.sslReachable
                                    ? `HTTP ${domainResult.httpStatus ?? 200}`
                                    : 'Blocked / Mismatch'}
                                </span>
                              </div>
                              <p className="leading-relaxed">{domainResult.statusMessage}</p>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {statusError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                      {statusError}
                    </p>
                  )}

                  <div className="pt-2 space-y-2.5">
                    <button
                      type="submit"
                      disabled={saving || atKitLimit}
                      className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {savedNotice ? (
                        <>
                          <Check className="w-4 h-4 animate-check-pop" />
                          <span>Saved to Cloud</span>
                        </>
                      ) : (
                        <span>
                          {!user
                            ? 'Sign in with Google to Save'
                            : saving
                              ? 'Saving Kit...'
                              : isExistingSavedKit
                                ? 'Save Changes'
                                : 'Save & Publish Kit'}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('preview')}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Preview &amp; Export PDF</span>
                    </button>

                    {isExistingSavedKit && (
                      <button
                        type="button"
                        onClick={handleDeleteKit}
                        className="w-full min-h-[40px] py-2 text-xs text-zinc-500 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        Delete this kit
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Tab 2: Embedded Live Preview */}
        {activeTab === 'preview' && (
          <div className="border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
            <PublicMediaKitView
              kit={draft}
              isPreviewMode
              previewProofs={activeProofs}
            />
          </div>
        )}

        {/* Tab 3: Private Sponsor Inquiry Inbox */}
        {activeTab === 'inquiries' && (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8">
            {!user ? (
              <div className="text-center py-12 max-w-md mx-auto">
                <Inbox className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  Sign in to view your sponsor inbox
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5 mb-5">
                  Brand emails and deal budgets are encrypted and isolated strictly to your verified creator account.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  Sign in with Google
                </button>
              </div>
            ) : !isExistingSavedKit ? (
              <div className="text-center py-12 max-w-md mx-auto">
                <Inbox className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  Save &amp; publish your kit first
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5 mb-5">
                  Once your media kit is published, inbound inquiries from brands will appear here in real time.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 transition-colors cursor-pointer"
                >
                  Back to Editor
                </button>
              </div>
            ) : loadingInquiries ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-16 rounded-lg bg-zinc-100 dark:bg-zinc-800 animate-pulse"
                  />
                ))}
              </div>
            ) : inquiries.length === 0 ? (
              <div className="text-center py-12 max-w-md mx-auto">
                <Inbox className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  No sponsor inquiries yet
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5 mb-5">
                  Share your public kit link in your YouTube channel bio and outbound sponsor pitches.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenPublicView(draft)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  <span>Test Your Public Sponsor Form</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="py-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                          {inq.brandName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {inq.contactName} ({inq.contactEmail})
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{inq.packageType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{inq.targetWindow}</span>
                      </div>
                      <p className="text-sm text-zinc-700 dark:text-zinc-300 max-w-2xl leading-relaxed">
                        {inq.message}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-3 shrink-0">
                      <span className="font-mono-tabular text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        {formatUsd(inq.budgetUsd)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInvoiceInquiry(inq)}
                          className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          <span>Deal Invoice</span>
                        </button>
                        <select
                          value={inq.status}
                          disabled={inq.status === 'archived'}
                          onChange={(e) =>
                            handleUpdateInquiryStatus(inq.id, e.target.value as InquiryStatus)
                          }
                          aria-label={`Status for ${inq.brandName}`}
                          className="min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 disabled:opacity-60"
                        >
                          <option value="new">New</option>
                          <option value="replied">Replied</option>
                          <option value="booked">Booked</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <DealInvoiceModal
        kit={draft}
        inquiry={invoiceInquiry}
        onClose={() => setInvoiceInquiry(null)}
      />
    </section>
  );
}
