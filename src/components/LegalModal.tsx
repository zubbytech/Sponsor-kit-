import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { SponsorKitBrand } from './SponsorKitLogo';

export type LegalDocType = 'terms' | 'privacy' | 'refunds' | 'contact';

interface LegalModalProps {
  docType: LegalDocType | null;
  onSelectDoc: (doc: LegalDocType) => void;
  onClose: () => void;
}

export function LegalModal({ docType, onSelectDoc, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!docType) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docType, onClose]);

  if (!docType) return null;

  const tabs: { id: LegalDocType; label: string }[] = [
    { id: 'terms', label: 'Terms of Service' },
    { id: 'privacy', label: 'Privacy Policy' },
    { id: 'refunds', label: 'Refund Policy' },
    { id: 'contact', label: 'Support' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Legal and support documentation"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden flex flex-col shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <SponsorKitBrand size="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal information"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectDoc(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                docType === tab.id
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8 overflow-y-auto space-y-4 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
          {docType === 'terms' && (
            <>
              <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                Terms of Service
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Effective December 2026 · SponsorKit Marketplace
              </p>
              <p>
                SponsorKit connects YouTube creators with brand sponsors by providing media kit publishing, automated public channel rate calculations, verified analytics galleries, and direct campaign inquiry tools.
              </p>
              <p>
                <strong>Channel Ownership &amp; Accuracy:</strong> Creators may only publish media kits for YouTube channels they own or are authorized to represent. Deliberately falsifying YouTube Studio analytics screenshots or impersonating another channel is grounds for immediate removal.
              </p>
              <p>
                <strong>Direct Deal Responsibility:</strong> Creators keep 100% of sponsorship fees negotiated with brands. SponsorKit does not guarantee campaign outcomes; final deliverables, payment schedules, and usage rights are agreed directly between the creator and sponsor.
              </p>
            </>
          )}

          {docType === 'privacy' && (
            <>
              <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                Privacy Policy
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Effective December 2026 · SponsorKit Marketplace
              </p>
              <p>
                <strong>Account Data:</strong> When you sign in with Google, we store your display name, account ID, active plan tier, and optional alert email strictly inside your private profile record. Your private notification email is never displayed on public media kits.
              </p>
              <p>
                <strong>Public Media Kits &amp; Inquiries:</strong> Metrics and YouTube Studio screenshots attached to published kits are visible to sponsors who view your kit. Brand inquiries submitted on a kit are strictly private to that kit owner.
              </p>
              <p>
                <strong>Data Deletion:</strong> You can delete your media kits, uploaded screenshots, and sponsor inquiries at any time directly inside Creator Studio, or contact support for full account removal.
              </p>
            </>
          )}

          {docType === 'refunds' && (
            <>
              <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                Refund &amp; Cancellation Policy
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Effective December 2026 · Creator &amp; Sponsor Subscriptions
              </p>
              <p>
                <strong>Monthly Subscriptions:</strong> Creator plans ($5/mo Creator Plus, $10/mo Creator Pro) and Sponsor Discovery plans ($9/mo Scout 10, $19/mo Growth 20, $29/mo Brand Unlimited) renew monthly and can be canceled at any time before the next billing date with zero cancellation fees.
              </p>
              <p>
                <strong>7-Day Refund Window:</strong> First-time Creator Plus or Creator Pro upgrades, as well as Sponsor Discovery plans with 0 used creator unlocks, qualify for a full refund within 7 days of charge. Email support with your account email and transaction reference.
              </p>
            </>
          )}

          {docType === 'contact' && (
            <>
              <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                Support &amp; Merchant Contact
              </h2>
              <p>
                Need help verifying your YouTube channel, managing a sponsor inquiry, or requesting a billing adjustment? Reach our support desk directly:
              </p>
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5 text-xs">
                <p>
                  <span className="text-zinc-500 dark:text-zinc-400">Support Email:</span>{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">support@sponsorkit.app</strong>
                </p>
                <p>
                  <span className="text-zinc-500 dark:text-zinc-400">Response SLA:</span>{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">Within 24 business hours</strong>
                </p>
                <p>
                  <span className="text-zinc-500 dark:text-zinc-400">Disputes &amp; Verification:</span>{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">Include your @handle or inquiry ID</strong>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
