import React, { useEffect } from 'react';
import { MediaKitData, SponsorInquiryData, formatUsd } from '../types/kit';
import { Printer, X } from 'lucide-react';
import { SponsorKitBrand } from './SponsorKitLogo';

interface DealInvoiceModalProps {
  kit: MediaKitData;
  inquiry: SponsorInquiryData | null;
  onClose: () => void;
}

export function DealInvoiceModal({ kit, inquiry, onClose }: DealInvoiceModalProps) {
  useEffect(() => {
    if (!inquiry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inquiry, onClose]);

  if (!inquiry) return null;

  const invoiceNo = `SK-${inquiry.id.slice(-6).toUpperCase()}`;
  const issuedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sponsorship deal sheet and invoice"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden flex flex-col shadow-2xl"
      >
        <div className="no-print flex items-center justify-between gap-4 px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Sponsorship Deal Sheet &amp; Invoice
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close deal sheet"
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 text-sm text-zinc-700 dark:text-zinc-300">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
            <div>
              <SponsorKitBrand size="sm" />
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                Direct Creator Sponsorship Agreement &amp; Invoice
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Invoice #{invoiceNo}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Issued {issuedDate} · Net 30
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Creator / Publisher</p>
              <p className="font-semibold text-zinc-900 dark:text-zinc-50 mt-1">
                {kit.channelName}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {kit.channelHandle} · {kit.niche}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Bill To (Sponsor)</p>
              <p className="font-semibold text-zinc-900 dark:text-zinc-50 mt-1">
                {inquiry.brandName}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Attn: {inquiry.contactName} ({inquiry.contactEmail})
              </p>
            </div>
          </div>

          <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-x-auto">
            <table className="w-full min-w-[440px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400">
                  <th className="py-3 px-4 font-medium">Deliverable</th>
                  <th className="py-3 px-4 font-medium">Target Publish Window</th>
                  <th className="py-3 px-4 font-medium text-right">Amount (USD)</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <td className="py-3.5 px-4 font-semibold text-zinc-900 dark:text-zinc-100">
                    {inquiry.packageType} on {kit.channelName}
                  </td>
                  <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300">
                    {inquiry.targetWindow}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-50">
                    {formatUsd(inquiry.budgetUsd)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={2} className="py-3.5 px-4 text-right font-medium text-zinc-600 dark:text-zinc-300">
                    Total Due (0% Platform Fee)
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-tabular text-base font-semibold text-rose-600 dark:text-rose-400">
                    {formatUsd(inquiry.budgetUsd)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4">
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              Agreed Scope &amp; Talking Points
            </p>
            <p className="leading-relaxed">{inquiry.message}</p>
            <p className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
              Standard Terms: Sponsor receives draft review window 48 hours prior to upload. Creator retains 100% direct payout upon completion or agreed milestone.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
