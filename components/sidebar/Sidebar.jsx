'use client';

import React, { useEffect } from 'react';
import { PanelLeftClose, Plus, X } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import { useAuth } from '@/context/AuthContext';
import ChatHistoryList from './ChatHistoryList';
import UserProfileSection from './UserProfileSection';

export default function Sidebar() {
  const {
    createNewChat,
    searchQuery,
    setSearchQuery,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    isDesktopSidebarOpen,
    toggleDesktopSidebar,
    activeView,
    setActiveView,
    quizStats,
    activeConversation,
  } = useChat();

  const { isAdmin } = useAuth();

  // Keyboard shortcut listener for Ctrl+K / Cmd+K to start New Chat
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        createNewChat();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [createNewChat]);

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setIsMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 flex flex-col h-full bg-gradient-to-b from-white/95 via-[#FFF2F8]/90 to-[#FCE7F3]/85 dark:bg-none dark:bg-[#06050B]/40 backdrop-blur-xl border-r border-pink-200/75 dark:border-r-0 transition-all duration-300 ease-in-out ${
          isMobileSidebarOpen
            ? 'w-72 md:w-80 translate-x-0 shadow-2xl'
            : '-translate-x-full lg:translate-x-0'
        } ${
          isDesktopSidebarOpen
            ? 'lg:w-72 md:lg:w-80 lg:opacity-100'
            : 'lg:w-0 lg:opacity-0 lg:pointer-events-none lg:border-r-0 lg:overflow-hidden'
        }`}
      >
        {/* Header / Brand */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-transparent shrink-0">
          <div className="min-w-0">
            <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white truncate block">
              Connor
            </span>
            <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-tight truncate mt-0.5">
              Cybercrime Assistance & Safety
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Desktop collapse button */}
            <button
              onClick={toggleDesktopSidebar}
              className="hidden lg:inline-flex items-center justify-center p-1.5 rounded-lg text-slate-500 hover:text-pink-600 dark:text-zinc-400 dark:hover:text-white hover:bg-pink-50/90 dark:hover:bg-white/10 transition-colors"
              title="Hide sidebar"
              aria-label="Hide sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>

            {/* Mobile close button */}
            <button
              onClick={() => setIsMobileSidebarOpen(false)}
              className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-500 hover:text-pink-600 dark:text-zinc-400 dark:hover:text-white hover:bg-pink-50/90 dark:hover:bg-white/10 lg:hidden transition-colors"
              title="Close sidebar"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Sections (never clip Admin Console on shorter screens) */}
        <nav aria-label="Main Navigation" className="px-2.5 pt-0.5 pb-1.5 space-y-0.5 shrink-0">
          <button
            onClick={() => {
              setActiveView('chat');
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              activeView === 'chat'
                ? 'bg-gradient-to-r from-white via-pink-50/95 to-purple-50/90 dark:bg-none dark:bg-[#241B35]/70 text-purple-950 dark:text-white border-pink-300/80 dark:border-purple-400/30 shadow-[0_2px_10px_rgba(244,114,182,0.14)] dark:shadow-none font-semibold'
                : 'border-transparent text-slate-800 dark:text-zinc-400 hover:bg-pink-50/75 dark:hover:bg-white/5 hover:text-purple-950 dark:hover:text-zinc-100'
            }`}
          >
            <span className="truncate">AI Assistant</span>
            {activeConversation && (
              <span className="ml-auto text-[10px] font-medium text-pink-600 dark:text-purple-300 shrink-0">
                Active
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveView('dashboard');
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              activeView === 'dashboard'
                ? 'bg-gradient-to-r from-white via-pink-50/95 to-purple-50/90 dark:bg-none dark:bg-[#241B35]/70 text-purple-950 dark:text-white border-pink-300/80 dark:border-purple-400/30 shadow-[0_2px_10px_rgba(244,114,182,0.14)] dark:shadow-none font-semibold'
                : 'border-transparent text-slate-800 dark:text-zinc-400 hover:bg-pink-50/75 dark:hover:bg-white/5 hover:text-purple-950 dark:hover:text-zinc-100'
            }`}
          >
            <span className="truncate">Protection Hub</span>
          </button>

          <button
            onClick={() => {
              setActiveView('scanner');
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              activeView === 'scanner'
                ? 'bg-gradient-to-r from-white via-pink-50/95 to-purple-50/90 dark:bg-none dark:bg-[#241B35]/70 text-purple-950 dark:text-white border-pink-300/80 dark:border-purple-400/30 shadow-[0_2px_10px_rgba(244,114,182,0.14)] dark:shadow-none font-semibold'
                : 'border-transparent text-slate-800 dark:text-zinc-400 hover:bg-pink-50/75 dark:hover:bg-white/5 hover:text-purple-950 dark:hover:text-zinc-100'
            }`}
          >
            <span className="truncate">Link &amp; File Scanner</span>
          </button>

          <button
            onClick={() => {
              setActiveView('awareness');
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              activeView === 'awareness'
                ? 'bg-gradient-to-r from-white via-pink-50/95 to-purple-50/90 dark:bg-none dark:bg-[#241B35]/70 text-purple-950 dark:text-white border-pink-300/80 dark:border-purple-400/30 shadow-[0_2px_10px_rgba(244,114,182,0.14)] dark:shadow-none font-semibold'
                : 'border-transparent text-slate-800 dark:text-zinc-400 hover:bg-pink-50/75 dark:hover:bg-white/5 hover:text-purple-950 dark:hover:text-zinc-100'
            }`}
          >
            <span className="truncate">Cyber Awareness</span>
            <span className="ml-auto text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20 shrink-0">
              10
            </span>
          </button>

          <button
            onClick={() => {
              setActiveView('quiz');
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              activeView === 'quiz'
                ? 'bg-gradient-to-r from-white via-pink-50/95 to-purple-50/90 dark:bg-none dark:bg-[#241B35]/70 text-purple-950 dark:text-white border-pink-300/80 dark:border-purple-400/30 shadow-[0_2px_10px_rgba(244,114,182,0.14)] dark:shadow-none font-semibold'
                : 'border-transparent text-slate-800 dark:text-zinc-400 hover:bg-pink-50/75 dark:hover:bg-white/5 hover:text-purple-950 dark:hover:text-zinc-100'
            }`}
          >
            <span className="truncate">Safety Quiz</span>
            {quizStats?.completed && (
              <span className="ml-auto text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20 shrink-0">
                {quizStats.score}/{quizStats.total}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveView('resources');
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              activeView === 'resources'
                ? 'bg-gradient-to-r from-white via-pink-50/95 to-purple-50/90 dark:bg-none dark:bg-[#241B35]/70 text-purple-950 dark:text-white border-pink-300/80 dark:border-purple-400/30 shadow-[0_2px_10px_rgba(244,114,182,0.14)] dark:shadow-none font-semibold'
                : 'border-transparent text-slate-800 dark:text-zinc-400 hover:bg-pink-50/75 dark:hover:bg-white/5 hover:text-purple-950 dark:hover:text-zinc-100'
            }`}
          >
            <span className="truncate">Help & Resources</span>
          </button>

          {isAdmin && (
            <button
              onClick={() => {
                setActiveView('admin');
                setIsMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                activeView === 'admin'
                  ? 'bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-300 border-red-300 dark:border-red-500/45 font-semibold shadow-sm dark:shadow-none'
                  : 'border-transparent text-red-600 dark:text-red-400 hover:bg-red-50/80 dark:hover:bg-red-500/10 hover:text-red-700 dark:hover:text-red-300'
              }`}
            >
              <span className="truncate font-semibold">Admin Console</span>
              <span className="ml-auto text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/35">
                ROOT
              </span>
            </button>
          )}
        </nav>

        {/* Conversations Header with simple + icon button */}
        <div className="px-3 pt-1.5 pb-1.5 shrink-0">
          <div className="border-t border-pink-200/70 dark:border-white/10 pt-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
              Conversations
            </span>
            <button
              onClick={createNewChat}
              className="inline-flex items-center justify-center p-1 rounded-lg text-slate-600 hover:text-pink-600 dark:text-zinc-400 dark:hover:text-white hover:bg-pink-50/90 dark:hover:bg-white/10 transition-colors"
              title="New conversation"
              aria-label="New conversation"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Conversations Input */}
        <div className="px-3 pb-2 shrink-0">
          <div className="relative flex items-center">
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg bg-white/90 dark:bg-[#0A0812]/60 border border-pink-200/85 dark:border-white/10 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-pink-400/25 focus:border-pink-400 dark:focus:ring-0 dark:focus:border-purple-400/50 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 px-1 py-0.5 text-[10px] font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Chat History List */}
        <div className="flex-1 min-h-[160px] overflow-y-auto px-2.5 pb-2 scrollbar-thin">
          <ChatHistoryList />
        </div>

        {/* User Profile & Settings Footer */}
        <UserProfileSection />
      </aside>
    </>
  );
}
