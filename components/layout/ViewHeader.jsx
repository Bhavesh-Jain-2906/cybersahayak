'use client';

import React from 'react';
import { Menu, PanelLeftOpen } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { APP_CONFIG } from '@/lib/constants';

export default function ViewHeader({ title, subtitle, children }) {
  const {
    setIsMobileSidebarOpen,
    isDesktopSidebarOpen,
    toggleDesktopSidebar,
    setActiveView,
  } = useChat();

  return (
    <header className="h-14 border-b border-purple-200/60 dark:border-blue-950/70 bg-white/90 dark:bg-black/90 backdrop-blur-md px-3 md:px-6 flex items-center justify-between gap-3 shrink-0 z-10 dark:shadow-[0_4px_25px_rgba(0,0,0,0.9)]">
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Mobile Toggle */}
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="p-1.5 rounded-lg text-slate-700 hover:text-purple-700 dark:text-blue-300/80 dark:hover:text-blue-100 hover:bg-purple-50/85 dark:hover:bg-blue-950/50 border border-purple-200/60 dark:border-white/10 lg:hidden transition-colors"
          title="Open sidebar"
          aria-label="Open mobile sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Desktop Sidebar Toggle when collapsed */}
        {!isDesktopSidebarOpen && (
          <button
            onClick={toggleDesktopSidebar}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-700 hover:text-purple-700 dark:text-blue-300/80 dark:hover:text-blue-100 hover:bg-purple-50/85 dark:hover:bg-blue-950/50 border border-purple-200/60 dark:border-white/10 transition-colors"
            title="Show sidebar"
            aria-label="Show sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        {/* Title */}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-blue-100 truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-slate-600 dark:text-blue-300/50 hidden md:block truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {children}

        {/* Quick Ask AI button if not currently on chat view */}
        <button
          onClick={() => setActiveView('chat')}
          className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100/85 dark:bg-blue-600/10 dark:hover:bg-blue-600/20 text-purple-800 dark:text-blue-400 border border-purple-200/85 dark:border-blue-500/30 text-xs font-semibold transition-colors"
          title="Open AI Assistant"
        >
          <span>Ask AI</span>
        </button>

        {/* National Helpline Badge */}
        <a
          href={`tel:${APP_CONFIG.nationalHelpline}`}
          className="flex items-center px-2.5 py-1 rounded-full bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/20 text-xs font-semibold transition-colors shadow-sm dark:shadow-[0_0_12px_rgba(239,68,68,0.2)]"
          title="National Cyber Crime Reporting Helpline (India)"
        >
          <span className="font-mono">1930</span>
        </a>

        <ThemeToggle />
      </div>
    </header>
  );
}
