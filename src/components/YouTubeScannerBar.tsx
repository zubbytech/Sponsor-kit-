import React, { useState } from 'react';
import { ChannelNiche, RecentVideoItem, formatCompactNumber } from '../types/kit';
import { AnimatedPlaySignalIcon } from './AnimatedIcons';
import { Check, Loader2, Search } from 'lucide-react';

export interface ScannedYouTubeData {
  channelId: string;
  channelName: string;
  channelHandle: string;
  avatarUrl?: string;
  bio: string;
  subscribers: number;
  avgViewsLast10: number;
  engagementRate: number;
  suggestedNiche: ChannelNiche;
  recentVideosSampled: number;
  recentVideos?: RecentVideoItem[];
}

interface YouTubeScannerBarProps {
  onScanned: (data: ScannedYouTubeData) => void;
  onScanError?: (message: string) => void;
  compact?: boolean;
}

export function YouTubeScannerBar({ onScanned, onScanError, compact = false }: YouTubeScannerBarProps) {
  const [channelInput, setChannelInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanSummary, setScanSummary] = useState<string | null>(null);

  const handleScan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = channelInput.trim();
    if (!trimmed) {
      setError('Paste a YouTube channel link or @handle first.');
      onScanError?.('Paste a YouTube channel link or @handle first.');
      return;
    }

    setScanning(true);
    setError(null);
    setScanSummary(null);

    try {
      const resp = await fetch('/api/scan-youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelInput: trimmed }),
      });

      const payload = await resp.json();
      if (!resp.ok) {
        const message = payload?.error || 'Could not scan that YouTube channel.';
        setError(message);
        onScanError?.(message);
        return;
      }

      onScanned(payload as ScannedYouTubeData);
      setScanSummary(
        `Synced ${payload.channelName} (${formatCompactNumber(payload.subscribers)} subs · ${formatCompactNumber(payload.avgViewsLast10)} avg views across ${payload.recentVideosSampled || 10} recent videos${payload.recentVideos?.length ? ` + ${payload.recentVideos.length} thumbnails` : ''}).`
      );
    } catch {
      setError('Network error scanning YouTube. Please try again.');
      onScanError?.('Network error scanning YouTube. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div
      className={`bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          <AnimatedPlaySignalIcon className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>Auto-Fill from YouTube Link (Free · Public Feed)</span>
        </div>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          Pulls photo, bio, subs, recent videos &amp; 10-video avg views
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={channelInput}
            onChange={(e) => setChannelInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleScan();
              }
            }}
            placeholder="youtube.com/@mkbhd or @handle"
            aria-label="YouTube channel link or handle"
            className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
          />
        </div>

        <button
          type="button"
          disabled={scanning}
          onClick={() => handleScan()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {scanning ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Scanning...</span>
            </>
          ) : (
            <span>Scan Channel</span>
          )}
        </button>
      </div>

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400 mt-2.5" role="alert">
          {error}
        </p>
      )}

      {scanSummary && (
        <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300 mt-2.5">
          <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>
            {scanSummary} Private YouTube Studio stats (Audience Geo % &amp; Age) can be adjusted below.
          </span>
        </div>
      )}
    </div>
  );
}
