import React from 'react';
import { Briefcase, Globe, Home, Layers, User as UserIcon } from 'lucide-react';
import { AppViewTab } from './MenuDrawer';

interface MobileBottomNavProps {
  activeTab: AppViewTab;
  onSelectTab: (tab: AppViewTab) => void;
  unreadInquiriesCount: number;
}

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  unreadInquiriesCount,
}: MobileBottomNavProps) {
  const items: {
    id: AppViewTab;
    label: string;
    isActive: boolean;
    badgeCount?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'home',
      label: 'Home',
      isActive: activeTab === 'home',
      icon: Home,
    },
    {
      id: 'sponsors',
      label: 'Sponsors',
      isActive: activeTab === 'sponsors',
      icon: Globe,
    },
    {
      id: 'campaigns',
      label: 'Briefs',
      isActive: activeTab === 'campaigns',
      icon: Briefcase,
    },
    {
      id: 'studio',
      label: 'Studio',
      isActive: activeTab === 'studio' || activeTab === 'inbox',
      badgeCount: unreadInquiriesCount,
      icon: Layers,
    },
    {
      id: 'profile',
      label: 'Profile',
      isActive: activeTab === 'profile',
      icon: UserIcon,
    },
  ];

  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="md:hidden no-print fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-14 max-w-md mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={item.isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 transition-colors cursor-pointer ${
                item.isActive
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon className="w-[19px] h-[19px]" />
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span
                    aria-label={`${item.badgeCount} unread inquiries`}
                    className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white font-mono-tabular text-[9px] font-semibold leading-[15px] text-center"
                  >
                    {item.badgeCount > 9 ? '9+' : item.badgeCount}
                  </span>
                )}
              </span>
              <span
                className={`text-[10px] leading-tight tracking-tight whitespace-nowrap ${
                  item.isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
