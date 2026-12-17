import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import {
  MediaKitData,
  PLAN_DETAILS,
  PaymentReceiptData,
  PlanTier,
  SPONSOR_PLAN_DETAILS,
  SponsorPlanTier,
} from '../types/kit';
import {
  AnimatedCrownIcon,
  AnimatedShieldVerifyIcon,
} from './AnimatedIcons';
import { ArrowRight, Bell, Check, Mail, Receipt } from 'lucide-react';

interface ProfileAndPlanViewProps {
  user: User | null;
  activePlan: PlanTier;
  sponsorPlan: SponsorPlanTier;
  unlockedCreatorIds: string[];
  userKits: MediaKitData[];
  notificationEmail: string;
  emailAlertsEnabled: boolean;
  savingAlerts: boolean;
  onSaveAlertPreferences: (email: string, enabled: boolean) => Promise<void>;
  onSignIn: () => void;
  onOpenStudio: () => void;
  onOpenSponsors: () => void;
  onOpenPricing: (side: 'creators' | 'sponsors') => void;
}

export function ProfileAndPlanView({
  user,
  activePlan,
  sponsorPlan,
  unlockedCreatorIds,
  userKits,
  notificationEmail,
  emailAlertsEnabled,
  savingAlerts,
  onSaveAlertPreferences,
  onSignIn,
  onOpenStudio,
  onOpenSponsors,
  onOpenPricing,
}: ProfileAndPlanViewProps) {
  const [emailInput, setEmailInput] = useState(notificationEmail);
  const [alertsOn, setAlertsOn] = useState(emailAlertsEnabled);
  const [alertNotice, setAlertNotice] = useState<string | null>(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [receipts, setReceipts] = useState<PaymentReceiptData[]>([]);

  useEffect(() => {
    setEmailInput(notificationEmail || user?.email || '');
    setAlertsOn(emailAlertsEnabled);
  }, [notificationEmail, emailAlertsEnabled, user?.email]);

  useEffect(() => {
    if (!user) {
      setReceipts([]);
      return;
    }
    let cancelled = false;
    const q = query(
      collection(db, 'users', user.uid, 'payments'),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
    getDocs(q)
      .then((snap) => {
        if (cancelled) return;
        const list: PaymentReceiptData[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PaymentReceiptData, 'id'>),
        }));
        setReceipts(list);
      })
      .catch(() => {
        if (!cancelled) setReceipts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user, activePlan, sponsorPlan]);

  const currentPlanSpec = PLAN_DETAILS[activePlan];
  const currentSponsorSpec = SPONSOR_PLAN_DETAILS[sponsorPlan];
  const publishedCount = userKits.filter((k) => k.isPublished).length;

  const handleSaveAlerts = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertNotice(null);
    await onSaveAlertPreferences(emailInput.trim(), alertsOn);
    setAlertNotice('Notification preferences saved to your private profile.');
  };

  const handleSendTestAlert = async () => {
    if (!user) return;
    const target = emailInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setAlertNotice('Enter a valid email address first.');
      return;
    }
    setSendingTest(true);
    setAlertNotice(null);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/notify-inquiry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          recipientEmail: target,
          channelName: userKits[0]?.channelName || 'Your Channel',
          brandName: 'SponsorKit Alert Test',
          packageType: '60s Integration',
          budgetUsd: 2500,
        }),
      });
      const data = (await resp.json()) as {
        delivered?: boolean;
        message?: string;
        error?: string;
      };
      if (!resp.ok && data.error) {
        setAlertNotice(data.error);
        return;
      }
      if (data.delivered) {
        setAlertNotice(`Test inquiry alert sent to ${target}.`);
      } else {
        setAlertNotice(
          data.message || 'Alert preference verified. Live Sponsor Inbox notifications are active in-app.'
        );
      }
    } catch {
      setAlertNotice('Unable to send test alert right now.');
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <section className="py-8 sm:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 mb-1.5">
              <AnimatedShieldVerifyIcon className="w-4 h-4" />
              <span>Account Profile &amp; Active Allowances</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Your profile, alerts &amp; plan status
            </h1>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={onOpenSponsors}
              className="min-h-[44px] px-4 py-2.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-zinc-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              Browse Sponsor Directory
            </button>
            <button
              type="button"
              onClick={onOpenStudio}
              className="group min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Open Media Kit Studio</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

        {/* Profile & Active Plans Summary Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Account Profile */}
          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            {user ? (
              <>
                <div className="flex items-center gap-4">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Account user'}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center text-xl font-semibold shrink-0">
                      {(user.displayName || user.email || 'C').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 truncate">
                        {user.displayName || 'SponsorKit Member'}
                      </h2>
                      <AnimatedShieldVerifyIcon className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    </div>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {user.email}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-6 border-t border-zinc-200 dark:border-zinc-800">
                  <div>
                    <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400">Creator Kits</p>
                    <p className="font-mono-tabular text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                      {userKits.length}
                      {currentPlanSpec.maxKits !== null ? ` / ${currentPlanSpec.maxKits}` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400">Live Kits</p>
                    <p className="font-mono-tabular text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                      {publishedCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400">Unlocked</p>
                    <p className="font-mono-tabular text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">
                      {currentSponsorSpec.maxUnlocks === null
                        ? 'All'
                        : `${unlockedCreatorIds.length} / ${currentSponsorSpec.maxUnlocks}`}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col justify-between h-full gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    Not signed in yet
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
                    Sign in with Google to save your Creator media kits, track unlocked channels as a Sponsor, and manage inquiry alerts across devices.
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-5 py-2.5 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Current Plan Allowances Summary */}
          <div className="lg:col-span-5 bg-zinc-900 text-white border border-zinc-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Active Plan Summary</span>
                <AnimatedCrownIcon className="w-4 h-4 text-rose-400" />
              </div>

              <div className="grid grid-cols-2 gap-4 mt-4 pb-5 border-b border-zinc-800">
                <div>
                  <p className="text-xs text-zinc-400">Creator Tier</p>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="font-mono-tabular text-3xl font-semibold text-white">
                      ${currentPlanSpec.priceMonthly}
                    </span>
                    <span className="text-xs text-zinc-400">/mo</span>
                  </div>
                  <p className="text-xs text-rose-400 mt-0.5">{currentPlanSpec.name}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-400">Sponsor Tier</p>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="font-mono-tabular text-3xl font-semibold text-white">
                      ${currentSponsorSpec.priceMonthly}
                    </span>
                    <span className="text-xs text-zinc-400">/mo</span>
                  </div>
                  <p className="text-xs text-rose-400 mt-0.5">{currentSponsorSpec.name}</p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5 text-xs text-zinc-300">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Media Kit Allowance</span>
                  <span className="font-mono-tabular font-medium text-white">
                    {currentPlanSpec.kitLimitLabel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Sponsor Directory Access</span>
                  <span className="font-mono-tabular font-medium text-white">
                    {currentSponsorSpec.unlockLimitLabel}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenPricing('creators')}
                  className="py-2 px-3 text-xs font-medium rounded-lg border border-zinc-700 text-zinc-200 hover:border-zinc-500 transition-colors cursor-pointer"
                >
                  Creator Plans
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPricing('sponsors')}
                  className="py-2 px-3 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  Sponsor Plans
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Private Inquiry Alert Preferences */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-start gap-3">
              <Bell className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Sponsor Inquiry Alerts
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Configure your private alert email (never shown publicly on your media kit) and inbox notifications.
                </p>
              </div>
            </div>
          </div>

          {user ? (
            <form onSubmit={handleSaveAlerts} className="pt-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-6">
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Private Alert Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      maxLength={120}
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="md:col-span-3 flex items-center h-10">
                  <label className="inline-flex items-center gap-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alertsOn}
                      onChange={(e) => setAlertsOn(e.target.checked)}
                      className="h-4 w-4 accent-rose-600 rounded cursor-pointer"
                    />
                    <span>Alert on new brand briefs</span>
                  </label>
                </div>

                <div className="md:col-span-3 grid grid-cols-2 sm:flex items-center gap-2 sm:justify-end">
                  <button
                    type="button"
                    disabled={sendingTest}
                    onClick={handleSendTestAlert}
                    className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-500 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {sendingTest ? 'Sending...' : 'Test Alert'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingAlerts}
                    className="min-h-[44px] sm:min-h-[40px] px-4 py-2.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {savingAlerts ? 'Saving...' : 'Save Alerts'}
                  </button>
                </div>
              </div>

              {alertNotice && (
                <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 pt-1">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{alertNotice}</span>
                </div>
              )}
            </form>
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 pt-4">
              Sign in with Google above to save your private alert email and enable real-time Sponsor Inbox counts.
            </p>
          )}
        </div>

        {/* Verified Paystack Payment Receipts */}
        {user && receipts.length > 0 && (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <Receipt className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Verified Payment Receipts
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Recent Paystack subscription activations tied to your account
                </p>
              </div>
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {receipts.map((r) => (
                <div
                  key={r.reference}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {r.side} · {r.planKey}
                    </span>
                    <p className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Ref: {r.reference}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
                      {r.currency === 'NGN'
                        ? `₦${Math.round(r.amountSubunit / 100).toLocaleString('en-NG')}`
                        : `$${(r.amountSubunit / 100).toFixed(2)} USD`}
                    </span>
                    <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      Verified
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
