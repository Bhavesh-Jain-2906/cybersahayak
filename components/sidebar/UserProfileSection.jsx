'use client';

import React from 'react';
import { Settings, LogOut } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import { useAuth } from '@/context/AuthContext';
import ThemeToggle from '@/components/ui/ThemeToggle';

export default function UserProfileSection() {
  const { setIsSettingsOpen, profileSettings } = useChat();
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
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`flex items-center justify-center w-8 h-8 rounded-full shrink-0 text-xs font-bold shadow-[0_2px_10px_rgba(244,114,182,0.18)] dark:shadow-none ${
            isAdmin
              ? 'bg-amber-100 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300'
              : 'bg-gradient-to-br from-pink-50 to-purple-50 dark:bg-none dark:bg-purple-500/15 border border-pink-200/90 dark:border-purple-400/30 text-[#DB2777] dark:text-purple-200'
          }`}
        >
          {initial}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-xs font-semibold truncate ${
                isAdmin ? 'text-amber-900 dark:text-amber-300' : 'text-slate-900 dark:text-zinc-100'
              }`}
            >
              {displayName}
            </span>
            {isAdmin && (
              <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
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
