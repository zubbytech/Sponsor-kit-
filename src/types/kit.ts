export type ChannelNiche =
  | 'Tech & Software'
  | 'Personal Finance'
  | 'Design & Productivity'
  | 'Gaming & Esports'
  | 'Education & Science'
  | 'Lifestyle & Vlog';

export type AvatarPreset = 'tech' | 'design' | 'studio';

export type PackageType =
  | '60s Integration'
  | 'Dedicated Video'
  | 'Shorts Bundle'
  | 'Newsletter + Link';

export type InquiryStatus = 'new' | 'replied' | 'booked' | 'archived';

export type PlanTier = 'free' | 'plus' | 'pro';

export type SponsorPlanTier =
  | 'sponsor_free'
  | 'sponsor_10'
  | 'sponsor_20'
  | 'sponsor_unlimited';

export type CampaignStatus = 'open' | 'paused' | 'closed';
export type ApplicationStatus = 'pending' | 'shortlisted' | 'declined';

export interface PlanSpec {
  id: PlanTier;
  name: string;
  priceMonthly: number;
  audience: string;
  summary: string;
  kitLimitLabel: string;
  maxKits: number | null;
  brandingLabel: string;
  pdfLabel: string;
  domainLabel: string;
}

export interface SponsorPlanSpec {
  id: SponsorPlanTier;
  name: string;
  priceMonthly: number;
  audience: string;
  summary: string;
  unlockLimitLabel: string;
  maxUnlocks: number | null;
  analyticsLabel: string;
  compareLabel: string;
  briefsLabel: string;
}

export const SPONSOR_PLAN_DETAILS: Record<SponsorPlanTier, SponsorPlanSpec> = {
  sponsor_free: {
    id: 'sponsor_free',
    name: 'Sponsor Trial',
    priceMonthly: 0,
    audience: 'For first-time brand tests',
    summary: 'Browse the channel directory and unlock 1 creator full rate card, Studio analytics proof, and booking form.',
    unlockLimitLabel: '1 Creator Unlock',
    maxUnlocks: 1,
    analyticsLabel: 'Full Studio Proof (1 kit)',
    compareLabel: 'Filter & Search Preview',
    briefsLabel: '1 Creator Brief',
  },
  sponsor_10: {
    id: 'sponsor_10',
    name: 'Scout 10',
    priceMonthly: 9,
    audience: 'For indie & SaaS sponsors',
    summary: 'Unlock up to 10 verified creator media kits per cycle with full rate cards and unedited Studio screenshots.',
    unlockLimitLabel: '10 Creator Unlocks',
    maxUnlocks: 10,
    analyticsLabel: 'Full Studio Screenshots',
    compareLabel: '3-Channel Comparison',
    briefsLabel: 'Up to 10 Creator Briefs',
  },
  sponsor_20: {
    id: 'sponsor_20',
    name: 'Growth 20',
    priceMonthly: 19,
    audience: 'For active marketing teams',
    summary: 'Unlock up to 20 creator channels across any niche, post open campaign briefs, and receive creator pitches.',
    unlockLimitLabel: '20 Creator Unlocks',
    maxUnlocks: 20,
    analyticsLabel: 'Full Studio Screenshots',
    compareLabel: '3-Channel Comparison',
    briefsLabel: 'Post Campaign Briefs',
  },
  sponsor_unlimited: {
    id: 'sponsor_unlimited',
    name: 'Brand Unlimited',
    priceMonthly: 29,
    audience: 'For agencies & scale brands',
    summary: 'Instant unlimited access to every verified creator rate card, Studio proof gallery, and unlimited campaign briefs.',
    unlockLimitLabel: 'Unlimited Creators',
    maxUnlocks: null,
    analyticsLabel: 'All Studio Screenshots',
    compareLabel: 'Unlimited Comparisons',
    briefsLabel: 'Unlimited Briefs & Pitches',
  },
};

export const ORDERED_SPONSOR_PLANS: SponsorPlanTier[] = [
  'sponsor_free',
  'sponsor_10',
  'sponsor_20',
  'sponsor_unlimited',
];

export const PLAN_DETAILS: Record<PlanTier, PlanSpec> = {
  free: {
    id: 'free',
    name: 'Starter',
    priceMonthly: 0,
    audience: 'For emerging YouTube creators',
    summary: 'Everything needed to calculate fair brand deal quotes and share your first live media kit.',
    kitLimitLabel: '1 Live Media Kit',
    maxKits: 1,
    brandingLabel: 'SponsorKit Footer Link',
    pdfLabel: 'Standard Browser Print',
    domainLabel: 'Custom Domain (Free Beta)',
  },
  plus: {
    id: 'plus',
    name: 'Creator Plus',
    priceMonthly: 5,
    audience: 'For active mid-tier channels',
    summary: 'Remove SponsorKit branding, export crisp white-label PDF rate sheets, and run up to 5 niche pitch kits.',
    kitLimitLabel: 'Up to 5 Media Kits',
    maxKits: 5,
    brandingLabel: 'SponsorKit Attribution Removed',
    pdfLabel: 'White-Label PDF Export',
    domainLabel: 'Custom Domain (Free Beta)',
  },
  pro: {
    id: 'pro',
    name: 'Creator Pro',
    priceMonthly: 10,
    audience: 'For full-time creators & talent teams',
    summary: 'Unlimited media kits, custom domain mapping, priority sponsor inbox pipeline, and multi-channel presets.',
    kitLimitLabel: 'Unlimited Media Kits',
    maxKits: null,
    brandingLabel: 'Full White-Label Experience',
    pdfLabel: 'White-Label PDF Export',
    domainLabel: 'Custom Domain Mapping',
  },
};

export type PaidPlanKey =
  | 'plus'
  | 'pro'
  | 'sponsor_10'
  | 'sponsor_20'
  | 'sponsor_unlimited';

export interface PaymentReceiptData {
  id?: string;
  uid: string;
  reference: string;
  planKey: PaidPlanKey;
  side: 'Creator' | 'Sponsor';
  tier: string;
  amountSubunit: number;
  currency: 'USD' | 'NGN';
  status: 'success';
  createdAt?: unknown;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  planTier: PlanTier;
  sponsorPlanTier?: SponsorPlanTier;
  unlockedCreatorIds?: string[];
  notificationEmail?: string;
  emailAlertsEnabled?: boolean;
  lastPaymentReference?: string;
  lastPaymentPlan?: PaidPlanKey | string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SponsorRates {
  integration60s: number;
  dedicatedVideo: number;
  shortsPack: number;
  pinnedLink: number;
}

export interface PastSponsor {
  brandName: string;
  campaignType: string;
  viewsDelivered: number;
  videoUrl?: string;
  thumbnailPreset?: 'desk' | 'software' | 'studio';
}

export interface RecentVideoItem {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  videoUrl: string;
  views: number;
  publishedAt?: string;
}

export interface MediaKitData {
  id: string;
  ownerId: string;
  slug: string;
  channelName: string;
  channelHandle: string;
  niche: ChannelNiche;
  bio: string;
  avatarPreset: AvatarPreset;
  avatarUrl?: string;
  subscribers: number;
  avgViewsLast10: number;
  engagementRate: number;
  topGeo: string;
  topGeoShare: number;
  audienceAge: string;
  cpmRate: number;
  rates: SponsorRates;
  pastSponsors: PastSponsor[];
  recentVideos?: RecentVideoItem[];
  isVerifiedOwner?: boolean;
  verificationCode?: string;
  isPublished: boolean;
  listedInDirectory: boolean;
  hideBranding: boolean;
  customDomain: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcaseSample?: boolean;
}

export interface SponsorInquiryData {
  id: string;
  kitId: string;
  brandName: string;
  contactName: string;
  contactEmail: string;
  packageType: PackageType;
  budgetUsd: number;
  targetWindow: string;
  message: string;
  status: InquiryStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SponsorCampaignData {
  id: string;
  sponsorId: string;
  brandName: string;
  productUrl: string;
  niche: ChannelNiche;
  packageType: PackageType;
  budgetUsd: number;
  targetWindow: string;
  brief: string;
  status: CampaignStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcaseSample?: boolean;
}

export interface CampaignApplicationData {
  id: string;
  campaignId: string;
  creatorId: string;
  kitId: string;
  channelName: string;
  channelHandle: string;
  avgViewsLast10: number;
  proposedRateUsd: number;
  pitchNote: string;
  status: ApplicationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const CHANNEL_NICHES: ChannelNiche[] = [
  'Tech & Software',
  'Personal Finance',
  'Design & Productivity',
  'Gaming & Esports',
  'Education & Science',
  'Lifestyle & Vlog',
];

export const NICHE_BENCHMARKS: Record<
  ChannelNiche,
  { baseCpm: number; rangeLabel: string; summary: string }
> = {
  'Tech & Software': {
    baseCpm: 32,
    rangeLabel: '$25 – $42 CPM',
    summary: 'High B2B SaaS & consumer hardware buyer intent',
  },
  'Personal Finance': {
    baseCpm: 38,
    rangeLabel: '$30 – $55 CPM',
    summary: 'Highest LTV audience for fintech, cards, and brokerages',
  },
  'Design & Productivity': {
    baseCpm: 26,
    rangeLabel: '$20 – $34 CPM',
    summary: 'Strong conversion for workspace gear and creative tools',
  },
  'Education & Science': {
    baseCpm: 24,
    rangeLabel: '$18 – $30 CPM',
    summary: 'High trust and completion rate for learning platforms',
  },
  'Lifestyle & Vlog': {
    baseCpm: 18,
    rangeLabel: '$14 – $24 CPM',
    summary: 'Broad consumer reach for apparel, wellness, and travel',
  },
  'Gaming & Esports': {
    baseCpm: 14,
    rangeLabel: '$10 – $20 CPM',
    summary: 'High engagement volume for peripherals and titles',
  },
};

export const AVATAR_IMAGES: Record<AvatarPreset, string> = {
  tech: '/src/assets/images/creator_avatar_tech_1797420674187.jpg',
  design: '/src/assets/images/creator_avatar_design_1797420672501.jpg',
  studio: '/src/assets/images/hero_creator_studio_1797420672995.jpg',
};

export const THUMBNAIL_IMAGES: Record<'desk' | 'software' | 'studio', string> = {
  desk: '/src/assets/images/sponsor_showcase_desk_1797420673113.jpg',
  software: '/src/assets/images/sponsor_showcase_software_1797420672975.jpg',
  studio: '/src/assets/images/hero_creator_studio_1797420672995.jpg',
};

export type AnalyticsCategory =
  | 'Audience Geography'
  | 'Age & Gender'
  | 'Views & Reach'
  | 'Engagement & Retention';

export const ANALYTICS_CATEGORIES: AnalyticsCategory[] = [
  'Audience Geography',
  'Age & Gender',
  'Views & Reach',
  'Engagement & Retention',
];

export interface AnalyticsProofData {
  id: string;
  kitId: string;
  ownerId: string;
  category: AnalyticsCategory;
  caption: string;
  imageDataUrl: string;
  createdAt?: unknown;
}

export function getVerificationCodeForKit(kitId: string): string {
  let hash = 0;
  for (let i = 0; i < kitId.length; i++) {
    hash = (hash * 31 + kitId.charCodeAt(i)) >>> 0;
  }
  const suffix = hash.toString(36).toUpperCase().padStart(6, '0').slice(-6);
  return `SK-${suffix}`;
}

export function getSafeExternalHttpsUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getKitAvatarSrc(kit: Pick<MediaKitData, 'avatarUrl' | 'avatarPreset'>): string {
  const custom = kit.avatarUrl?.trim();
  if (custom) {
    if (
      custom.startsWith('data:image/jpeg;base64,') ||
      custom.startsWith('data:image/png;base64,') ||
      custom.startsWith('data:image/webp;base64,') ||
      /^https:\/\/(yt3\.googleusercontent\.com|yt3\.ggpht\.com|i\.ytimg\.com)\//.test(custom)
    ) {
      return custom;
    }
  }
  return AVATAR_IMAGES[kit.avatarPreset] || AVATAR_IMAGES.tech;
}

export async function compressAvatarImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPG, or WebP portrait image.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is unavailable in this browser.');

    const minSide = Math.min(img.width, img.height);
    const sx = Math.max(0, (img.width - minSide) / 2);
    const sy = Math.max(0, (img.height - minSide) / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    for (const quality of [0.85, 0.72, 0.56]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 145000) {
        return dataUrl;
      }
    }
    throw new Error('Avatar image is too large even after resizing. Try a smaller photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressAnalyticsImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPG, or WebP screenshot image.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    const maxW = 1280;
    const scale = img.width > maxW ? maxW / img.width : 1;
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is unavailable in this browser.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const quality of [0.82, 0.7, 0.56, 0.42]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 340000) {
        return dataUrl;
      }
    }
    throw new Error('Screenshot is too large even after compression. Try cropping to the analytics panel.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function calculateSponsorRates(params: {
  avgViewsLast10: number;
  niche: ChannelNiche;
  engagementRate: number;
  topGeoShare: number;
}): { effectiveCpm: number; rates: SponsorRates } {
  const baseCpm = NICHE_BENCHMARKS[params.niche].baseCpm;
  const engagementMultiplier =
    params.engagementRate >= 6
      ? 1.2
      : params.engagementRate >= 4
        ? 1.08
        : params.engagementRate >= 2.5
          ? 1.0
          : 0.88;
  const geoMultiplier =
    params.topGeoShare >= 70
      ? 1.15
      : params.topGeoShare >= 50
        ? 1.0
        : 0.85;

  const effectiveCpm = Math.round(baseCpm * engagementMultiplier * geoMultiplier);
  const baseIntegration = Math.max(
    150,
    Math.round(((params.avgViewsLast10 / 1000) * effectiveCpm) / 25) * 25
  );

  return {
    effectiveCpm,
    rates: {
      integration60s: baseIntegration,
      dedicatedVideo: Math.round((baseIntegration * 2.15) / 50) * 50,
      shortsPack: Math.round((baseIntegration * 0.65) / 25) * 25,
      pinnedLink: Math.round((baseIntegration * 0.25) / 10) * 10,
    },
  };
}

export function sanitizeSlug(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return cleaned.length >= 2 ? cleaned : 'creator-kit';
}

export function normalizeCustomDomain(raw: string): string {
  let cleaned = raw.trim().toLowerCase();
  if (!cleaned) return '';
  cleaned = cleaned.replace(/^https?:\/\//i, '');
  cleaned = cleaned.split(/[/?#]/)[0] || '';
  cleaned = cleaned.split(':')[0] || '';
  cleaned = cleaned.replace(/\.+$/, '');
  return cleaned.slice(0, 120);
}

const RESERVED_PLATFORM_SUFFIXES = [
  'localhost',
  '127.0.0.1',
  '.local',
  '.internal',
  '.ai.studio',
  '.onrender.com',
  '.run.app',
  '.web.app',
  '.firebaseapp.com',
  '.googleusercontent.com',
];

export function isValidCustomDomain(raw: string): boolean {
  const host = normalizeCustomDomain(raw);
  if (!host || host.length > 120) return false;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) {
    return false;
  }
  return !RESERVED_PLATFORM_SUFFIXES.some(
    (suffix) => host === suffix.replace(/^\./, '') || host.endsWith(suffix)
  );
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return num.toLocaleString('en-US');
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const SHOWCASE_CAMPAIGNS: SponsorCampaignData[] = [
  {
    id: 'camp-raycast-2027',
    sponsorId: 'showcase-sponsor',
    brandName: 'Raycast Desktop',
    productUrl: 'https://raycast.com',
    niche: 'Tech & Software',
    packageType: '60s Integration',
    budgetUsd: 3500,
    targetWindow: 'January 2027',
    brief: 'Looking for 4 developer & productivity channels averaging 50K+ views to showcase custom AI quicklinks and clipboard workflows inside a 60s mid-roll.',
    status: 'open',
    isShowcaseSample: true,
  },
  {
    id: 'camp-monarch-q1',
    sponsorId: 'showcase-sponsor',
    brandName: 'Monarch Money',
    productUrl: 'https://monarchmoney.com',
    niche: 'Personal Finance',
    packageType: 'Dedicated Video',
    budgetUsd: 6500,
    targetWindow: 'Q1 Tax Season',
    brief: 'Seeking personal finance creators with 70%+ US/Canada/UK audience to walk through net-worth tracking and automated household budgeting rules.',
    status: 'open',
    isShowcaseSample: true,
  },
  {
    id: 'camp-brilliant-stem',
    sponsorId: 'showcase-sponsor',
    brandName: 'Brilliant.org',
    productUrl: 'https://brilliant.org',
    niche: 'Education & Science',
    packageType: '60s Integration',
    budgetUsd: 4200,
    targetWindow: 'February 2027',
    brief: 'Partnering with physics, engineering, and visual essay channels to connect interactive STEM courses to your episode topic with a custom 30-day link.',
    status: 'open',
    isShowcaseSample: true,
  },
];

export const SHOWCASE_KITS: MediaKitData[] = [
  {
    id: 'showcase-daniel-tech',
    ownerId: 'showcase-sample',
    slug: 'daniel-mercer-tech',
    channelName: 'Daniel Mercer Lab',
    channelHandle: '@danielmercerlab',
    niche: 'Tech & Software',
    bio: 'Deep-dive hardware reviews, desk architecture, and developer workflow breakdowns for engineers and product builders.',
    avatarPreset: 'tech',
    subscribers: 284000,
    avgViewsLast10: 94500,
    engagementRate: 5.4,
    topGeo: 'United States · UK · Canada',
    topGeoShare: 74,
    audienceAge: '25 – 44 (78%)',
    cpmRate: 39,
    rates: {
      integration60s: 3675,
      dedicatedVideo: 7900,
      shortsPack: 2400,
      pinnedLink: 920,
    },
    pastSponsors: [
      {
        brandName: 'Keychron Hardware',
        campaignType: '60s Mid-Roll Integration',
        viewsDelivered: 142000,
        thumbnailPreset: 'desk',
      },
      {
        brandName: 'Linear App',
        campaignType: 'Dedicated Workflow Tour',
        viewsDelivered: 118500,
        thumbnailPreset: 'software',
      },
      {
        brandName: 'Aputure Lighting',
        campaignType: 'Studio Setup Breakdown',
        viewsDelivered: 164000,
        thumbnailPreset: 'studio',
      },
    ],
    isVerifiedOwner: true,
    isPublished: true,
    listedInDirectory: true,
    hideBranding: true,
    customDomain: 'sponsors.danielmercer.io',
    isShowcaseSample: true,
  },
  {
    id: 'showcase-claire-design',
    ownerId: 'showcase-sample',
    slug: 'claire-vance-studio',
    channelName: 'Claire Vance Studio',
    channelHandle: '@clairevancestudio',
    niche: 'Design & Productivity',
    bio: 'Calm creative systems, Notion architectures, and visual storytelling tutorials for independent designers and founders.',
    avatarPreset: 'design',
    subscribers: 138000,
    avgViewsLast10: 52000,
    engagementRate: 6.2,
    topGeo: 'United States · Germany · UK',
    topGeoShare: 68,
    audienceAge: '22 – 38 (81%)',
    cpmRate: 31,
    rates: {
      integration60s: 1600,
      dedicatedVideo: 3450,
      shortsPack: 1050,
      pinnedLink: 400,
    },
    pastSponsors: [
      {
        brandName: 'Raycast Pro',
        campaignType: '60s Integration + Pinned Link',
        viewsDelivered: 69400,
        thumbnailPreset: 'software',
      },
      {
        brandName: 'Grovemade Desk',
        campaignType: 'Studio Tour Integration',
        viewsDelivered: 84200,
        thumbnailPreset: 'desk',
      },
    ],
    isVerifiedOwner: true,
    isPublished: true,
    listedInDirectory: true,
    hideBranding: false,
    customDomain: '',
    isShowcaseSample: true,
  },
  {
    id: 'showcase-marco-finance',
    ownerId: 'showcase-sample',
    slug: 'ledger-and-yield',
    channelName: 'Ledger & Yield',
    channelHandle: '@ledgerandyield',
    niche: 'Personal Finance',
    bio: 'Index investing, small-business tax strategy, and credit card points breakdowns for high-earning professionals.',
    avatarPreset: 'tech',
    subscribers: 196000,
    avgViewsLast10: 112000,
    engagementRate: 4.9,
    topGeo: 'United States · Canada · UK',
    topGeoShare: 86,
    audienceAge: '28 – 45 (84%)',
    cpmRate: 47,
    rates: {
      integration60s: 5250,
      dedicatedVideo: 11300,
      shortsPack: 3400,
      pinnedLink: 1310,
    },
    pastSponsors: [
      {
        brandName: 'Mercury Banking',
        campaignType: '60s Mid-Roll Integration',
        viewsDelivered: 128000,
        thumbnailPreset: 'software',
      },
      {
        brandName: 'Monarch Money',
        campaignType: 'Dedicated Walkthrough',
        viewsDelivered: 104500,
        thumbnailPreset: 'desk',
      },
    ],
    isVerifiedOwner: true,
    isPublished: true,
    listedInDirectory: true,
    hideBranding: true,
    customDomain: 'partners.ledgerandyield.com',
    isShowcaseSample: true,
  },
  {
    id: 'showcase-elena-science',
    ownerId: 'showcase-sample',
    slug: 'applied-curiosity',
    channelName: 'Applied Curiosity',
    channelHandle: '@appliedcuriosity',
    niche: 'Education & Science',
    bio: 'Visual documentaries exploring battery physics, aerospace engineering, and urban infrastructure.',
    avatarPreset: 'studio',
    subscribers: 310000,
    avgViewsLast10: 148000,
    engagementRate: 6.8,
    topGeo: 'United States · UK · Australia',
    topGeoShare: 72,
    audienceAge: '18 – 34 (76%)',
    cpmRate: 33,
    rates: {
      integration60s: 4875,
      dedicatedVideo: 10500,
      shortsPack: 3175,
      pinnedLink: 1220,
    },
    pastSponsors: [
      {
        brandName: 'Brilliant.org',
        campaignType: '60s Documentary Integration',
        viewsDelivered: 186000,
        thumbnailPreset: 'studio',
      },
    ],
    isVerifiedOwner: true,
    isPublished: true,
    listedInDirectory: true,
    hideBranding: true,
    customDomain: '',
    isShowcaseSample: true,
  },
  {
    id: 'showcase-kieran-gaming',
    ownerId: 'showcase-sample',
    slug: 'frame-pacing-hq',
    channelName: 'Frame Pacing HQ',
    channelHandle: '@framepacinghq',
    niche: 'Gaming & Esports',
    bio: 'Competitive PC benchmark testing, OLED monitor deep-dives, and low-latency peripheral reviews.',
    avatarPreset: 'tech',
    subscribers: 92000,
    avgViewsLast10: 46000,
    engagementRate: 5.8,
    topGeo: 'United States · Germany · UK',
    topGeoShare: 64,
    audienceAge: '18 – 30 (82%)',
    cpmRate: 16,
    rates: {
      integration60s: 750,
      dedicatedVideo: 1600,
      shortsPack: 475,
      pinnedLink: 190,
    },
    pastSponsors: [
      {
        brandName: 'Pulsar Gaming Gears',
        campaignType: '60s Hardware Integration',
        viewsDelivered: 54000,
        thumbnailPreset: 'desk',
      },
    ],
    isVerifiedOwner: false,
    isPublished: true,
    listedInDirectory: true,
    hideBranding: false,
    customDomain: '',
    isShowcaseSample: true,
  },
  {
    id: 'showcase-nora-lifestyle',
    ownerId: 'showcase-sample',
    slug: 'nora-everyday-edit',
    channelName: 'Nora Everyday Edit',
    channelHandle: '@noraeveryday',
    niche: 'Lifestyle & Vlog',
    bio: 'Weekly minimalist travel packing, studio apartment architecture, and mindful remote work routines.',
    avatarPreset: 'design',
    subscribers: 118000,
    avgViewsLast10: 62000,
    engagementRate: 5.5,
    topGeo: 'United States · Canada · UK',
    topGeoShare: 71,
    audienceAge: '22 – 36 (79%)',
    cpmRate: 22,
    rates: {
      integration60s: 1375,
      dedicatedVideo: 2950,
      shortsPack: 900,
      pinnedLink: 340,
    },
    pastSponsors: [
      {
        brandName: 'Peak Design',
        campaignType: '60s Packing Integration',
        viewsDelivered: 74500,
        thumbnailPreset: 'studio',
      },
    ],
    isVerifiedOwner: false,
    isPublished: true,
    listedInDirectory: true,
    hideBranding: false,
    customDomain: '',
    isShowcaseSample: true,
  },
];
