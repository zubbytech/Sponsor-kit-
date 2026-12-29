import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  ChannelNiche,
  MediaKitData,
  ORDERED_SPONSOR_PLANS,
  PLAN_DETAILS,
  PlanTier,
  SHOWCASE_KITS,
  SPONSOR_PLAN_DETAILS,
  SponsorPlanTier,
  SponsorRates,
  UserProfileData,
  formatCompactNumber,
  formatUsd,
  getKitAvatarSrc,
  normalizeCustomDomain,
} from './types/kit';
import {
  AnimatedBarsIcon,
  AnimatedCrownIcon,
  AnimatedGlobeIcon,
  AnimatedPlaySignalIcon,
  AnimatedShieldVerifyIcon,
} from './components/AnimatedIcons';
import { RateCalculator } from './components/RateCalculator';
import { AppViewTab, MenuDrawer } from './components/MenuDrawer';
import { CreatorHeroSlideshow } from './components/CreatorHeroSlideshow';
import { SponsorKitBrand } from './components/SponsorKitLogo';
import type {
  PendingPlanSelection,
  VerifiedPaystackReceipt,
} from './components/CheckoutPendingModal';
import type { LegalDocType } from './components/LegalModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { WelcomeSlideshow, hasSeenWelcome } from './components/WelcomeSlideshow';
import { CountUp, Reveal } from './hooks/useReveal';
import { ANIMATION_SKILLS } from './data/skills';
import { recoverFromChunkError } from './chunkRecovery';
import { ArrowRight, ExternalLink, Lock, LockOpen, Menu } from 'lucide-react';


function lazyWithRecovery<M, K extends { [P in keyof M]: M[P] extends React.ComponentType<any> ? P : never }[keyof M]>(
  loader: () => Promise<M>,
  exportName: K
): M[K] extends React.ComponentType<any> ? React.LazyExoticComponent<M[K]> : never {
  return lazy(() =>
    loader()
      .then((m) => ({ default: m[exportName] as React.ComponentType<any> }))
      .catch((error) => {
        if (recoverFromChunkError(error)) {
          // Reloading; keep Suspense pending instead of crashing.
          return new Promise<{ default: React.ComponentType<any> }>(() => {});
        }
        throw error;
      })
  ) as unknown as M[K] extends React.ComponentType<any> ? React.LazyExoticComponent<M[K]> : never;
}

const CreatorStudio = lazyWithRecovery(() => import('./components/CreatorStudio'), 'CreatorStudio');
const PublicMediaKitView = lazyWithRecovery(() => import('./components/PublicMediaKitView'), 'PublicMediaKitView');
const ProfileAndPlanView = lazyWithRecovery(() => import('./components/ProfileAndPlanView'), 'ProfileAndPlanView');
const SponsorDirectory = lazyWithRecovery(() => import('./components/SponsorDirectory'), 'SponsorDirectory');
const CampaignBoard = lazyWithRecovery(() => import('./components/CampaignBoard'), 'CampaignBoard');
const CheckoutPendingModal = lazyWithRecovery(() => import('./components/CheckoutPendingModal'), 'CheckoutPendingModal');
const LegalModal = lazyWithRecovery(() => import('./components/LegalModal'), 'LegalModal');
const AnimationLibrary = lazyWithRecovery(() => import('./components/AnimationLibrary'), 'AnimationLibrary');
const AnimationLibraryTeaser = lazyWithRecovery(() => import('./components/AnimationLibrary'), 'AnimationLibraryTeaser');
const DailySkillDrop = lazyWithRecovery(() => import('./components/DailySkillDrop'), 'DailySkillDrop');

function LazyViewFallback() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-4">
      <div className="h-7 w-48 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse" />
      <div className="h-56 w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl animate-pulse" />
    </div>
  );
}


// --- Client routing (History API): real, shareable URLs per view ---
const TAB_PATHS: Record<AppViewTab, string> = {
  home: '/',
  sponsors: '/sponsors',
  campaigns: '/campaigns',
  library: '/animation-library',
  studio: '/studio',
  inbox: '/inbox',
  profile: '/profile',
};
const SECTION_PATHS: Record<string, string> = {
  calculator: '/calculator',
  pricing: '/pricing',
};
const LEGAL_PATHS: Record<string, LegalDocType> = {
  '/terms': 'terms',
  '/privacy': 'privacy',
  '/refunds': 'refunds',
  '/support': 'contact',
};
const LEGAL_PATH_FOR_DOC: Record<LegalDocType, string> = {
  terms: '/terms',
  privacy: '/privacy',
  refunds: '/refunds',
  contact: '/support',
};
const VIEW_TITLES: Record<string, string> = {
  '/': 'SponsorKit — Live Media Kit & Rate Calculator for YouTubers',
  '/sponsors': 'For Sponsors — SponsorKit',
  '/campaigns': 'Campaigns — SponsorKit',
  '/calculator': 'Sponsor Rate Calculator — SponsorKit',
  '/animation-library': 'Animation Skill Library — 60 Free Skills | SponsorKit',
  '/pricing': 'Pricing — SponsorKit',
  '/studio': 'Media Kit Studio — SponsorKit',
  '/inbox': 'Sponsor Inbox — SponsorKit',
  '/profile': 'Profile & Plans — SponsorKit',
  '/terms': 'Terms of Service — SponsorKit',
  '/privacy': 'Privacy Policy — SponsorKit',
  '/refunds': 'Refund Policy — SponsorKit',
  '/support': 'Support — SponsorKit',
};

function parseRoute(pathname: string): {
  tab: AppViewTab;
  section: string | null;
  legal: LegalDocType | null;
} {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (LEGAL_PATHS[path]) return { tab: 'home', section: null, legal: LEGAL_PATHS[path] };
  for (const [section, p] of Object.entries(SECTION_PATHS)) {
    if (p === path) return { tab: 'home', section, legal: null };
  }
  for (const [tab, p] of Object.entries(TAB_PATHS)) {
    if (p === path) return { tab: tab as AppViewTab, section: null, legal: null };
  }
  return { tab: 'home', section: null, legal: null };
}

const ORDERED_PLANS: PlanTier[] = ['free', 'plus', 'pro'];
const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function isPlatformHostname(rawHost: string): boolean {
  const host = normalizeCustomDomain(rawHost);
  if (!host) return true;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
  return (
    host === 'ai.studio' ||
    host.endsWith('.ai.studio') ||
    host.endsWith('.onrender.com') ||
    host.endsWith('.run.app') ||
    host.endsWith('.web.app') ||
    host.endsWith('.firebaseapp.com') ||
    host.endsWith('.googleusercontent.com') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Top-right drawer & tabbed workspace navigation
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTab, setActiveTabState] = useState<AppViewTab>(() => parseRoute(window.location.pathname).tab);
  const [homeSection, setHomeSection] = useState<string | null>(() => parseRoute(window.location.pathname).section);
  const [activePlan, setActivePlan] = useState<PlanTier>('free');
  const [sponsorPlan, setSponsorPlan] = useState<SponsorPlanTier>('sponsor_free');
  const [unlockedCreatorIds, setUnlockedCreatorIds] = useState<string[]>([]);
  const [notificationEmail, setNotificationEmail] = useState('');
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(true);
  const [hasUserProfileDoc, setHasUserProfileDoc] = useState(false);
  const [savingSponsorPlan, setSavingSponsorPlan] = useState(false);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [pricingTab, setPricingTab] = useState<'creators' | 'sponsors'>('creators');

  // Checkout & Legal modals
  const [pendingCheckout, setPendingCheckout] = useState<PendingPlanSelection | null>(null);
  const [legalDoc, setLegalDocState] = useState<LegalDocType | null>(() => parseRoute(window.location.pathname).legal);


  const pushPath = (path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    document.title = VIEW_TITLES[path] || VIEW_TITLES['/'];
  };
  const setActiveTab = (tab: AppViewTab) => {
    setActiveTabState(tab);
    setHomeSection(null);
    setLegalDocState(null);
    if (!new URLSearchParams(window.location.search).has('kit')) {
      pushPath(TAB_PATHS[tab]);
    }
  };
  const openLegalDoc = (doc: LegalDocType) => {
    setLegalDocState(doc);
    pushPath(LEGAL_PATH_FOR_DOC[doc]);
  };
  const closeLegalDoc = () => {
    setLegalDocState(null);
    pushPath(homeSection ? SECTION_PATHS[homeSection] : TAB_PATHS[activeTab]);
  };

  // Back/forward buttons + initial deep-link scroll/title
  useEffect(() => {
    document.title = VIEW_TITLES[window.location.pathname.replace(/\/+$/, '') || '/'] || VIEW_TITLES['/'];
    const initial = parseRoute(window.location.pathname);
    if (initial.section) {
      setTimeout(() => {
        document.getElementById(initial.section!)?.scrollIntoView({ block: 'start' });
      }, 350);
    }
    const onPop = () => {
      const route = parseRoute(window.location.pathname);
      setActiveTabState(route.tab);
      setHomeSection(route.section);
      setLegalDocState(route.legal);
      document.title =
        VIEW_TITLES[window.location.pathname.replace(/\/+$/, '') || '/'] || VIEW_TITLES['/'];
      if (route.section) {
        setTimeout(() => {
          document.getElementById(route.section!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      } else if (!route.legal) {
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Calculator shared state (zero-latency interactive defaults)
  const [calcAvgViews, setCalcAvgViews] = useState(65000);
  const [calcNiche, setCalcNiche] = useState<ChannelNiche>('Tech & Software');
  const [calcEngagement, setCalcEngagement] = useState(5.2);
  const [calcGeoShare, setCalcGeoShare] = useState(72);
  const [appliedRecently, setAppliedRecently] = useState(false);

  // User's Firestore kits, unread counts & public directory kits
  const [userKits, setUserKits] = useState<MediaKitData[]>([]);
  const [selectedKitId, setSelectedKitId] = useState<string | null>(null);
  const [unreadInquiriesCount, setUnreadInquiriesCount] = useState(0);
  const [publicFirestoreKits, setPublicFirestoreKits] = useState<MediaKitData[]>([]);
  const [activePublicKit, setActivePublicKit] = useState<MediaKitData | null>(null);
  const [loadingRouteKit, setLoadingRouteKit] = useState(false);
  const [routeKitNotFound, setRouteKitNotFound] = useState(false);
  const [routeNotFoundReason, setRouteNotFoundReason] = useState<'kit' | 'domain' | null>(null);
  const [routeTargetLabel, setRouteTargetLabel] = useState('');
  const [templateToClone, setTemplateToClone] = useState<MediaKitData | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);

  // Welcome slideshow: first visit only, never for signed-in users,
  // and never a sign-in wall — it is always skippable.
  useEffect(() => {
    if (authReady && !user && !hasSeenWelcome()) {
      setShowWelcome(true);
    }
    if (user) setShowWelcome(false);
  }, [authReady, user]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Listen to Firebase Auth state & complete redirect sign-ins on Safari/iOS WebViews
  useEffect(() => {
    getRedirectResult(auth).catch((error) => {
      const code = (error as { code?: string } | null)?.code || '';
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Add "${window.location.hostname}" under Firebase Console → Authentication → Settings → Authorized domains to sign in from this published URL.`
        );
      }
    });
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Resolve direct share link (?kit=...), test route (?domain=...), or custom incoming Host
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const kitParam = params.get('kit')?.trim();
    const domainParam = normalizeCustomDomain(params.get('domain') || '');
    const currentHost = normalizeCustomDomain(window.location.hostname || '');
    const targetDomain = domainParam || (!isPlatformHostname(currentHost) ? currentHost : '');

    if (!kitParam && !targetDomain) return;

    let cancelled = false;

    if (kitParam) {
      const showcaseMatch = SHOWCASE_KITS.find(
        (k) => k.id === kitParam || k.slug === kitParam
      );
      if (showcaseMatch) {
        setActivePublicKit(showcaseMatch);
        return;
      }

      setLoadingRouteKit(true);
      setRouteKitNotFound(false);
      setRouteNotFoundReason(null);
      setRouteTargetLabel(kitParam);

      (async () => {
        if (VALID_DOC_ID_RE.test(kitParam)) {
          try {
            const snap = await getDoc(doc(db, 'mediaKits', kitParam));
            if (!cancelled && snap.exists()) {
              setActivePublicKit({
                id: snap.id,
                ...(snap.data() as Omit<MediaKitData, 'id'>),
              });
              return;
            }
          } catch {
            // Document missing, unpublished, or kitParam is a slug; fall through to public slug query
          }
        }

        try {
          const slugQuery = query(
            collection(db, 'mediaKits'),
            where('slug', '==', kitParam.toLowerCase()),
            where('isPublished', '==', true),
            where('listedInDirectory', '==', true),
            limit(1)
          );
          const slugSnap = await getDocs(slugQuery);
          if (!cancelled && !slugSnap.empty) {
            const matched = slugSnap.docs[0];
            setActivePublicKit({
              id: matched.id,
              ...(matched.data() as Omit<MediaKitData, 'id'>),
            });
            return;
          }
        } catch {
          // Unable to locate matching public kit
        }

        if (!cancelled) {
          setRouteNotFoundReason('kit');
          setRouteTargetLabel(kitParam);
          setRouteKitNotFound(true);
        }
      })().finally(() => {
        if (!cancelled) setLoadingRouteKit(false);
      });

      return () => {
        cancelled = true;
      };
    }

    if (targetDomain) {
      const showcaseDomainMatch = SHOWCASE_KITS.find(
        (k) => normalizeCustomDomain(k.customDomain) === targetDomain
      );
      if (showcaseDomainMatch) {
        setActivePublicKit(showcaseDomainMatch);
        return;
      }

      setLoadingRouteKit(true);
      setRouteKitNotFound(false);
      setRouteNotFoundReason(null);
      setRouteTargetLabel(targetDomain);

      (async () => {
        try {
          const domainQuery = query(
            collection(db, 'mediaKits'),
            where('customDomain', '==', targetDomain),
            where('isPublished', '==', true),
            limit(1)
          );
          const domainSnap = await getDocs(domainQuery);
          if (!cancelled && !domainSnap.empty) {
            const matched = domainSnap.docs[0];
            setActivePublicKit({
              id: matched.id,
              ...(matched.data() as Omit<MediaKitData, 'id'>),
            });
            return;
          }
        } catch {
          // Domain lookup failed or unpublished
        }

        if (!cancelled) {
          setRouteNotFoundReason('domain');
          setRouteTargetLabel(targetDomain);
          setRouteKitNotFound(true);
        }
      })().finally(() => {
        if (!cancelled) setLoadingRouteKit(false);
      });

      return () => {
        cancelled = true;
      };
    }
  }, []);

  const refreshUnreadInquiries = async (kitsList: MediaKitData[]) => {
    if (kitsList.length === 0) {
      setUnreadInquiriesCount(0);
      return;
    }
    try {
      const counts = await Promise.all(
        kitsList.slice(0, 5).map(async (k) => {
          const inqQ = query(
            collection(db, 'mediaKits', k.id, 'inquiries'),
            where('status', '==', 'new'),
            limit(20)
          );
          const inqSnap = await getDocs(inqQ);
          return inqSnap.size;
        })
      );
      setUnreadInquiriesCount(counts.reduce((sum, n) => sum + n, 0));
    } catch {
      // Keep count non-blocking if permissions or offline
    }
  };

  // Fetch user's profile & plan tier + saved media kits once authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setUserKits([]);
      setSelectedKitId(null);
      setUnreadInquiriesCount(0);
      setNotificationEmail('');
      setEmailAlertsEnabled(true);
      setHasUserProfileDoc(false);
      return;
    }

    const userPath = `users/${user.uid}`;
    getDoc(doc(db, 'users', user.uid))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfileData;
          if (data.planTier === 'free' || data.planTier === 'plus' || data.planTier === 'pro') {
            setActivePlan(data.planTier);
          }
          if (
            data.sponsorPlanTier === 'sponsor_free' ||
            data.sponsorPlanTier === 'sponsor_10' ||
            data.sponsorPlanTier === 'sponsor_20' ||
            data.sponsorPlanTier === 'sponsor_unlimited'
          ) {
            setSponsorPlan(data.sponsorPlanTier);
          }
          if (Array.isArray(data.unlockedCreatorIds)) {
            setUnlockedCreatorIds(
              data.unlockedCreatorIds
                .filter((id): id is string => typeof id === 'string' && VALID_DOC_ID_RE.test(id))
                .slice(0, 25)
            );
          }
          setNotificationEmail(data.notificationEmail || user.email || '');
          setEmailAlertsEnabled(data.emailAlertsEnabled !== false);
          setHasUserProfileDoc(true);
        } else {
          setNotificationEmail(user.email || '');
          setEmailAlertsEnabled(true);
          setHasUserProfileDoc(false);
        }
      })
      .catch((error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      });

    const kitsPath = 'mediaKits';
    const q = query(
      collection(db, kitsPath),
      where('ownerId', '==', user.uid),
      limit(20)
    );
    getDocs(q)
      .then(async (snap) => {
        const kits: MediaKitData[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MediaKitData, 'id'>),
        }));
        setUserKits(kits);
        setSelectedKitId((prev) =>
          prev && kits.some((k) => k.id === prev) ? prev : kits[0]?.id ?? null
        );
        await refreshUnreadInquiries(kits);
      })
      .catch((error) => {
        handleFirestoreError(error, OperationType.LIST, kitsPath);
      });
  }, [authReady, user]);

  // Fetch published & directory-listed community kits for the Sponsor Directory
  useEffect(() => {
    const path = 'mediaKits';
    const q = query(
      collection(db, path),
      where('isPublished', '==', true),
      where('listedInDirectory', '==', true),
      limit(24)
    );
    getDocs(q)
      .then((snap) => {
        const kits: MediaKitData[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MediaKitData, 'id'>),
        }));
        setPublicFirestoreKits(kits);
      })
      .catch(() => {
        // Directory smoothly falls back to curated channels if empty or offline
      });
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string } | null)?.code || '';
      const rawMsg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(
            redirectErr instanceof Error
              ? redirectErr.message
              : 'Unable to open Google Sign-In on this browser.'
          );
          return;
        }
      }
      if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
        setAuthError(
          `Add "${window.location.hostname}" under Firebase Console → Authentication → Settings → Authorized domains to sign in from this published URL.`
        );
      } else {
        setAuthError(rawMsg);
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignored
    }
    setActivePlan('free');
    setSponsorPlan('sponsor_free');
    setUnlockedCreatorIds([]);
    setUnreadInquiriesCount(0);
    // User stays on their current view/tab instead of being redirected to home
  };

  const handleSelectPlan = async (tier: PlanTier) => {
    if (tier !== 'free') {
      openCreatorCheckout(tier);
      return;
    }
    setActivePlan('free');
    if (!user) return;

    const path = `users/${user.uid}`;
    const cleanDisplayName = (user.displayName || 'Creator Account').trim().slice(0, 80);

    try {
      if (hasUserProfileDoc) {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanDisplayName,
          planTier: 'free',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          displayName: cleanDisplayName,
          planTier: 'free',
          sponsorPlanTier: sponsorPlan,
          unlockedCreatorIds: unlockedCreatorIds.slice(0, 25),
          notificationEmail: notificationEmail || user.email || '',
          emailAlertsEnabled,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setHasUserProfileDoc(true);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        hasUserProfileDoc ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    }
  };

  const handleSelectSponsorPlan = async (tier: SponsorPlanTier) => {
    if (tier !== 'sponsor_free') {
      openSponsorCheckout(tier);
      return;
    }
    setSponsorPlan('sponsor_free');
    if (!user) return;

    setSavingSponsorPlan(true);
    const path = `users/${user.uid}`;
    const cleanDisplayName = (user.displayName || 'Sponsor Account').trim().slice(0, 80);

    try {
      if (hasUserProfileDoc) {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanDisplayName,
          sponsorPlanTier: 'sponsor_free',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          displayName: cleanDisplayName,
          planTier: activePlan,
          sponsorPlanTier: 'sponsor_free',
          unlockedCreatorIds: unlockedCreatorIds.slice(0, 25),
          notificationEmail: notificationEmail || user.email || '',
          emailAlertsEnabled,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setHasUserProfileDoc(true);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        hasUserProfileDoc ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    } finally {
      setSavingSponsorPlan(false);
    }
  };

  const handleSaveAlertPreferences = async (email: string, enabled: boolean) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    setSavingAlerts(true);
    const cleanEmail = email.trim().slice(0, 120);
    setNotificationEmail(cleanEmail);
    setEmailAlertsEnabled(enabled);

    const path = `users/${user.uid}`;
    const cleanDisplayName = (user.displayName || 'Creator Account').trim().slice(0, 80);
    try {
      if (hasUserProfileDoc) {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanDisplayName,
          notificationEmail: cleanEmail,
          emailAlertsEnabled: enabled,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          displayName: cleanDisplayName,
          planTier: activePlan,
          sponsorPlanTier: sponsorPlan,
          unlockedCreatorIds: unlockedCreatorIds.slice(0, 25),
          notificationEmail: cleanEmail,
          emailAlertsEnabled: enabled,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setHasUserProfileDoc(true);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        hasUserProfileDoc ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    } finally {
      setSavingAlerts(false);
    }
  };

  const openCreatorCheckout = (tier: Exclude<PlanTier, 'free'>) => {
    const spec = PLAN_DETAILS[tier];
    setPendingCheckout({
      planKey: tier,
      side: 'Creator',
      name: spec.name,
      priceMonthly: spec.priceMonthly,
      summary: spec.summary,
    });
  };

  const openSponsorCheckout = (tier: Exclude<SponsorPlanTier, 'sponsor_free'>) => {
    const spec = SPONSOR_PLAN_DETAILS[tier];
    setPendingCheckout({
      planKey: tier,
      side: 'Sponsor',
      name: spec.name,
      priceMonthly: spec.priceMonthly,
      summary: spec.summary,
    });
  };

  const handlePaymentVerified = async (receipt: VerifiedPaystackReceipt) => {
    if (!user) return;
    const path = `users/${user.uid}`;
    const cleanDisplayName = (
      user.displayName || (receipt.side === 'Creator' ? 'Creator Account' : 'Sponsor Account')
    )
      .trim()
      .slice(0, 80);

    try {
      const userRef = doc(db, 'users', user.uid);
      if (!hasUserProfileDoc) {
        const existingSnap = await getDoc(userRef);
        if (!existingSnap.exists()) {
          await setDoc(userRef, {
            uid: user.uid,
            displayName: cleanDisplayName,
            planTier: 'free',
            sponsorPlanTier: 'sponsor_free',
            unlockedCreatorIds: [],
            notificationEmail: notificationEmail || user.email || '',
            emailAlertsEnabled,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setHasUserProfileDoc(true);
      }

      const batch = writeBatch(db);
      const paymentRef = doc(db, 'users', user.uid, 'payments', receipt.reference);
      batch.set(paymentRef, {
        uid: user.uid,
        reference: receipt.reference,
        planKey: receipt.planKey,
        side: receipt.side,
        tier: receipt.tier,
        amountSubunit: receipt.amountSubunit,
        currency: receipt.currency,
        status: 'success',
        createdAt: serverTimestamp(),
      });

      const userPatch: Record<string, unknown> = {
        displayName: cleanDisplayName,
        lastPaymentReference: receipt.reference,
        lastPaymentPlan: receipt.planKey,
        updatedAt: serverTimestamp(),
      };
      if (receipt.side === 'Creator') {
        userPatch.planTier = receipt.tier as PlanTier;
      } else {
        userPatch.sponsorPlanTier = receipt.tier as SponsorPlanTier;
      }
      batch.update(userRef, userPatch);
      await batch.commit();

      if (receipt.side === 'Creator') {
        setActivePlan(receipt.tier as PlanTier);
      } else {
        setSponsorPlan(receipt.tier as SponsorPlanTier);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleUnlockChannel = async (kit: MediaKitData): Promise<boolean> => {
    const spec = SPONSOR_PLAN_DETAILS[sponsorPlan];
    if (spec.maxUnlocks === null) return true;
    if (user && kit.ownerId === user.uid) return true;
    if (unlockedCreatorIds.includes(kit.id)) return true;
    if (!user) {
      await handleSignIn();
      return false;
    }
    if (unlockedCreatorIds.length >= spec.maxUnlocks) return false;
    if (!VALID_DOC_ID_RE.test(kit.id)) return false;

    const nextUnlocked = [...unlockedCreatorIds, kit.id].slice(0, 25);
    setUnlockedCreatorIds(nextUnlocked);

    const path = `users/${user.uid}`;
    const cleanDisplayName = (user.displayName || 'Sponsor Account').trim().slice(0, 80);
    try {
      if (hasUserProfileDoc) {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanDisplayName,
          unlockedCreatorIds: nextUnlocked,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          displayName: cleanDisplayName,
          planTier: activePlan,
          sponsorPlanTier: sponsorPlan,
          unlockedCreatorIds: nextUnlocked,
          notificationEmail: notificationEmail || user.email || '',
          emailAlertsEnabled,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setHasUserProfileDoc(true);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        hasUserProfileDoc ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    }
    return true;
  };

  const navigateToHomeSection = (sectionId?: string) => {
    setActivePublicKit(null);
    setActiveTabState('home');
    setLegalDocState(null);
    setHomeSection(sectionId || null);
    pushPath(sectionId ? SECTION_PATHS[sectionId] || '/' : '/');
    if (!sectionId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleApplyCalculatorToKit = (rates: SponsorRates, cpmRate: number) => {
    setAppliedRecently(true);
    setTimeout(() => setAppliedRecently(false), 2000);

    setTemplateToClone({
      id: `kit_${Date.now()}`,
      ownerId: user?.uid || 'guest',
      slug: 'my-channel-kit',
      channelName: 'Your Channel Name',
      channelHandle: '@yourchannel',
      niche: calcNiche,
      bio: `Verified ${calcNiche} creator averaging ${formatCompactNumber(calcAvgViews)} views per upload with ${calcEngagement.toFixed(1)}% audience engagement.`,
      avatarPreset: calcNiche === 'Design & Productivity' ? 'design' : 'tech',
      subscribers: Math.round(calcAvgViews * 2.4),
      avgViewsLast10: calcAvgViews,
      engagementRate: calcEngagement,
      topGeo: 'United States · UK · Canada',
      topGeoShare: calcGeoShare,
      audienceAge: '25 – 34 (64%)',
      cpmRate,
      rates,
      pastSponsors: [],
      isPublished: true,
      listedInDirectory: true,
      hideBranding: false,
      customDomain: '',
    });

    setActiveTab('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPublicView = (kit: MediaKitData) => {
    setActivePublicKit(kit);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClosePublicView = () => {
    setActivePublicKit(null);
    setRouteKitNotFound(false);
    setRouteNotFoundReason(null);
    setRouteTargetLabel('');
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has('kit')) {
      url.searchParams.delete('kit');
      changed = true;
    }
    if (url.searchParams.has('domain')) {
      url.searchParams.delete('domain');
      changed = true;
    }
    if (changed) {
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleTestCustomDomain = async (rawDomain: string) => {
    const cleanDomain = normalizeCustomDomain(rawDomain);
    if (!cleanDomain) return;

    const url = new URL(window.location.href);
    url.searchParams.delete('kit');
    url.searchParams.set('domain', cleanDomain);
    window.history.replaceState({}, '', url.toString());

    const showcaseDomainMatch = SHOWCASE_KITS.find(
      (k) => normalizeCustomDomain(k.customDomain) === cleanDomain
    );
    if (showcaseDomainMatch) {
      setRouteKitNotFound(false);
      setRouteNotFoundReason(null);
      setActivePublicKit(showcaseDomainMatch);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setLoadingRouteKit(true);
    setRouteKitNotFound(false);
    setRouteNotFoundReason(null);
    setRouteTargetLabel(cleanDomain);

    try {
      const domainQuery = query(
        collection(db, 'mediaKits'),
        where('customDomain', '==', cleanDomain),
        where('isPublished', '==', true),
        limit(1)
      );
      const domainSnap = await getDocs(domainQuery);
      if (!domainSnap.empty) {
        const matched = domainSnap.docs[0];
        setActivePublicKit({
          id: matched.id,
          ...(matched.data() as Omit<MediaKitData, 'id'>),
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    } catch {
      // Fall through to unmapped notice
    } finally {
      setLoadingRouteKit(false);
    }

    setRouteNotFoundReason('domain');
    setRouteTargetLabel(cleanDomain);
    setRouteKitNotFound(true);
  };

  const handleKitSaved = (savedKit: MediaKitData) => {
    setUserKits((prev) => {
      const exists = prev.some((k) => k.id === savedKit.id);
      return exists ? prev.map((k) => (k.id === savedKit.id ? savedKit : k)) : [savedKit, ...prev];
    });
    setSelectedKitId(savedKit.id);
    setPublicFirestoreKits((prev) => {
      const without = prev.filter((k) => k.id !== savedKit.id);
      if (savedKit.isPublished && savedKit.listedInDirectory) {
        return [savedKit, ...without];
      }
      return without;
    });
  };

  const handleKitDeleted = (deletedId: string) => {
    const nextUserKits = userKits.filter((k) => k.id !== deletedId);
    setUserKits(nextUserKits);
    setSelectedKitId(nextUserKits[0]?.id ?? null);
    setPublicFirestoreKits((prev) => prev.filter((k) => k.id !== deletedId));
    void refreshUnreadInquiries(nextUserKits);
  };

  if (loadingRouteKit) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full space-y-4">
          <div className="h-8 w-48 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse mx-auto" />
          <div className="h-48 w-full bg-zinc-200 dark:bg-zinc-800 rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (routeKitNotFound && !activePublicKit) {
    const isDomainMiss = routeNotFoundReason === 'domain';
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center space-y-4">
          <SponsorKitBrand size="sm" />
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
            {isDomainMiss ? 'Custom Domain Not Mapped Yet' : 'Media Kit Not Found or Private'}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {isDomainMiss
              ? `No published SponsorKit media kit currently matches ${routeTargetLabel || 'this domain'}. Save and publish this custom domain inside Creator Studio first.`
              : 'This creator media kit may have been unpublished, deleted, or the link has a typo.'}
          </p>
          <button
            type="button"
            onClick={handleClosePublicView}
            className="w-full min-h-[44px] px-5 py-2.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
          >
            Browse SponsorKit Marketplace
          </button>
        </div>
      </div>
    );
  }

  if (activePublicKit) {
    return (
      <Suspense fallback={<LazyViewFallback />}>
        <PublicMediaKitView
          kit={activePublicKit}
          onBack={handleClosePublicView}
          onGoHome={() => {
            handleClosePublicView();
            navigateToHomeSection();
          }}
          onCloneToStudio={(sample) => {
            setTemplateToClone(sample);
            handleClosePublicView();
            setActiveTab('studio');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </Suspense>
    );
  }

  const directoryChannels = [
    ...publicFirestoreKits,
    ...SHOWCASE_KITS.filter(
      (sample) => !publicFirestoreKits.some((real) => real.slug === sample.slug)
    ),
  ];

  const featuredChannels = directoryChannels.slice(0, 2);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors flex flex-col">
      {showWelcome && (
        <WelcomeSlideshow onSignIn={handleSignIn} onClose={() => setShowWelcome(false)} />
      )}
      {/* Top Bar Contract: Static on mobile (<=15% sticky budget), 3-zone sticky bar on desktop */}
      <header className="no-print border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-sm relative md:sticky md:top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Signature lightning-bolt + floating dollar mark & wordmark */}
          <button
            type="button"
            onClick={() => navigateToHomeSection()}
            aria-label="Go to SponsorKit main page"
            className="group inline-flex items-center whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
          >
            <SponsorKitBrand size="md" />
          </button>

          {/* Zone 2: Clean single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            <button
              type="button"
              onClick={() => navigateToHomeSection()}
              className={`hover:text-zinc-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home'
                  ? 'text-zinc-950 dark:text-white font-semibold underline underline-offset-4 decoration-2'
                  : ''
              }`}
              aria-current={activeTab === 'home' ? 'page' : undefined}
            >
              For Creators
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('sponsors');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-zinc-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'sponsors'
                  ? 'text-rose-600 dark:text-rose-400 font-semibold underline underline-offset-4 decoration-2'
                  : ''
              }`}
              aria-current={activeTab === 'sponsors' ? 'page' : undefined}
            >
              For Sponsors
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('campaigns');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-zinc-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'campaigns'
                  ? 'text-rose-600 dark:text-rose-400 font-semibold underline underline-offset-4 decoration-2'
                  : ''
              }`}
              aria-current={activeTab === 'campaigns' ? 'page' : undefined}
            >
              Campaigns
            </button>
            <button
              type="button"
              onClick={() => navigateToHomeSection('calculator')}
              className="hover:text-zinc-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Calculator
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('library');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-zinc-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'library'
                  ? 'text-rose-600 dark:text-rose-400 font-semibold underline underline-offset-4 decoration-2'
                  : ''
              }`}
              aria-current={activeTab === 'library' ? 'page' : undefined}
            >
              <span className="inline-flex items-center gap-1.5">
                Animation Library
                <span className="text-[10px] font-semibold leading-none px-1.5 py-0.5 rounded-full bg-rose-600 text-white">
                  New
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigateToHomeSection('pricing')}
              className="hover:text-zinc-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pricing
            </button>
          </nav>

          {/* Zone 3: Single Top-Right Three-Dash Menu Trigger */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open workspace menu"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Top-Right Menu Drawer */}
      <MenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        user={user}
        activePlan={activePlan}
        sponsorPlan={sponsorPlan}
        unlockedCount={unlockedCreatorIds.length}
        kitCount={userKits.length}
        unreadInquiriesCount={unreadInquiriesCount}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {/* VIEW 1: Streamlined Front Page */}
        {activeTab === 'home' && (
          <>
            {/* Hero Split Section */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-8 sm:pt-14 sm:pb-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                {/* Left Copy, Portal Switcher & Primary CTA */}
                <div className="lg:col-span-6 flex flex-col justify-between py-1 sm:py-2">
                  <div>
                    {/* Segmented Portal Entry Switcher */}
                    <div className="inline-flex max-w-full items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 mb-5 sm:mb-6">
                      <button
                        type="button"
                        onClick={() => setActiveTab('home')}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm whitespace-nowrap cursor-pointer"
                      >
                        <AnimatedPlaySignalIcon className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>For Creators</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('sponsors');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <AnimatedGlobeIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="sm:hidden">{`Sponsors (${directoryChannels.length})`}</span>
                        <span className="hidden sm:inline">{`For Sponsors (${directoryChannels.length} Channels)`}</span>
                      </button>
                    </div>

                    <h1 className="text-[clamp(2rem,4vw,3.75rem)] font-semibold tracking-tight leading-[1.08] text-zinc-900 dark:text-zinc-50 text-balance">
                      Where YouTubers publish live rate cards and sponsors book them.
                    </h1>

                    <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-300 mt-4 sm:mt-5 max-w-xl leading-relaxed">
                      Creators calculate sponsorship rates from their last 10 uploads and verify channel ownership. Brands browse vetted channels or post campaign briefs to book directly.
                    </p>

                    {authError && (
                      <p className="text-xs text-rose-600 dark:text-rose-400 mt-3">
                        {authError}
                      </p>
                    )}
                  </div>

                  <div className="pt-6 sm:pt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('studio');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="group inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3.5 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>Create Your Media Kit</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('campaigns');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="min-h-[44px] inline-flex items-center justify-center text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      View Open Brand Campaigns
                    </button>
                  </div>
                </div>

                {/* Right Editorial Creator Earnings Slideshow */}
                <div className="lg:col-span-6">
                  <CreatorHeroSlideshow />
                </div>
              </div>

              {/* Outcome & Verification Metrics Strip (no duplicate pricing) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 mt-8 sm:mt-12 pt-6 sm:pt-8 border-t border-zinc-200 dark:border-zinc-800">
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                    Last-10-Video CPM
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
                    Auto-Synced
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Pulled from your live YouTube feed
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                    Studio Proof Gallery
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
                    Up to <CountUp value={3} /> Tabs
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Geo, Age &amp; Reach screenshots
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                    Deal Commission
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
                    <CountUp value={0} suffix="%" /> Fee
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Creators keep 100% of deal payouts
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                    Sponsor Catalog
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
                    <CountUp value={directoryChannels.length} /> Live
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Vetted channels &amp; verified owners
                  </p>
                </div>
              </div>
            </section>

            {/* Skill thumbnail marquee */}
            <div className="marquee marquee-mask overflow-hidden border-t border-zinc-200 dark:border-zinc-800 py-5" aria-hidden="true">
              <div className="marquee-track gap-4 pr-4">
                {[...ANIMATION_SKILLS.slice(0, 12), ...ANIMATION_SKILLS.slice(0, 12)].map((skill, i) => (
                  <img
                    key={`${skill.id}-${i}`}
                    src={skill.thumbnail}
                    alt=""
                    loading="lazy"
                    className="h-20 sm:h-24 aspect-video object-cover rounded-xl saturate-[0.9] ring-1 ring-black/10 shrink-0"
                  />
                ))}
              </div>
            </div>

            {/* Interactive Rate Calculator */}
            <Reveal>
            <RateCalculator
              avgViewsLast10={calcAvgViews}
              niche={calcNiche}
              engagementRate={calcEngagement}
              topGeoShare={calcGeoShare}
              onChange={(patch) => {
                if (patch.avgViewsLast10 !== undefined) setCalcAvgViews(patch.avgViewsLast10);
                if (patch.niche !== undefined) setCalcNiche(patch.niche);
                if (patch.engagementRate !== undefined) setCalcEngagement(patch.engagementRate);
                if (patch.topGeoShare !== undefined) setCalcGeoShare(patch.topGeoShare);
              }}
              onApplyToKit={handleApplyCalculatorToKit}
              appliedRecently={appliedRecently}
            />
            </Reveal>

            {/* Featured Sponsor Directory Preview */}
            <Reveal as="section">
            <section
              id="showcase"
              className="py-12 sm:py-16 border-t border-zinc-200 dark:border-zinc-800"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-2">
                      <AnimatedBarsIcon className="w-4 h-4" />
                      <span>02. Sponsor Discovery Preview</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                      How sponsors discover and book your channel
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('sponsors');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap w-full sm:w-auto self-start md:self-auto cursor-pointer"
                  >
                    <span className="sm:hidden">Explore All {directoryChannels.length} Channels</span>
                    <span className="hidden sm:inline">Explore All {directoryChannels.length} Channels in Sponsor Directory</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {featuredChannels.map((kit) => {
                    const sponsorSpec = SPONSOR_PLAN_DETAILS[sponsorPlan];
                    const isUnlocked =
                      sponsorSpec.maxUnlocks === null ||
                      Boolean(user && kit.ownerId === user.uid) ||
                      unlockedCreatorIds.includes(kit.id);
                    const remaining =
                      sponsorSpec.maxUnlocks === null
                        ? Infinity
                        : Math.max(0, sponsorSpec.maxUnlocks - unlockedCreatorIds.length);
                    return (
                      <div
                        key={kit.id}
                        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 flex flex-col justify-between gap-6"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <img
                              src={getKitAvatarSrc(kit)}
                              alt={kit.channelName}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                            />
                            <div>
                              <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                <span>{kit.channelHandle}</span>
                                <span aria-hidden="true">·</span>
                                <span>{kit.niche}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                                  {kit.channelName}
                                </h3>
                                <AnimatedShieldVerifyIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                              </div>
                            </div>
                          </div>
                        </div>

                        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          {kit.bio}
                        </p>

                        <div className="grid grid-cols-3 gap-4 py-4 border-y border-zinc-100 dark:border-zinc-800">
                          <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">Avg Views</p>
                            <p className="font-mono-tabular text-base font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                              {formatCompactNumber(kit.avgViewsLast10)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">60s Integration</p>
                            <p className="font-mono-tabular text-base font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                              {isUnlocked ? formatUsd(kit.rates.integration60s) : 'Locked'}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">Dedicated</p>
                            <p className="font-mono-tabular text-base font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                              {isUnlocked ? formatUsd(kit.rates.dedicatedVideo) : 'Locked'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                          <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {kit.customDomain ? kit.customDomain : `sponsorkit/${kit.slug}`}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              if (isUnlocked) {
                                handleOpenPublicView(kit);
                                return;
                              }
                              if (!user) {
                                await handleSignIn();
                                return;
                              }
                              if (remaining > 0) {
                                const ok = await handleUnlockChannel(kit);
                                if (ok) handleOpenPublicView(kit);
                                return;
                              }
                              setPricingTab('sponsors');
                              document.getElementById('pricing')?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            }}
                            className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {isUnlocked ? (
                              <>
                                <span>View &amp; Book</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </>
                            ) : !user ? (
                              <>
                                <LockOpen className="w-3.5 h-3.5" />
                                <span>Sign In to Unlock Free</span>
                              </>
                            ) : remaining > 0 ? (
                              <>
                                <LockOpen className="w-3.5 h-3.5" />
                                <span>Unlock ({remaining} free)</span>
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
                    );
                  })}
                </div>
              </div>
            </section>
            </Reveal>

            {/* Daily Skill Drop */}
            <Reveal>
            <Suspense fallback={null}>
              <DailySkillDrop
                variant="home"
                isSignedIn={Boolean(user)}
                onSignIn={handleSignIn}
                onOpenLibrary={() => {
                  setActiveTab('library');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenPricing={() => navigateToHomeSection('pricing')}
              />
            </Suspense>
            </Reveal>

            {/* Animation Skill Library Teaser */}
            <Reveal>
            <Suspense fallback={null}>
              <AnimationLibraryTeaser
                onOpenLibrary={() => {
                  setActiveTab('library');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </Suspense>
            </Reveal>

            {/* Dual-Sided Pricing Section: Creator Plans ($0/$5/$10) & Sponsor Plans ($0/$9/$19/$29) */}
            <Reveal as="section">
            <section
              id="pricing"
              className="py-12 sm:py-16 border-t border-zinc-200 dark:border-zinc-800"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6">
                <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
                  <div className="inline-flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-2">
                    <AnimatedCrownIcon className="w-4 h-4" />
                    <span>05. Transparent Creator &amp; Sponsor Pricing</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                    {pricingTab === 'creators'
                      ? 'Creators start free at $0, or scale at $5 and $10/month.'
                      : 'Sponsors unlock 1 creator free, or 10, 20, or unlimited creators.'}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2">
                    {pricingTab === 'creators'
                      ? 'Built for growing YouTubers to start free, with affordable $5 and $10 tiers as sponsorship revenue grows.'
                      : 'Brands pay per unlock tier to inspect creator rate cards, view verified YouTube Studio screenshots, and post campaign briefs.'}
                  </p>

                  <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto max-w-md sm:max-w-none mx-auto items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 mt-6">
                    <button
                      type="button"
                      onClick={() => setPricingTab('creators')}
                      className={`min-h-[42px] px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        pricingTab === 'creators'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span className="sm:hidden">Creators ($0–$10)</span>
                      <span className="hidden sm:inline">For Creators ($0 / $5 / $10)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPricingTab('sponsors')}
                      className={`min-h-[42px] px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        pricingTab === 'sponsors'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span className="sm:hidden">Sponsors ($0–$29)</span>
                      <span className="hidden sm:inline">For Sponsors (1 / 10 / 20 / Unlimited)</span>
                    </button>
                  </div>
                </div>

                {pricingTab === 'creators' ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                    {ORDERED_PLANS.map((tier) => {
                      const spec = PLAN_DETAILS[tier];
                      const isFeatured = tier === 'plus';
                      const isDarkCard = tier === 'pro';
                      const isCurrent = activePlan === tier;

                      return (
                        <div
                          key={tier}
                          className={`rounded-2xl p-7 border flex flex-col justify-between ${
                            isDarkCard
                              ? 'bg-zinc-900 text-white border-zinc-800'
                              : isFeatured
                                ? 'bg-white dark:bg-zinc-900 border-rose-500 ring-1 ring-rose-500/20'
                                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-xs font-medium ${
                                  isDarkCard
                                    ? 'text-rose-400'
                                    : isFeatured
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                {spec.audience}
                              </p>
                              {isCurrent && (
                                <span className="text-xs font-medium text-emerald-500">
                                  Active
                                </span>
                              )}
                            </div>

                            <h3
                              className={`text-lg font-semibold mt-1 ${
                                isDarkCard ? 'text-white' : 'text-zinc-900 dark:text-zinc-50'
                              }`}
                            >
                              {spec.name}
                            </h3>

                            <div className="flex items-baseline gap-1.5 mt-3">
                              <span
                                className={`font-mono-tabular text-4xl font-semibold ${
                                  isDarkCard ? 'text-white' : 'text-zinc-900 dark:text-zinc-50'
                                }`}
                              >
                                ${spec.priceMonthly}
                              </span>
                              <span
                                className={`text-xs ${
                                  isDarkCard ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                / month
                              </span>
                            </div>

                            <p
                              className={`text-xs mt-3 leading-relaxed ${
                                isDarkCard ? 'text-zinc-300' : 'text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              {spec.summary}
                            </p>

                            <div
                              className={`mt-6 pt-5 border-t space-y-2.5 text-xs ${
                                isDarkCard
                                  ? 'border-zinc-800 text-zinc-200'
                                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              <div className="flex justify-between gap-2">
                                <span className={isDarkCard ? 'text-zinc-400' : 'text-zinc-500'}>
                                  Media Kits
                                </span>
                                <span className="font-mono-tabular font-medium">
                                  {spec.kitLimitLabel}
                                </span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span className={isDarkCard ? 'text-zinc-400' : 'text-zinc-500'}>
                                  Branding
                                </span>
                                <span className="font-medium">{spec.brandingLabel}</span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span className={isDarkCard ? 'text-zinc-400' : 'text-zinc-500'}>
                                  Rate Card PDF
                                </span>
                                <span className="font-medium">{spec.pdfLabel}</span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span className={isDarkCard ? 'text-zinc-400' : 'text-zinc-500'}>
                                  URL Routing
                                </span>
                                <span className="font-medium">{spec.domainLabel}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={async () => {
                              if (tier === 'free') {
                                await handleSelectPlan('free');
                                setActiveTab('studio');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              } else {
                                openCreatorCheckout(tier);
                              }
                            }}
                            className={`mt-7 w-full py-3 px-4 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                              isFeatured || isDarkCard
                                ? 'bg-rose-600 text-white hover:bg-rose-500'
                                : 'border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 hover:border-zinc-500'
                            }`}
                          >
                            {tier === 'free'
                              ? 'Start Free ($0/mo)'
                              : `Choose ${spec.name} ($${spec.priceMonthly}/mo)`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
                    {ORDERED_SPONSOR_PLANS.map((tier) => {
                      const spec = SPONSOR_PLAN_DETAILS[tier];
                      const isFeatured = tier === 'sponsor_20';
                      const isDarkCard = tier === 'sponsor_unlimited';
                      const isCurrent = sponsorPlan === tier;

                      return (
                        <div
                          key={tier}
                          className={`rounded-2xl p-6 border flex flex-col justify-between ${
                            isDarkCard
                              ? 'bg-zinc-900 text-white border-zinc-800'
                              : isFeatured
                                ? 'bg-white dark:bg-zinc-900 border-rose-500 ring-1 ring-rose-500/20'
                                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-xs font-medium ${
                                  isDarkCard
                                    ? 'text-rose-400'
                                    : isFeatured
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                {spec.audience}
                              </p>
                              {isCurrent && (
                                <span className="text-xs font-medium text-emerald-500">
                                  Active
                                </span>
                              )}
                            </div>

                            <h3
                              className={`text-lg font-semibold mt-1 ${
                                isDarkCard ? 'text-white' : 'text-zinc-900 dark:text-zinc-50'
                              }`}
                            >
                              {spec.name}
                            </h3>

                            <div className="flex items-baseline gap-1.5 mt-3">
                              <span
                                className={`font-mono-tabular text-4xl font-semibold ${
                                  isDarkCard ? 'text-white' : 'text-zinc-900 dark:text-zinc-50'
                                }`}
                              >
                                ${spec.priceMonthly}
                              </span>
                              <span
                                className={`text-xs ${
                                  isDarkCard ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                / month
                              </span>
                            </div>

                            <p
                              className={`text-xs mt-3 leading-relaxed ${
                                isDarkCard ? 'text-zinc-300' : 'text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              {spec.summary}
                            </p>

                            <div
                              className={`mt-6 pt-5 border-t space-y-2.5 text-xs ${
                                isDarkCard
                                  ? 'border-zinc-800 text-zinc-200'
                                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              <div className="flex justify-between gap-2">
                                <span className={isDarkCard ? 'text-zinc-400' : 'text-zinc-500'}>
                                  Creators
                                </span>
                                <span className="font-mono-tabular font-semibold">
                                  {spec.unlockLimitLabel}
                                </span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span className={isDarkCard ? 'text-zinc-400' : 'text-zinc-500'}>
                                  Analytics
                                </span>
                                <span className="font-medium">{spec.analyticsLabel}</span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span className={isDarkCard ? 'text-zinc-400' : 'text-zinc-500'}>
                                  Comparison
                                </span>
                                <span className="font-medium">{spec.compareLabel}</span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span className={isDarkCard ? 'text-zinc-400' : 'text-zinc-500'}>
                                  Direct Briefs
                                </span>
                                <span className="font-medium">{spec.briefsLabel}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={async () => {
                              if (tier === 'sponsor_free') {
                                await handleSelectSponsorPlan('sponsor_free');
                                setActiveTab('sponsors');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              } else {
                                openSponsorCheckout(tier);
                              }
                            }}
                            className={`mt-7 w-full py-3 px-4 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                              isFeatured || isDarkCard
                                ? 'bg-rose-600 text-white hover:bg-rose-500'
                                : 'border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 hover:border-zinc-500'
                            }`}
                          >
                            {tier === 'sponsor_free'
                              ? 'Start Trial ($0 · 1 Creator)'
                              : `Choose ${spec.name} ($${spec.priceMonthly}/mo)`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
            </Reveal>
          </>
        )}

        {/* VIEW: Animation Skill Library */}
        {activeTab === 'library' && (
          <Suspense fallback={<LazyViewFallback />}>
            <AnimationLibrary
              isSignedIn={Boolean(user)}
              onSignIn={handleSignIn}
              onOpenPricing={() => {
                setPricingTab('creators');
                navigateToHomeSection('pricing');
              }}
            />
          </Suspense>
        )}

        {/* VIEW 2: For Sponsors — Channel Discovery & Comparison Directory */}
        {activeTab === 'sponsors' && (
          <Suspense fallback={<LazyViewFallback />}>
            <SponsorDirectory
              channels={directoryChannels}
              sponsorPlan={sponsorPlan}
              unlockedCreatorIds={unlockedCreatorIds}
              currentUserId={user?.uid}
              savingSponsorPlan={savingSponsorPlan}
              onSelectChannel={handleOpenPublicView}
              onUnlockChannel={handleUnlockChannel}
              onSelectSponsorPlan={handleSelectSponsorPlan}
              onRequestPaidSponsorPlan={openSponsorCheckout}
              onRequireSignIn={handleSignIn}
              onSwitchToCreatorPortal={() => {
                setActiveTab('studio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenCampaignBoard={() => {
                setActiveTab('campaigns');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </Suspense>
        )}

        {/* VIEW 3: Reverse Marketplace — Sponsor Campaign Board */}
        {activeTab === 'campaigns' && (
          <Suspense fallback={<LazyViewFallback />}>
            <CampaignBoard
              user={user}
              authReady={authReady}
              userKits={userKits}
              sponsorPlan={sponsorPlan}
              onSignIn={handleSignIn}
              onOpenStudio={() => {
                setActiveTab('studio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenKitPreview={handleOpenPublicView}
              onRequestPaidSponsorPlan={openSponsorCheckout}
            />
          </Suspense>
        )}

        {/* VIEW 4 & 5: Creator Studio / Sponsor Inbox Tab */}
        {(activeTab === 'studio' || activeTab === 'inbox') && (
          <Suspense fallback={<LazyViewFallback />}>
            <CreatorStudio
              user={user}
              authReady={authReady}
              userKits={userKits}
              selectedKitId={selectedKitId}
              onSelectKitId={setSelectedKitId}
              onSignIn={handleSignIn}
              onOpenPublicView={handleOpenPublicView}
              initialTemplate={templateToClone}
              onConsumeTemplate={() => setTemplateToClone(null)}
              onKitSaved={handleKitSaved}
              onKitDeleted={handleKitDeleted}
              onRefreshUnreadCount={() => void refreshUnreadInquiries(userKits)}
              initialTab={activeTab === 'inbox' ? 'inquiries' : 'editor'}
              activePlan={activePlan}
              unreadInquiriesCount={unreadInquiriesCount}
              onOpenProfile={() => {
                setActiveTab('profile');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onRequestUpgradePlan={openCreatorCheckout}
              onTestCustomDomain={handleTestCustomDomain}
            />
          </Suspense>
        )}

        {/* VIEW 6: Profile & Alerts Tab */}
        {activeTab === 'profile' && (
          <Suspense fallback={<LazyViewFallback />}>
            <ProfileAndPlanView
              user={user}
              activePlan={activePlan}
              sponsorPlan={sponsorPlan}
              unlockedCreatorIds={unlockedCreatorIds}
              userKits={userKits}
              notificationEmail={notificationEmail}
              emailAlertsEnabled={emailAlertsEnabled}
              savingAlerts={savingAlerts}
              onSaveAlertPreferences={handleSaveAlertPreferences}
              onSignIn={handleSignIn}
              onOpenStudio={() => {
                setActiveTab('studio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenSponsors={() => {
                setActiveTab('sponsors');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenPricing={(side) => {
                setPricingTab(side);
                navigateToHomeSection('pricing');
              }}
            />
          </Suspense>
        )}
      </main>

      {/* Quiet Editorial Footer with Legal & Merchant Compliance Links */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 pt-10 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-zinc-600 dark:text-zinc-300 text-center md:text-left">
          <button
            type="button"
            onClick={() => navigateToHomeSection()}
            className="group inline-flex flex-wrap items-center justify-center gap-2.5 cursor-pointer"
          >
            <SponsorKitBrand size="sm" />
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>Creators &amp; Sponsors Marketplace for YouTube</span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('campaigns');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="py-1.5 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Campaigns
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('library');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="py-1.5 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Animation Library
            </button>
            <button
              type="button"
              onClick={() => setShowWelcome(true)}
              className="py-1.5 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              See how it works
            </button>
            <button
              type="button"
              onClick={() => openLegalDoc('terms')}
              className="py-1.5 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => openLegalDoc('privacy')}
              className="py-1.5 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => openLegalDoc('refunds')}
              className="py-1.5 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Refunds
            </button>
            <button
              type="button"
              onClick={() => openLegalDoc('contact')}
              className="py-1.5 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Support (support@sponsorkit.app)
            </button>
          </div>
        </div>
      </footer>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        unreadInquiriesCount={unreadInquiriesCount}
      />

      {pendingCheckout && (
        <Suspense fallback={null}>
          <CheckoutPendingModal
            plan={pendingCheckout}
            user={user}
            currentPlanKey={pendingCheckout?.side === 'Creator' ? activePlan : sponsorPlan}
            onSignIn={handleSignIn}
            onPaymentVerified={handlePaymentVerified}
            onClose={() => setPendingCheckout(null)}
          />
        </Suspense>
      )}

      {legalDoc && (
        <Suspense fallback={null}>
          <LegalModal
            docType={legalDoc}
            onSelectDoc={openLegalDoc}
            onClose={closeLegalDoc}
          />
        </Suspense>
      )}
    </div>
  );
}
