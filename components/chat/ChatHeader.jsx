'use client';

import React from 'react';
import { Menu, PanelLeftOpen, SquarePen } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { APP_CONFIG } from '@/lib/constants';

export default function ChatHeader() {
  const {
    activeConversation,
    createNewChat,
    setIsMobileSidebarOpen,
    isDesktopSidebarOpen,
    toggleDesktopSidebar,
  } = useChat();

  return (
    <header className="relative h-14 border-b border-purple-200/55 dark:border-white/10 bg-white/80 dark:bg-[#06050B]/35 backdrop-blur-xl px-3 md:px-5 flex items-center justify-between gap-3 shrink-0 z-10 dark:shadow-none">
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Mobile Sidebar Toggle */}
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="p-1.5 rounded-lg text-slate-700 hover:text-purple-700 dark:text-purple-200/80 dark:hover:text-purple-100 hover:bg-purple-50/85 dark:hover:bg-purple-950/45 border border-purple-200/60 dark:border-white/10 lg:hidden transition-colors"
          title="Open sidebar"
          aria-label="Open mobile sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Desktop Sidebar Toggle Button (when collapsed) */}
        {!isDesktopSidebarOpen && (
          <button
            onClick={toggleDesktopSidebar}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-700 hover:text-purple-700 dark:text-purple-200/80 dark:hover:text-purple-100 hover:bg-purple-50/85 dark:hover:bg-purple-950/45 border border-purple-200/60 dark:border-white/10 transition-colors"
            title="Show sidebar"
            aria-label="Show sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        {/* Title */}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-purple-50 truncate">
            {activeConversation ? activeConversation.title : 'New Cybercrime Guidance Chat'}
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-purple-200/55 hidden sm:block truncate">
            Confidential & Secure AI Cybersecurity Guide
          </p>
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Official Portal Quick Link */}
        <a
          href={APP_CONFIG.officialPortal}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden md:inline-flex items-center px-2 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-purple-200/70 hover:text-[#9333EA] dark:hover:text-purple-100 hover:bg-purple-50/85 dark:hover:bg-purple-950/40 transition-colors"
          title="Visit official National Cyber Crime Reporting Portal"
        >
          <span>cybercrime.gov.in</span>
        </a>

        <div className="h-4 w-px bg-purple-200/75 dark:bg-purple-500/20 hidden sm:block" />

        <ThemeToggle className="hidden sm:inline-flex" />

        {/* New chat button on header */}
        <button
          onClick={createNewChat}
          className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-700 hover:text-[#9333EA] dark:text-purple-200/85 dark:hover:text-purple-100 hover:bg-purple-50/85 dark:hover:bg-purple-950/45 border border-purple-200/60 dark:border-white/10 transition-colors"
          title="Start new chat"
          aria-label="New chat"
        >
          <SquarePen className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
