'use client';

import React from 'react';
import { Settings, LogOut } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import { useAuth } from '@/context/AuthContext';
import ThemeToggle from '@/components/ui/ThemeToggle';

export default function UserProfileSection() {
  const { setIsSettingsOpen, setActiveView, setIsMobileSidebarOpen, profileSettings } = useChat();
  const { user, profile, signOut, isAdmin } = useAuth();

  const displayName = isAdmin
    ? 'System Administrator'
    : profile?.name ||
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      profileSettings?.displayName ||
      'Digital Citizen';
  const displayEmail = user?.email || (profileSettings?.primaryBank ? `${profileSettings.primaryBank} User` : 'Protected Session');
  const initial = (displayName || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="border-t border-pink-200/70 dark:border-white/10 p-3 flex items-center justify-between gap-2 bg-gradient-to-r from-white/85 via-[#FDF2F8]/85 to-white/85 dark:bg-none dark:bg-transparent">
      <div
        onClick={() => {
          if (isAdmin) {
            setActiveView('admin');
            setIsMobileSidebarOpen(false);
          }
        }}
        title={isAdmin ? 'Open Admin Console' : undefined}
        className={`flex items-center gap-2.5 min-w-0 ${isAdmin ? 'cursor-pointer group' : ''}`}
      >
        <div
          className={`flex items-center justify-center w-8 h-8 rounded-full shrink-0 text-xs font-bold shadow-[0_2px_10px_rgba(244,114,182,0.18)] dark:shadow-none ${
            isAdmin
              ? 'bg-red-100 dark:bg-red-500/15 border border-red-300 dark:border-red-500/45 text-red-700 dark:text-red-400'
              : 'bg-gradient-to-br from-pink-50 to-purple-50 dark:bg-none dark:bg-purple-500/15 border border-pink-200/90 dark:border-purple-400/30 text-[#DB2777] dark:text-purple-200'
          }`}
        >
          {initial}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-xs font-semibold truncate ${
                isAdmin ? 'text-red-600 dark:text-red-400 group-hover:text-red-500 dark:group-hover:text-red-300' : 'text-slate-900 dark:text-zinc-100'
              }`}
            >
              {displayName}
            </span>
            {isAdmin && (
              <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/35">
                ADMIN
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-zinc-400 truncate">
            {displayEmail}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        <ThemeToggle />
        <button
          onClick={() => setIsSettingsOpen(true)}
          className="p-1.5 rounded-lg text-slate-600 hover:text-pink-600 dark:text-zinc-400 dark:hover:text-white hover:bg-pink-50/90 dark:hover:bg-white/10 transition-colors"
          title="Settings & Profile"
          aria-label="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
        <button
          onClick={signOut}
          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 dark:text-zinc-400 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
          title="Sign Out"
          aria-label="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
