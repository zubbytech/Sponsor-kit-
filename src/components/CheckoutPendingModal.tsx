import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import PaystackPop from '@paystack/inline-js';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PaidPlanKey } from '../types/kit';
import { SponsorKitBrand } from './SponsorKitLogo';

export interface PendingPlanSelection {
  planKey: PaidPlanKey;
  side: 'Creator' | 'Sponsor';
  name: string;
  priceMonthly: number;
  summary: string;
}

export interface VerifiedPaystackReceipt {
  reference: string;
  planKey: PaidPlanKey;
  side: 'Creator' | 'Sponsor';
  tier: string;
  amountSubunit: number;
  currency: 'USD' | 'NGN';
}

interface PaystackStatusResponse {
  configured: boolean;
  publicKeyConfigured: boolean;
  keyValid?: boolean;
  keyIssue?: string | null;
  defaultCurrency: 'USD' | 'NGN';
  usdToNgnRate: number;
}

interface PaystackInitSession {
  accessCode: string;
  authorizationUrl?: string;
  reference: string;
  currency: 'USD' | 'NGN';
  amountSubunit: number;
  priceUsd: number;
  displayAmountLabel: string;
}

interface CheckoutPendingModalProps {
  plan: PendingPlanSelection | null;
  user: User | null;
  currentPlanKey?: string;
  onSignIn: () => Promise<void>;
  onPaymentVerified: (receipt: VerifiedPaystackReceipt) => Promise<void>;
  onClose: () => void;
}

type CheckoutStage =
  | 'idle'
  | 'initializing'
  | 'checkout_open'
  | 'verifying'
  | 'succeeded';

export function CheckoutPendingModal({
  plan,
  user,
  currentPlanKey,
  onSignIn,
  onPaymentVerified,
  onClose,
}: CheckoutPendingModalProps) {
  const [statusLoading, setStatusLoading] = useState(false);
  const [paystackStatus, setPaystackStatus] = useState<PaystackStatusResponse | null>(null);
  const [stage, setStage] = useState<CheckoutStage>('idle');
  const [initSession, setInitSession] = useState<PaystackInitSession | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<VerifiedPaystackReceipt | null>(null);

  useEffect(() => {
    if (!plan) return;
    setStage('idle');
    setInitSession(null);
    setErrorMsg(null);
    setSuccessReceipt(null);
    if (!user) {
      // Signed out: show the sign-in prompt immediately; no Paystack
      // status spinner behind it.
      setStatusLoading(false);
      return;
    }
    setStatusLoading(true);

    let cancelled = false;
    fetch('/api/paystack/status')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Status unavailable'))))
      .then((data: PaystackStatusResponse) => {
        if (!cancelled) setPaystackStatus(data);
      })
      .catch(() => {
        if (!cancelled) {
          setPaystackStatus({
            configured: false,
            publicKeyConfigured: false,
            defaultCurrency: 'USD',
            usdToNgnRate: 1550,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [plan?.planKey, user]);

  useEffect(() => {
    if (!plan) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stage !== 'verifying') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [plan, stage, onClose]);

  if (!plan) return null;

  const isAlreadyActive = currentPlanKey === plan.planKey && stage !== 'succeeded';

  const verifyAndActivate = async (reference: string) => {
    if (!user) return;
    setErrorMsg(null);
    setStage('verifying');
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/paystack/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          reference,
          planKey: plan.planKey,
        }),
      });
      const data = (await resp.json()) as Partial<VerifiedPaystackReceipt> & {
        verified?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.verified || !data.reference || !data.tier || !data.planKey) {
        setStage('idle');
        setErrorMsg(
          data.error ||
            'Payment has not been confirmed yet. Finish the Paystack prompt or retry verification in a few seconds.'
        );
        return;
      }

      const verifiedReceipt: VerifiedPaystackReceipt = {
        reference: data.reference,
        planKey: data.planKey,
        side: data.side || plan.side,
        tier: data.tier,
        amountSubunit: Number(data.amountSubunit) || plan.priceMonthly * 100,
        currency: data.currency === 'NGN' ? 'NGN' : 'USD',
      };

      await onPaymentVerified(verifiedReceipt);
      setSuccessReceipt(verifiedReceipt);
      setStage('succeeded');
    } catch (err) {
      setStage('idle');
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to confirm payment and activate your plan.'
      );
    }
  };

  const handleStartPaystack = async () => {
    if (!user) {
      await onSignIn();
      return;
    }

    setErrorMsg(null);
    setStage('initializing');
    try {
      const idToken = await user.getIdToken();
      const fallbackEmail = user.email || user.providerData?.[0]?.email || '';
      const resp = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ planKey: plan.planKey, email: fallbackEmail }),
      });

      const data = (await resp.json()) as Partial<PaystackInitSession> & { error?: string };
      if (!resp.ok || !data.accessCode || !data.reference) {
        setStage('idle');
        setErrorMsg(data.error || 'Unable to start Paystack checkout.');
        return;
      }

      const session: PaystackInitSession = {
        accessCode: data.accessCode,
        authorizationUrl: data.authorizationUrl,
        reference: data.reference,
        currency: data.currency === 'NGN' ? 'NGN' : 'USD',
        amountSubunit: Number(data.amountSubunit) || plan.priceMonthly * 100,
        priceUsd: Number(data.priceUsd) || plan.priceMonthly,
        displayAmountLabel: data.displayAmountLabel || `$${plan.priceMonthly}/mo USD`,
      };
      setInitSession(session);
      setStage('checkout_open');

      const paystack = new PaystackPop();
      paystack.resumeTransaction(session.accessCode, {
        onSuccess: (tx) => {
          void verifyAndActivate(tx?.reference || session.reference);
        },
        onCancel: () => {
          setStage('idle');
          setErrorMsg(
            'Checkout window was closed. If you completed payment, click Verify Payment Status below.'
          );
        },
        onError: (err) => {
          setStage('idle');
          setErrorMsg(
            err?.message ||
              'Inline checkout could not open here. Use the Paystack checkout link below, then verify.'
          );
        },
      });
    } catch (err) {
      setStage('idle');
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach the payment server right now.'
      );
    }
  };

  const safeHostedUrl =
    initSession?.authorizationUrl && initSession.authorizationUrl.startsWith('https://')
      ? initSession.authorizationUrl
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paystack plan upgrade checkout"
      onClick={() => {
        if (stage !== 'verifying') onClose();
      }}
      className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <SponsorKitBrand size="sm" />
          <button
            type="button"
            disabled={stage === 'verifying'}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {stage === 'succeeded' && successReceipt ? (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Payment Confirmed &amp; Plan Active</span>
            </div>
            <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
              {plan.name} is now unlocked
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Your {plan.side.toLowerCase()} account has been upgraded immediately and your verified receipt is saved to your profile.
            </p>
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Plan</span>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{plan.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Amount Charged</span>
                <span className="font-mono-tabular font-medium text-zinc-900 dark:text-zinc-100">
                  {successReceipt.currency === 'NGN'
                    ? `₦${Math.round(successReceipt.amountSubunit / 100).toLocaleString('en-NG')}`
                    : `$${(successReceipt.amountSubunit / 100).toFixed(2)} USD`}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Reference</span>
                <span className="font-mono-tabular text-zinc-700 dark:text-zinc-300 truncate max-w-[210px]">
                  {successReceipt.reference}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
            >
              Continue to Workspace
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{plan.side} Plan Upgrade</span>
              </div>
              <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                {plan.name} · ${plan.priceMonthly}/month
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {plan.summary}
              </p>
            </div>

            {!user ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Sign in with Google first so your Paystack payment receipt and {plan.name} allowance are linked directly to your account.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void onSignIn();
                  }}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  Sign In with Google to Pay ${plan.priceMonthly}/mo
                </button>
              </div>
            ) : statusLoading ? (
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Checking Paystack payment status...</span>
              </div>
            ) : !paystackStatus?.configured || paystackStatus.keyIssue ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 leading-relaxed space-y-1.5">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {paystackStatus?.keyIssue
                        ? 'Paystack Key Needs Update'
                        : 'Server Paystack Secret Not Connected Yet'}
                    </span>
                  </div>
                  <p>
                    {paystackStatus?.keyIssue ? (
                      paystackStatus.keyIssue
                    ) : (
                      <>
                        Add <span className="font-mono-tabular font-semibold">PAYSTACK_SECRET_KEY</span> and{' '}
                        <span className="font-mono-tabular font-semibold">PAYSTACK_PUBLIC_KEY</span> in AI Studio{' '}
                        <strong>Settings → Secrets</strong>, then reload the app to activate live Paystack checkout.
                      </>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            ) : isAlreadyActive ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  <strong>{plan.name}</strong> is already active on your account ({user.email}).
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
                >
                  Back to Workspace
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
                  <div className="flex justify-between gap-2">
                    <span>Account</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate max-w-[220px]">
                      {user.email || user.providerData?.[0]?.email || user.displayName || 'Google Account'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Checkout Total</span>
                    <span className="font-mono-tabular font-medium text-zinc-900 dark:text-zinc-100">
                      {initSession ? initSession.displayAmountLabel : `$${plan.priceMonthly}/mo`}
                    </span>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={stage === 'initializing' || stage === 'verifying'}
                  onClick={() => {
                    void handleStartPaystack();
                  }}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {stage === 'initializing' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Preparing Paystack Checkout...</span>
                    </>
                  ) : stage === 'verifying' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Verifying Payment...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Pay ${plan.priceMonthly}/mo with Paystack</span>
                    </>
                  )}
                </button>

                {initSession && stage !== 'verifying' && (
                  <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Reference: <span className="font-mono-tabular">{initSession.reference}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {safeHostedUrl && (
                        <a
                          href={safeHostedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 px-3 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-500 inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <span>Hosted Checkout</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          void verifyAndActivate(initSession.reference);
                        }}
                        className="flex-1 py-2 px-3 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Verify Payment Status</span>
                      </button>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
                  Secured by Paystack · Instant plan activation after server verification
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
