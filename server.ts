import 'dotenv/config';
import crypto from 'crypto';
import dns from 'dns/promises';
import express from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface PaidPlanSpec {
  planKey: 'plus' | 'pro' | 'sponsor_10' | 'sponsor_20' | 'sponsor_unlimited';
  side: 'Creator' | 'Sponsor';
  tier: string;
  name: string;
  priceUsd: number;
}

const SERVER_PLAN_CATALOG: Record<PaidPlanSpec['planKey'], PaidPlanSpec> = {
  plus: { planKey: 'plus', side: 'Creator', tier: 'plus', name: 'Creator Plus', priceUsd: 5 },
  pro: { planKey: 'pro', side: 'Creator', tier: 'pro', name: 'Creator Pro', priceUsd: 10 },
  sponsor_10: { planKey: 'sponsor_10', side: 'Sponsor', tier: 'sponsor_10', name: 'Scout 10', priceUsd: 9 },
  sponsor_20: { planKey: 'sponsor_20', side: 'Sponsor', tier: 'sponsor_20', name: 'Growth 20', priceUsd: 19 },
  sponsor_unlimited: {
    planKey: 'sponsor_unlimited',
    side: 'Sponsor',
    tier: 'sponsor_unlimited',
    name: 'Brand Unlimited',
    priceUsd: 29,
  },
};

const pendingPaystackTxs = new Map<
  string,
  { uid: string; planKey: PaidPlanSpec['planKey']; expectedAmount: number; currency: 'USD' | 'NGN' }
>();
const verifiedPaystackRefs = new Map<string, string>();

function getFirebaseWebApiKey(): string {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    return '';
  }
}

async function verifyFirebaseUserToken(
  authHeader: string | undefined
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: {
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        providerUserInfo?: { providerId?: string; email?: string; federatedId?: string }[];
      }[];
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    const providerEmail =
      u.providerUserInfo?.find((p) => typeof p.email === 'string' && p.email.includes('@'))?.email?.trim() ||
      '';
    const resolvedEmail = (typeof u.email === 'string' ? u.email.trim() : '') || providerEmail;
    const hasProvider = Boolean(resolvedEmail || (u.providerUserInfo && u.providerUserInfo.length > 0));
    if (!hasProvider) return null;
    return {
      uid: u.localId,
      email: resolvedEmail,
      emailVerified: Boolean(u.emailVerified),
    };
  } catch {
    return null;
  }
}

type PaystackSecretClass =
  | 'missing'
  | 'secret_live'
  | 'secret_test'
  | 'public_key'
  | 'masked'
  | 'invalid_format';

type PaystackPublicClass =
  | 'missing'
  | 'public_live'
  | 'public_test'
  | 'secret_key'
  | 'masked'
  | 'invalid_format';

function normalizePaystackKey(raw?: string): string {
  if (!raw) return '';
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^PAYSTACK_(?:SECRET|PUBLIC)_KEY\s*=\s*/i, '');
  cleaned = cleaned.replace(/^Bearer\s+/i, '');
  cleaned = cleaned.replace(/^["'`]+|["'`]+$/g, '');
  cleaned = cleaned.replace(/\s+/g, '');
  const embeddedToken = cleaned.match(/((?:sk|pk)_(?:live|test)_[a-zA-Z0-9_-]{16,})/);
  if (embeddedToken?.[1]) {
    return embeddedToken[1];
  }
  return cleaned;
}

function classifySecretKey(key: string): PaystackSecretClass {
  if (!key) return 'missing';
  if (/[*•]/.test(key)) return 'masked';
  if (/^sk_live_[a-zA-Z0-9_-]{16,}$/.test(key)) return 'secret_live';
  if (/^sk_test_[a-zA-Z0-9_-]{16,}$/.test(key)) return 'secret_test';
  if (/^pk_(?:live|test)_/i.test(key)) return 'public_key';
  return 'invalid_format';
}

function classifyPublicKey(key: string): PaystackPublicClass {
  if (!key) return 'missing';
  if (/[*•]/.test(key)) return 'masked';
  if (/^pk_live_[a-zA-Z0-9_-]{16,}$/.test(key)) return 'public_live';
  if (/^pk_test_[a-zA-Z0-9_-]{16,}$/.test(key)) return 'public_test';
  if (/^sk_(?:live|test)_/i.test(key)) return 'secret_key';
  return 'invalid_format';
}

let cachedPaystackCheck: { keyHash: string; checkedAt: number; valid: boolean; reason?: string } | null = null;

async function verifySecretKeyWithPaystack(
  secretKey: string
): Promise<{ valid: boolean; reason?: string }> {
  const keyHash = crypto.createHash('sha256').update(secretKey).digest('hex');
  if (cachedPaystackCheck && cachedPaystackCheck.keyHash === keyHash && Date.now() - cachedPaystackCheck.checkedAt < 15_000) {
    return { valid: cachedPaystackCheck.valid, reason: cachedPaystackCheck.reason };
  }
  try {
    const resp = await fetch('https://api.paystack.co/transaction?perPage=1', {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    const body = (await resp.json().catch(() => ({}))) as { status?: boolean; message?: string };
    const valid = resp.ok && body.status !== false;
    const reason = valid ? undefined : body.message || `HTTP ${resp.status}`;
    cachedPaystackCheck = { keyHash, checkedAt: Date.now(), valid, reason };
    return { valid, reason };
  } catch {
    return { valid: true };
  }
}

function getPaystackRuntimeConfig() {
  const secretKey = normalizePaystackKey(process.env.PAYSTACK_SECRET_KEY);
  const publicKey = normalizePaystackKey(process.env.PAYSTACK_PUBLIC_KEY);
  const secretKeyStatus = classifySecretKey(secretKey);
  const publicKeyStatus = classifyPublicKey(publicKey);
  const keysSwapped = secretKeyStatus === 'public_key' && publicKeyStatus === 'secret_key';
  const rawCurr = (process.env.PAYSTACK_CURRENCY || 'USD').trim().toUpperCase();
  const defaultCurrency: 'USD' | 'NGN' = rawCurr === 'NGN' ? 'NGN' : 'USD';
  const parsedRate = Number(process.env.PAYSTACK_USD_TO_NGN_RATE);
  const usdToNgnRate =
    Number.isFinite(parsedRate) && parsedRate >= 100 && parsedRate <= 10000 ? parsedRate : 1550;
  return {
    secretKey,
    publicKey,
    secretKeyStatus,
    publicKeyStatus,
    keysSwapped,
    defaultCurrency,
    usdToNgnRate,
  };
}

type ChannelNiche =
  | 'Tech & Software'
  | 'Personal Finance'
  | 'Design & Productivity'
  | 'Gaming & Esports'
  | 'Education & Science'
  | 'Lifestyle & Vlog';

interface RecentVideoItem {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  videoUrl: string;
  views: number;
  publishedAt: string;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseCompactCount(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim().toUpperCase();
  const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/);
  if (!match) return 0;
  const num = Number(match[1]);
  const suffix = match[2];
  if (suffix === 'B') return Math.round(num * 1_000_000_000);
  if (suffix === 'M') return Math.round(num * 1_000_000);
  if (suffix === 'K') return Math.round(num * 1_000);
  return Math.round(num);
}

function inferNiche(text: string): ChannelNiche {
  const lower = text.toLowerCase();
  if (/(finance|invest|stock|crypto|money|wealth|tax|budget|credit card|real estate)/.test(lower)) {
    return 'Personal Finance';
  }
  if (/(design|figma|notion|productivity|minimal|workflow|ui\/ux|typography|creative)/.test(lower)) {
    return 'Design & Productivity';
  }
  if (/(gaming|esports|fps|valorant|minecraft|playstation|xbox|nintendo|gpu|twitch)/.test(lower)) {
    return 'Gaming & Esports';
  }
  if (/(science|physics|history|math|learn|tutorial|course|biology|space|engineering|explained)/.test(lower)) {
    return 'Education & Science';
  }
  if (/(vlog|travel|lifestyle|routine|fitness|fashion|cooking|day in the life)/.test(lower)) {
    return 'Lifestyle & Vlog';
  }
  return 'Tech & Software';
}

function extractSafeYouTubeAvatar(html: string): string {
  const candidates = [
    html.match(/<link\s+rel="image_src"\s+href="([^"]+)"/i)?.[1],
    html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1],
    html.match(/"avatar":\{"thumbnails":\[\{"url":"(https:\/\/yt3\.[^"]+)"/)?.[1],
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const decoded = decodeHtmlEntities(raw).replace(/\\u0026/g, '&').trim();
    try {
      const parsed = new URL(decoded);
      if (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'yt3.googleusercontent.com' ||
          parsed.hostname === 'yt3.ggpht.com' ||
          parsed.hostname === 'i.ytimg.com')
      ) {
        return parsed.toString().slice(0, 500);
      }
    } catch {
      // ignore invalid URL
    }
  }
  return '';
}

function buildSafeYouTubeTarget(rawInput: string): { url: string; directChannelId?: string; handleHint?: string } | null {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 200) return null;

  if (/^@[a-zA-Z0-9_.-]{2,60}$/.test(trimmed)) {
    return {
      url: `https://www.youtube.com/${trimmed}`,
      handleHint: trimmed,
    };
  }

  if (/^UC[a-zA-Z0-9_-]{22}$/.test(trimmed)) {
    return {
      url: `https://www.youtube.com/channel/${trimmed}`,
      directChannelId: trimmed,
    };
  }

  let parsed: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProtocol);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'youtube.com' && host !== 'www.youtube.com' && host !== 'm.youtube.com') {
    return null;
  }

  let pathname = parsed.pathname.replace(/\/+$/, '');
  pathname = pathname.replace(/\/(?:videos|featured|shorts|streams|playlists|community|about)$/i, '');

  const channelMatch = pathname.match(/^\/channel\/(UC[a-zA-Z0-9_-]{22})$/);
  if (channelMatch) {
    return {
      url: `https://www.youtube.com/channel/${channelMatch[1]}`,
      directChannelId: channelMatch[1],
    };
  }

  const handleMatch = pathname.match(/^\/(@[a-zA-Z0-9_.-]{2,60})$/);
  if (handleMatch) {
    return {
      url: `https://www.youtube.com/${handleMatch[1]}`,
      handleHint: handleMatch[1],
    };
  }

  const customMatch = pathname.match(/^\/(?:c|user)\/([a-zA-Z0-9_.-]{2,60})$/);
  if (customMatch) {
    return {
      url: `https://www.youtube.com${pathname}`,
      handleHint: `@${customMatch[1]}`,
    };
  }

  const legacyMatch = pathname.match(/^\/([a-zA-Z0-9_.-]{2,60})$/);
  if (legacyMatch && !['watch', 'shorts', 'results', 'feed', 'playlist'].includes(legacyMatch[1].toLowerCase())) {
    return {
      url: `https://www.youtube.com/${legacyMatch[1]}`,
      handleHint: `@${legacyMatch[1]}`,
    };
  }

  return null;
}

async function startServer() {
  const app = express();

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    express.json({
      limit: '64kb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  app.post('/api/scan-youtube', async (req, res) => {
    try {
      const channelInput = typeof req.body?.channelInput === 'string' ? req.body.channelInput : '';
      const target = buildSafeYouTubeTarget(channelInput);
      if (!target) {
        return res.status(400).json({
          error: 'Please enter a valid YouTube channel URL or @handle (for example, youtube.com/@mkbhd or @mkbhd).',
        });
      }

      const headers = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      };

      const htmlResp = await fetch(target.url, { headers, redirect: 'follow' });
      if (!htmlResp.ok) {
        return res.status(404).json({
          error: 'Could not find that YouTube channel. Double-check the URL or @handle.',
        });
      }

      const html = await htmlResp.text();

      const channelIdMatch =
        html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/) ||
        html.match(/<meta\s+itemprop="identifier"\s+content="(UC[a-zA-Z0-9_-]{22})"/i) ||
        html.match(/"channelId":"(UC[a-zA-Z0-9_-]{22})"/);
      const channelId = channelIdMatch?.[1] || target.directChannelId;

      if (!channelId) {
        return res.status(422).json({
          error: 'Unable to resolve the public YouTube channel ID from that page. Try pasting the channel ID URL (youtube.com/channel/UC...).',
        });
      }

      const normalizedHtml = html.replace(/[\u200e\u200f\u2066-\u2069]/g, '');

      const titleMatch = normalizedHtml.match(/<meta\s+property="og:title"\s+content="([^"]*)"/i);
      const descMatch =
        normalizedHtml.match(/<meta\s+name="description"\s+content="([^"]*)"/i) ||
        normalizedHtml.match(/<meta\s+property="og:description"\s+content="([^"]*)"/i);
      const subMatch =
        normalizedHtml.match(/([0-9.,]+[KMB]?)\s+subscribers/i) ||
        normalizedHtml.match(/"subscriberCountText":\{"simpleText":"([0-9.,]+[KMB]?)\s+subscribers"/i);
      const handleMatch =
        normalizedHtml.match(/"canonicalBaseUrl":"\/(@[^"]+)"/) ||
        normalizedHtml.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/(@[^"]+)"/i);

      let channelName = decodeHtmlEntities(titleMatch?.[1] || '').trim();
      const rawBio = decodeHtmlEntities(descMatch?.[1] || '').trim();
      const subscribers = subMatch?.[1] ? parseCompactCount(subMatch[1]) : 0;
      let rawHandle = handleMatch?.[1] || target.handleHint || `@${channelId.slice(0, 10)}`;
      try {
        rawHandle = decodeURIComponent(rawHandle);
      } catch {
        // keep rawHandle as-is if malformed URI sequence
      }
      const channelHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
      const avatarUrl = extractSafeYouTubeAvatar(normalizedHtml);

      const rssResp = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
        { headers }
      );

      let avgViewsLast10 = 0;
      let engagementRate = 4.5;
      let recentVideosSampled = 0;
      const recentTitles: string[] = [];
      const recentVideos: RecentVideoItem[] = [];

      if (rssResp.ok) {
        const xml = await rssResp.text();
        if (!channelName) {
          const feedTitle = xml.match(/<title>([^<]+)<\/title>/);
          if (feedTitle?.[1]) channelName = decodeHtmlEntities(feedTitle[1]).trim();
        }

        const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
        const lastTen = entryMatches.slice(0, 10);
        let totalViews = 0;
        let totalLikes = 0;
        let viewCountEntries = 0;

        for (const entry of lastTen) {
          const vIdMatch = entry.match(/<yt:videoId>([a-zA-Z0-9_-]{6,20})<\/yt:videoId>/);
          const vTitle = entry.match(/<title>([^<]+)<\/title>/);
          const vPublished = entry.match(/<published>([^<]+)<\/published>/);
          const viewsMatch = entry.match(/<media:statistics\s+views="(\d+)"/);
          const likesMatch = entry.match(/<media:starRating\s+count="(\d+)"/);

          const cleanTitle = vTitle?.[1] ? decodeHtmlEntities(vTitle[1]).trim() : '';
          if (cleanTitle) recentTitles.push(cleanTitle);

          const views = viewsMatch ? Number(viewsMatch[1]) : 0;
          const likes = likesMatch ? Number(likesMatch[1]) : 0;

          if (views > 0) {
            totalViews += views;
            totalLikes += likes;
            viewCountEntries += 1;
          }

          if (vIdMatch?.[1] && cleanTitle && recentVideos.length < 4) {
            const videoId = vIdMatch[1];
            recentVideos.push({
              videoId,
              title: cleanTitle.slice(0, 135),
              thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
              videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
              views,
              publishedAt: vPublished?.[1] ? vPublished[1].slice(0, 10) : '',
            });
          }
        }

        recentVideosSampled = viewCountEntries;
        if (viewCountEntries > 0) {
          avgViewsLast10 = Math.round(totalViews / viewCountEntries);
          if (totalViews > 0 && totalLikes > 0) {
            const rawEng = ((totalLikes * 1.25) / totalViews) * 100;
            engagementRate = Math.max(1.2, Math.min(12.0, Number(rawEng.toFixed(1))));
          }
        }
      }

      if (!channelName) {
        channelName = channelHandle.replace(/^@/, '');
      }

      const bio =
        rawBio.length >= 10
          ? rawBio.slice(0, 480)
          : `${channelName} publishes YouTube videos reaching ${avgViewsLast10.toLocaleString('en-US')} average views per upload.`;

      const suggestedNiche = inferNiche(`${channelName} ${bio} ${recentTitles.join(' ')}`);

      return res.json({
        channelId,
        channelName: channelName.slice(0, 80),
        channelHandle: channelHandle.slice(0, 64),
        avatarUrl,
        bio,
        subscribers: subscribers || Math.round(avgViewsLast10 * 2.2),
        avgViewsLast10: Math.max(1000, avgViewsLast10 || 10000),
        engagementRate,
        suggestedNiche,
        recentVideosSampled,
        recentVideos,
      });
    } catch (error) {
      console.error('YouTube scan error:', error);
      return res.status(500).json({
        error: 'Unable to scan that channel right now. Please try again or enter your metrics manually.',
      });
    }
  });

  app.post('/api/verify-youtube-owner', async (req, res) => {
    try {
      const channelInput = typeof req.body?.channelInput === 'string' ? req.body.channelInput : '';
      const verificationCode =
        typeof req.body?.verificationCode === 'string' ? req.body.verificationCode.trim().toUpperCase() : '';

      if (!/^SK-[A-Z0-9]{6}$/.test(verificationCode)) {
        return res.status(400).json({
          verified: false,
          error: 'Invalid verification code format.',
        });
      }

      const target = buildSafeYouTubeTarget(channelInput);
      if (!target) {
        return res.status(400).json({
          verified: false,
          error: 'Enter a valid YouTube @handle or channel URL first before verifying ownership.',
        });
      }

      const headers = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      };

      const htmlResp = await fetch(target.url, { headers, redirect: 'follow' });
      if (!htmlResp.ok) {
        return res.status(404).json({
          verified: false,
          error: 'Could not reach that public YouTube channel page.',
        });
      }

      const html = (await htmlResp.text()).replace(/[\u200e\u200f\u2066-\u2069]/g, '');
      const descCandidates = [
        html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] || '',
        html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/i)?.[1] || '',
        html.match(/"channelMetadataRenderer":\{[\s\S]{0,1500}?"description":"([^"]*)"/)?.[1] || '',
      ];

      const combinedDescription = decodeHtmlEntities(descCandidates.join(' ')).toUpperCase();
      const verified = combinedDescription.includes(verificationCode);

      return res.json({
        verified,
        message: verified
          ? `Ownership confirmed! Code ${verificationCode} was found in your public YouTube channel description.`
          : `Code ${verificationCode} was not found yet in your YouTube channel description. Save it in YouTube Studio -> Customization -> Description and wait 15 seconds before retrying.`,
      });
    } catch (error) {
      console.error('YouTube verification error:', error);
      return res.status(500).json({
        verified: false,
        error: 'Unable to check YouTube channel description right now.',
      });
    }
  });

  app.post('/api/notify-inquiry', async (req, res) => {
    try {
      const authUser = await verifyFirebaseUserToken(req.headers.authorization);
      if (!authUser) {
        return res.status(401).json({
          delivered: false,
          error: 'Please sign in with Google before testing email alerts.',
        });
      }

      const recipientEmail =
        typeof req.body?.recipientEmail === 'string' ? req.body.recipientEmail.trim().slice(0, 120) : '';
      const channelName =
        typeof req.body?.channelName === 'string' ? req.body.channelName.trim().slice(0, 80) : 'Your Channel';
      const brandName =
        typeof req.body?.brandName === 'string' ? req.body.brandName.trim().slice(0, 80) : 'Sponsor Brand';
      const packageType =
        typeof req.body?.packageType === 'string' ? req.body.packageType.trim().slice(0, 60) : 'Sponsorship';
      const budgetUsd = Math.max(0, Math.min(1_000_000, Number(req.body?.budgetUsd) || 0));

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
        return res.status(400).json({ delivered: false, error: 'Valid notification email is required.' });
      }

      const resendKey = process.env.RESEND_API_KEY?.trim();
      const fromEmail = process.env.NOTIFY_FROM_EMAIL?.trim() || 'SponsorKit Alerts <onboarding@resend.dev>';

      if (!resendKey) {
        return res.json({
          delivered: false,
          mode: 'inbox_only',
          message: 'Saved alert preference. Add RESEND_API_KEY in Settings -> Secrets to enable live email dispatch.',
        });
      }

      const emailResp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipientEmail],
          subject: `New SponsorKit Brief: ${brandName} ($${budgetUsd.toLocaleString('en-US')})`,
          html: `<div style="font-family:sans-serif;max-width:520px;line-height:1.5;color:#18181b;">
            <h2 style="margin-bottom:8px;">SponsorKit Deal Alert</h2>
            <p><strong>${escapeHtml(brandName)}</strong> sent a sponsorship inquiry for <strong>${escapeHtml(channelName)}</strong>.</p>
            <p><strong>Package:</strong> ${escapeHtml(packageType)}<br/>
            <strong>Proposed Budget:</strong> $${budgetUsd.toLocaleString('en-US')} USD</p>
            <p style="color:#52525b;font-size:13px;">Open your Sponsor Inbox inside SponsorKit to reply or generate an invoice.</p>
          </div>`,
        }),
      });

      if (!emailResp.ok) {
        return res.status(502).json({
          delivered: false,
          mode: 'inbox_only',
          error: 'Email service rejected the test alert. Check RESEND_API_KEY and NOTIFY_FROM_EMAIL.',
        });
      }

      return res.json({ delivered: true, mode: 'email' });
    } catch (error) {
      console.error('Notification dispatch error:', error);
      return res.status(500).json({ delivered: false, mode: 'inbox_only' });
    }
  });

  app.get('/api/paystack/status', async (_req, res) => {
    const {
      secretKey,
      publicKey,
      secretKeyStatus,
      publicKeyStatus,
      keysSwapped,
      defaultCurrency,
      usdToNgnRate,
    } = getPaystackRuntimeConfig();

    let keyIssue: string | null = null;
    if (keysSwapped) {
      keyIssue =
        'PAYSTACK_SECRET_KEY and PAYSTACK_PUBLIC_KEY are swapped in Settings -> Secrets. Put your sk_live_... key in PAYSTACK_SECRET_KEY and pk_live_... in PAYSTACK_PUBLIC_KEY.';
    } else if (secretKeyStatus === 'public_key') {
      keyIssue =
        'PAYSTACK_SECRET_KEY currently holds a public key (pk_...). Replace it in Settings -> Secrets with your Paystack Secret Key (sk_live_... or sk_test_...).';
    } else if (secretKeyStatus === 'masked') {
      keyIssue =
        'PAYSTACK_SECRET_KEY contains masked characters (* or •). In Paystack Dashboard, click the eye/Reveal icon before copying your sk_live_... Secret Key into Settings -> Secrets.';
    } else if (secretKeyStatus === 'invalid_format') {
      keyIssue =
        'PAYSTACK_SECRET_KEY does not match the Paystack secret key format (sk_live_... or sk_test_...). Check Settings -> Secrets for extra characters or missing letters.';
    } else if (secretKeyStatus === 'secret_live' || secretKeyStatus === 'secret_test') {
      const check = await verifySecretKeyWithPaystack(secretKey);
      if (!check.valid) {
        keyIssue =
          `Paystack rejected PAYSTACK_SECRET_KEY (${check.reason || 'Invalid key'}). If you rotated or revoked the key in Paystack Dashboard, update PAYSTACK_SECRET_KEY in Settings -> Secrets with the latest Secret Key.`;
      }
    }

    return res.json({
      configured: Boolean(secretKey),
      publicKeyConfigured: Boolean(publicKey),
      secretKeyStatus,
      publicKeyStatus,
      keysSwapped,
      keyValid: Boolean(secretKey) && (secretKeyStatus === 'secret_live' || secretKeyStatus === 'secret_test') && !keyIssue,
      keyIssue,
      defaultCurrency,
      usdToNgnRate,
    });
  });

  app.post('/api/paystack/initialize', async (req, res) => {
    try {
      const authUser = await verifyFirebaseUserToken(req.headers.authorization);
      if (!authUser) {
        return res.status(401).json({
          error: 'Please sign in with Google before upgrading your plan.',
        });
      }

      const rawReqEmail =
        typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 120) : '';
      const safeReqEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawReqEmail) ? rawReqEmail : '';
      const paystackCustomerEmail =
        authUser.email || safeReqEmail || `${authUser.uid}@users.sponsorkit.app`;

      const rawPlanKey = typeof req.body?.planKey === 'string' ? req.body.planKey.trim() : '';
      const plan = SERVER_PLAN_CATALOG[rawPlanKey as PaidPlanSpec['planKey']];
      if (!plan) {
        return res.status(400).json({ error: 'Selected plan is invalid.' });
      }

      const {
        secretKey,
        secretKeyStatus,
        keysSwapped,
        defaultCurrency,
        usdToNgnRate,
      } = getPaystackRuntimeConfig();
      if (!secretKey) {
        return res.status(503).json({
          code: 'PAYSTACK_NOT_CONFIGURED',
          error:
            'Paystack secret key is not set yet. Add PAYSTACK_SECRET_KEY in AI Studio Settings -> Secrets and reload.',
        });
      }
      if (keysSwapped) {
        return res.status(503).json({
          code: 'PAYSTACK_KEYS_SWAPPED',
          error:
            'Your PAYSTACK_SECRET_KEY and PAYSTACK_PUBLIC_KEY are swapped in Settings -> Secrets. Put sk_live_... into PAYSTACK_SECRET_KEY and pk_live_... into PAYSTACK_PUBLIC_KEY.',
        });
      }
      if (secretKeyStatus === 'public_key') {
        return res.status(503).json({
          code: 'PAYSTACK_WRONG_KEY_TYPE',
          error:
            'PAYSTACK_SECRET_KEY has a public key (pk_...). Update PAYSTACK_SECRET_KEY in Settings -> Secrets with your Secret Key (sk_live_... or sk_test_...).',
        });
      }
      if (secretKeyStatus === 'masked') {
        return res.status(503).json({
          code: 'PAYSTACK_KEY_MASKED',
          error:
            'PAYSTACK_SECRET_KEY contains masked characters (* or •). Click the eye/Reveal icon in Paystack Dashboard before copying your sk_live_... key into Settings -> Secrets.',
        });
      }
      if (secretKeyStatus === 'invalid_format') {
        return res.status(503).json({
          code: 'PAYSTACK_INVALID_FORMAT',
          error:
            'PAYSTACK_SECRET_KEY is not formatted like a Paystack secret key (sk_live_... or sk_test_...). Re-copy it cleanly into Settings -> Secrets.',
        });
      }

      const reference = `sk_pay_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const computeSubunit = (curr: 'USD' | 'NGN') =>
        curr === 'NGN' ? Math.round(plan.priceUsd * usdToNgnRate) * 100 : plan.priceUsd * 100;

      const initPaystack = async (curr: 'USD' | 'NGN') => {
        const amountSubunit = computeSubunit(curr);
        const resp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: paystackCustomerEmail,
            amount: amountSubunit,
            currency: curr,
            reference,
            metadata: {
              uid: authUser.uid,
              planKey: plan.planKey,
              side: plan.side,
              tier: plan.tier,
              priceUsd: plan.priceUsd,
            },
          }),
        });
        const data = (await resp.json()) as {
          status?: boolean;
          message?: string;
          data?: { access_code?: string; authorization_url?: string; reference?: string };
        };
        return { ok: resp.ok && Boolean(data.status), status: resp.status, data, amountSubunit, curr };
      };

      let result = await initPaystack(defaultCurrency);
      if (
        !result.ok &&
        defaultCurrency === 'USD' &&
        /currency/i.test(result.data?.message || '')
      ) {
        result = await initPaystack('NGN');
      }

      if (!result.ok || !result.data?.data?.access_code) {
        const rawMsg = result.data?.message || '';
        const friendlyError = /invalid key/i.test(rawMsg)
          ? 'Paystack rejected PAYSTACK_SECRET_KEY ("Invalid key"). Copy the active Secret Key (sk_live_... or sk_test_...) from Paystack Dashboard -> Settings -> API Keys & Webhooks and save it in AI Studio Settings -> Secrets.'
          : rawMsg ||
            'Unable to start Paystack checkout. Please confirm your Paystack keys and merchant currency settings.';
        return res.status(502).json({ error: friendlyError });
      }

      if (pendingPaystackTxs.size >= 5000) {
        pendingPaystackTxs.clear();
      }
      pendingPaystackTxs.set(reference, {
        uid: authUser.uid,
        planKey: plan.planKey,
        expectedAmount: result.amountSubunit,
        currency: result.curr,
      });

      const displayAmountLabel =
        result.curr === 'NGN'
          ? `₦${Math.round(result.amountSubunit / 100).toLocaleString('en-NG')} (≈ $${plan.priceUsd}/mo)`
          : `$${plan.priceUsd}/mo USD`;

      return res.json({
        accessCode: result.data.data.access_code,
        authorizationUrl: result.data.data.authorization_url,
        reference: result.data.data.reference || reference,
        currency: result.curr,
        amountSubunit: result.amountSubunit,
        priceUsd: plan.priceUsd,
        displayAmountLabel,
      });
    } catch (error) {
      console.error('Paystack initialize error:', error);
      return res.status(500).json({ error: 'Unable to initialize Paystack checkout right now.' });
    }
  });

  app.post('/api/paystack/verify', async (req, res) => {
    try {
      const authUser = await verifyFirebaseUserToken(req.headers.authorization);
      if (!authUser) {
        return res.status(401).json({ error: 'Google sign-in required.' });
      }

      const reference =
        typeof req.body?.reference === 'string' ? req.body.reference.trim() : '';
      const rawPlanKey = typeof req.body?.planKey === 'string' ? req.body.planKey.trim() : '';
      const plan = SERVER_PLAN_CATALOG[rawPlanKey as PaidPlanSpec['planKey']];

      if (!/^[a-zA-Z0-9_-]{6,100}$/.test(reference) || !plan) {
        return res.status(400).json({ error: 'Invalid payment reference or plan.' });
      }

      const priorOwner = verifiedPaystackRefs.get(reference);
      if (priorOwner && priorOwner !== authUser.uid) {
        return res.status(409).json({ error: 'Payment reference has already been claimed.' });
      }

      const { secretKey, usdToNgnRate } = getPaystackRuntimeConfig();
      if (!secretKey) {
        return res.status(503).json({ error: 'Paystack secret key is not configured.' });
      }

      const verifyResp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: {
            Authorization: `Bearer ${secretKey}`,
          },
        }
      );

      const verifyJson = (await verifyResp.json()) as {
        status?: boolean;
        message?: string;
        data?: {
          status?: string;
          amount?: number;
          currency?: string;
          reference?: string;
          metadata?: { uid?: string; planKey?: string };
        };
      };

      const tx = verifyJson.data;
      if (!verifyResp.ok || !verifyJson.status || !tx || tx.status !== 'success') {
        return res.status(402).json({
          verified: false,
          error: verifyJson.message || 'Payment has not succeeded yet.',
        });
      }

      if (tx.metadata?.uid !== authUser.uid || tx.metadata?.planKey !== plan.planKey) {
        return res.status(403).json({
          verified: false,
          error: 'Transaction metadata does not match this account or selected plan.',
        });
      }

      const txCurrency = (tx.currency || 'USD').toUpperCase() === 'NGN' ? 'NGN' : 'USD';
      const pendingTx = pendingPaystackTxs.get(reference);
      const expectedMin = pendingTx
        ? pendingTx.expectedAmount
        : txCurrency === 'NGN'
          ? Math.round(plan.priceUsd * usdToNgnRate) * 100
          : plan.priceUsd * 100;

      if (typeof tx.amount !== 'number' || tx.amount < expectedMin) {
        return res.status(402).json({
          verified: false,
          error: 'Paid amount does not match the required plan total.',
        });
      }

      if (verifiedPaystackRefs.size >= 5000) {
        verifiedPaystackRefs.clear();
      }
      verifiedPaystackRefs.set(reference, authUser.uid);

      return res.json({
        verified: true,
        reference,
        planKey: plan.planKey,
        side: plan.side,
        tier: plan.tier,
        amountSubunit: tx.amount,
        currency: txCurrency,
      });
    } catch (error) {
      console.error('Paystack verify error:', error);
      return res.status(500).json({ verified: false, error: 'Unable to verify payment right now.' });
    }
  });

  app.post('/api/paystack/webhook', (req, res) => {
    const { secretKey } = getPaystackRuntimeConfig();
    if (!secretKey) return res.sendStatus(503);

    const signature = req.headers['x-paystack-signature'];
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    if (typeof signature !== 'string' || !rawBody) {
      return res.sendStatus(400);
    }

    const expectedHex = crypto
      .createHmac('sha512', secretKey)
      .update(rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.sendStatus(401);
    }

    return res.sendStatus(200);
  });

  const RESERVED_DOMAIN_SUFFIXES = [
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

  function normalizeDomainInput(raw: string): string {
    let cleaned = raw.trim().toLowerCase();
    if (!cleaned) return '';
    cleaned = cleaned.replace(/^https?:\/\//i, '');
    cleaned = cleaned.split(/[/?#]/)[0] || '';
    cleaned = cleaned.split(':')[0] || '';
    cleaned = cleaned.replace(/\.+$/, '');
    return cleaned.slice(0, 120);
  }

  function isValidPublicHostname(host: string): boolean {
    if (!host || host.length > 120 || net.isIP(host) !== 0) return false;
    if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) {
      return false;
    }
    return !RESERVED_DOMAIN_SUFFIXES.some(
      (suffix) => host === suffix.replace(/^\./, '') || host.endsWith(suffix)
    );
  }

  function isPublicIpAddress(ip: string): boolean {
    const clean = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
    if (net.isIPv4(clean)) {
      const parts = clean.split('.').map(Number);
      if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
        return false;
      }
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return false;
      if (a === 100 && b >= 64 && b <= 127) return false;
      if (a === 169 && b === 254) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 192 && b === 168) return false;
      if (a >= 224) return false;
      return true;
    }
    if (net.isIPv6(clean)) {
      const lower = clean.toLowerCase();
      if (lower === '::' || lower === '::1') return false;
      if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('ff')) {
        return false;
      }
      return true;
    }
    return false;
  }

  app.post('/api/domain/verify', async (req, res) => {
    try {
      const rawDomain = typeof req.body?.domain === 'string' ? req.body.domain : '';
      const verificationCode =
        typeof req.body?.verificationCode === 'string'
          ? req.body.verificationCode.trim().toUpperCase()
          : '';
      const domain = normalizeDomainInput(rawDomain);

      if (!isValidPublicHostname(domain)) {
        return res.status(400).json({
          error:
            'Enter a valid custom domain or subdomain (for example, sponsors.yourchannel.com), without localhost or .run.app.',
        });
      }

      const rawReqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0].toLowerCase();
      const expectedCnameTarget = rawReqHost.endsWith('.run.app')
        ? rawReqHost.replace(/^ais-dev-/, 'ais-pre-')
        : rawReqHost.endsWith('.onrender.com')
          ? rawReqHost
          : 'ais-pre-6u4yg2etablbdc7exs3dps-1025389053173.europe-west2.run.app';
      const txtRecordName = `_sponsorkit.${domain}`;
      const expectedTxtValue = /^SK-[A-Z0-9]{6}$/.test(verificationCode)
        ? `sponsorkit-verify=${verificationCode}`
        : '';

      const [cnameRes, aRes, aaaaRes, txtSubRes, txtRootRes] = await Promise.allSettled([
        dns.resolveCname(domain),
        dns.resolve4(domain),
        dns.resolve6(domain),
        dns.resolveTxt(txtRecordName),
        dns.resolveTxt(domain),
      ]);

      const cnameRecords = cnameRes.status === 'fulfilled' ? cnameRes.value.map((c) => c.toLowerCase().replace(/\.$/, '')) : [];
      const aRecords = aRes.status === 'fulfilled' ? aRes.value : [];
      const aaaaRecords = aaaaRes.status === 'fulfilled' ? aaaaRes.value : [];
      const txtRecords = [
        ...(txtSubRes.status === 'fulfilled' ? txtSubRes.value.map((parts) => parts.join('')) : []),
        ...(txtRootRes.status === 'fulfilled' ? txtRootRes.value.map((parts) => parts.join('')) : []),
      ];

      const dnsResolved = cnameRecords.length > 0 || aRecords.length > 0 || aaaaRecords.length > 0;
      const pointsToPlatform = cnameRecords.some(
        (c) =>
          c === expectedCnameTarget ||
          c === rawReqHost ||
          c.endsWith('.run.app') ||
          c.endsWith('.onrender.com') ||
          c === 'ghs.googlehosted.com'
      );
      const txtVerified = expectedTxtValue
        ? txtRecords.some((val) => val.toUpperCase().includes(expectedTxtValue.toUpperCase()))
        : false;

      const allIps = [...aRecords, ...aaaaRecords];
      let sslReachable = false;
      let httpStatus: number | null = null;
      let sslError: string | null = null;

      if (dnsResolved && allIps.length > 0 && allIps.every(isPublicIpAddress)) {
        try {
          const probe = await fetch(`https://${domain}/`, {
            method: 'HEAD',
            redirect: 'manual',
            signal: AbortSignal.timeout(5000),
          });
          httpStatus = probe.status;
          sslReachable = probe.status < 500;
          if (!sslReachable) {
            sslError = `HTTPS origin returned HTTP ${probe.status}.`;
          }
        } catch (probeErr) {
          const errCause = (probeErr as { cause?: { code?: string; message?: string } })?.cause;
          const rawMessage = errCause?.message || (probeErr instanceof Error ? probeErr.message : String(probeErr));
          const code = errCause?.code || '';
          if (/CERT|ALTNAME|SSL|TLS/i.test(`${code} ${rawMessage}`)) {
            sslError =
              'SSL/TLS certificate mismatch: Cloud Run (*.run.app) only terminates SSL for its own domain unless you put Cloudflare Proxy (Orange Cloud, SSL: Full) or Cloud Run Custom Domain Mapping in front of this app.';
          } else {
            sslError = rawMessage;
          }
        }
      }

      const ready = Boolean(dnsResolved && sslReachable && (pointsToPlatform || aRecords.length > 0));
      let statusMessage = '';
      if (!dnsResolved) {
        statusMessage = `No DNS records found yet for ${domain}. Add a CNAME record pointing to ${expectedCnameTarget}.`;
      } else if (sslError) {
        statusMessage = sslError;
      } else if (pointsToPlatform && sslReachable) {
        statusMessage = `${domain} resolves via CNAME and responds over HTTPS (HTTP ${httpStatus}).`;
      } else if (sslReachable && !pointsToPlatform) {
        statusMessage = `${domain} resolves over HTTPS (HTTP ${httpStatus}), but its CNAME/DNS does not currently point directly to ${expectedCnameTarget} (expected if behind Cloudflare Proxy).`;
      } else {
        statusMessage = `${domain} resolved in DNS (${aRecords.concat(cnameRecords).join(', ')}), waiting for HTTPS routing.`;
      }

      return res.json({
        domain,
        expectedCnameTarget,
        txtRecordName,
        expectedTxtValue,
        dnsResolved,
        cnameRecords,
        aRecords,
        aaaaRecords,
        pointsToPlatform,
        txtVerified,
        sslReachable,
        httpStatus,
        sslError,
        ready,
        statusMessage,
      });
    } catch (error) {
      console.error('Domain verification error:', error);
      return res.status(500).json({ error: 'Unable to verify DNS records right now.' });
    }
  });

  app.set('trust proxy', 1);

  app.get(['/healthz', '/api/health'], (_req, res) => {
    res.status(200).json({ ok: true, uptime: Math.round(process.uptime()) });
  });

  const isProductionMode =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.RENDER) ||
    Boolean(process.env.RENDER_EXTERNAL_HOSTNAME) ||
    process.env.npm_lifecycle_event === 'start';

  if (!isProductionMode) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      app.use(
        express.static(distDir, {
          index: false,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
              res.setHeader('Cache-Control', 'no-cache');
            } else if (/\/assets\//.test(filePath)) {
              // Hashed build assets never change at the same URL.
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else {
              res.setHeader('Cache-Control', 'public, max-age=3600');
            }
          },
        })
      );
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          return res.status(404).json({ error: 'API route not found.' });
        }
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(indexHtmlPath);
      });
    } else {
      console.error(
        `Missing production build at ${indexHtmlPath}. Ensure Build Command runs "npm install && npm run build".`
      );
      app.get('*', (_req, res) => {
        res
          .status(503)
          .type('html')
          .send(
            '<!doctype html><html><head><title>SponsorKit — Build Missing</title></head><body style="font-family:sans-serif;padding:2rem;line-height:1.5;"><h1>SponsorKit build not found</h1><p>Set your Render Build Command to <code>npm install &amp;&amp; npm run build</code> and Start Command to <code>npm start</code>, then redeploy.</p></body></html>'
          );
      });
    }
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `SponsorKit server running on http://0.0.0.0:${PORT} (mode=${isProductionMode ? 'production' : 'development'}, node=${process.version})`
    );
  });

  // Render's load balancer requires keepAliveTimeout/headersTimeout higher than its idle timeout
  // to prevent intermittent 502 Bad Gateway responses on reused sockets.
  server.keepAliveTimeout = 120_000;
  server.headersTimeout = 125_000;

  process.on('SIGTERM', () => {
    console.log('SIGTERM received, closing server gracefully...');
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

startServer().catch((err) => {
  console.error('Failed to start SponsorKit server:', err);
  process.exit(1);
});
