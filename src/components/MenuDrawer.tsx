import React, { useEffect } from 'react';
import { User } from 'firebase/auth';
import {
  PLAN_DETAILS,
  PlanTier,
  SPONSOR_PLAN_DETAILS,
  SponsorPlanTier,
} from '../types/kit';
import {
  AnimatedBarsIcon,
  AnimatedCrownIcon,
  AnimatedGlobeIcon,
  AnimatedPlaySignalIcon,
  AnimatedShieldVerifyIcon,
} from './AnimatedIcons';
import { SponsorKitBrand } from './SponsorKitLogo';
import { Briefcase, Inbox, LogOut, Moon, Sun, User as UserIcon, X } from 'lucide-react';

export type AppViewTab = 'home' | 'sponsors' | 'campaigns' | 'library' | 'studio' | 'inbox' | 'profile';

interface MenuDrawerProps {
  open: boolean;
  onClose: () => void;
  activeTab: AppViewTab;
  onSelectTab: (tab: AppViewTab) => void;
  user: User | null;
  activePlan: PlanTier;
  sponsorPlan: SponsorPlanTier;
  unlockedCount: number;
  kitCount: number;
  unreadInquiriesCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function MenuDrawer({
  open,
  onClose,
  activeTab,
  onSelectTab,
  user,
  activePlan,
  sponsorPlan,
  unlockedCount,
  kitCount,
  unreadInquiriesCount,
  darkMode,
  onToggleDarkMode,
  onSignIn,
  onSignOut,
}: MenuDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const plan = PLAN_DETAILS[activePlan];
  const sPlan = SPONSOR_PLAN_DETAILS[sponsorPlan];

  const navItems: {
    id: AppViewTab;
    label: string;
    description: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'home',
      label: 'Creator Front Page',
      description: 'Calculator, pricing & overview',
      icon: <AnimatedPlaySignalIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
    },
    {
      id: 'sponsors',
      label: 'Sponsor Directory',
      description: `${sPlan.name} · ${sPlan.maxUnlocks === null ? 'Unlimited unlocks' : `${unlockedCount}/${sPlan.maxUnlocks} unlocked`}`,
      icon: <AnimatedGlobeIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
    },
    {
      id: 'campaigns',
      label: 'Campaign Board',
      description: 'Open brand briefs & creator pitches',
      icon: <Briefcase className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
    },
    {
      id: 'library',
      label: 'Animation Library',
      description: '60 free AI animation skills & tutorials',
      icon: <AnimatedPlaySignalIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
    },
    {
      id: 'studio',
      label: 'Media Kit Studio',
      description: 'Build, verify & publish your sponsor page',
      icon: <AnimatedBarsIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
    },
    {
      id: 'inbox',
      label: unreadInquiriesCount > 0 ? `Sponsor Inbox (${unreadInquiriesCount} new)` : 'Sponsor Inbox',
      description: 'Review brand deals & export invoices',
      icon: <Inbox className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
    },
    {
      id: 'profile',
      label: 'Profile & Alerts',
      description: `Creator $${plan.priceMonthly}/mo · Sponsor $${sPlan.priceMonthly}/mo`,
      icon: <UserIcon className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Workspace navigation and account menu"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-zinc-950/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over Panel */}
      <aside className="relative z-10 w-full max-w-sm bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 h-full flex flex-col justify-between p-6 overflow-y-auto">
        <div className="space-y-6">
          {/* Drawer Header */}
          <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                onSelectTab('home');
                onClose();
              }}
              aria-label="Go to SponsorKit main page"
              className="group inline-flex items-center cursor-pointer"
            >
              <SponsorKitBrand size="sm" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Account & Plan Snapshot */}
          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            {user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Creator'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center text-sm font-semibold shrink-0">
                      {(user.displayName || user.email || 'C').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 truncate">
                        {user.displayName || 'Creator Account'}
                      </p>
                      <AnimatedShieldVerifyIcon className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300 font-medium">
                      <AnimatedCrownIcon className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>Creator: {plan.name}</span>
                    </span>
                    <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-50">
                      ${plan.priceMonthly}/mo · {kitCount} {kitCount === 1 ? 'kit' : 'kits'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-600 dark:text-zinc-300 font-medium">
                      Sponsor: {sPlan.name}
                    </span>
                    <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-50">
                      ${sPlan.priceMonthly}/mo · {sPlan.maxUnlocks === null ? 'Unlimited' : `${unlockedCount}/${sPlan.maxUnlocks}`}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    Sign in to unlock Studio
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Save your media kits, verify your channel, and read brand inquiries.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSignIn();
                    onClose();
                  }}
                  className="w-full py-2.5 px-4 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  Sign in with Google
                </button>
              </div>
            )}
          </div>

          {/* Workspace Tabs */}
          <nav className="space-y-1.5" aria-label="Workspace views">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 px-1 mb-2">
              Workspace Views
            </p>
            {navItems.map((item) => {
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-start gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                      : 'bg-white dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">{item.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight">
                      {item.label}
                    </span>
                    <span
                      className={`block text-xs mt-0.5 truncate ${
                        isCurrent
                          ? 'text-zinc-300 dark:text-zinc-600'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Appearance & Auth Actions */}
        <div className="pt-6 mt-6 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 transition-colors cursor-pointer"
          >
            <span>Studio Appearance</span>
            <span className="inline-flex items-center gap-1.5 font-mono-tabular">
              {darkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark Mode</span>
                </>
              )}
            </span>
          </button>

          {user && (
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
