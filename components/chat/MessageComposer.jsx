'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Send, CornerDownLeft, ShieldCheck } from 'lucide-react';
import { useChat } from '@/context/ChatContext';

export default function MessageComposer() {
  const { sendMessage, isLoading, activeId } = useChat();
  const [input, setInput] = useState('');
  const textareaRef = useRef(null);

  // Focus textarea when conversation changes
  useEffect(() => {
    textareaRef.current?.focus();
  }, [activeId]);

  // Auto-resize textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [input]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!input.trim() || isLoading) return;

    sendMessage(input.trim());
    setInput('');

    // Reset height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="relative z-10 w-full max-w-4xl mx-auto px-3 sm:px-4 pb-3 pt-2">
      {/* Input box with frosted white-and-pink glass translucency in light mode & dark noir in dark mode */}
      <form
        onSubmit={handleSubmit}
        className="relative flex flex-col rounded-2xl bg-gradient-to-br from-white/95 via-[#FFF3F8]/92 to-[#FCE7F3]/85 dark:bg-none dark:bg-[#0B0914]/75 backdrop-blur-xl border border-pink-200/90 dark:border-white/10 shadow-[0_10px_32px_rgba(244,114,182,0.15),0_4px_16px_rgba(168,85,247,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.65)] focus-within:border-pink-400 focus-within:dark:border-purple-400/50 focus-within:ring-2 focus-within:ring-pink-300/35 focus-within:dark:ring-purple-500/20 transition-all duration-200"
      >
        <div className="flex items-end gap-2 p-3">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            placeholder="Ask Connor about online scams, suspicious links, hacked accounts, or evidence preservation..."
            className="flex-1 max-h-44 resize-none bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-zinc-500 focus:outline-none leading-relaxed py-1 px-1 scrollbar-thin disabled:opacity-60"
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className={`flex items-center justify-center w-9 h-9 rounded-xl transition-all shrink-0 ${
              input.trim() && !isLoading
                ? 'bg-gradient-to-r from-[#EC4899] via-[#C084FC] to-[#9333EA] hover:from-[#DB2777] hover:to-[#7E22CE] dark:bg-none dark:bg-[#F4F4F5] dark:hover:bg-white text-white dark:text-[#09090B] shadow-[0_6px_18px_rgba(236,72,153,0.28)] dark:shadow-none active:scale-95'
                : 'bg-gradient-to-br from-pink-50 to-purple-50 dark:bg-none dark:bg-white/5 text-pink-400 dark:text-zinc-600 cursor-not-allowed border border-pink-200/85 dark:border-white/10'
            }`}
            title="Send message (Enter)"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        {/* Keyboard hints & safe notice */}
        <div className="flex items-center justify-between px-3.5 py-1.5 border-t border-pink-100 dark:border-white/10 bg-gradient-to-r from-white/50 via-[#FDF2F8]/80 to-white/50 dark:bg-none rounded-b-2xl text-[11px] text-slate-600 dark:text-zinc-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#DB2777] dark:text-purple-400 shrink-0" />
            <span className="hidden sm:inline">Zero-Credential Policy: Never disclose PINs, OTPs or Passwords</span>
            <span className="sm:hidden">Never share OTPs or PINs</span>
          </div>

          <div className="hidden sm:flex items-center gap-1">
            <span>Enter to send</span>
            <CornerDownLeft className="w-2.5 h-2.5" />
            <span className="mx-0.5">•</span>
            <span>Shift+Enter for newline</span>
          </div>
        </div>
      </form>

      {/* Legal & Educational Disclaimer */}
      <p className="mt-2 text-center text-[11px] text-slate-700 dark:text-zinc-400 drop-shadow-[0_1px_6px_rgba(255,255,255,0.95)] dark:drop-shadow-none">
        Connor is an informational guidance tool. For active financial fraud, dial{' '}
        <span className="font-semibold text-slate-900 dark:text-zinc-200">1930</span> or visit{' '}
        <a
          href="https://cybercrime.gov.in"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#9333EA] dark:text-purple-300 font-semibold underline underline-offset-2 hover:text-purple-900 dark:hover:text-purple-200"
        >
          cybercrime.gov.in
        </a>
        .
      </p>
    </div>
  );
}
