'use client';

import React, { useEffect } from 'react';
import { Trash2 } from 'lucide-react';
import { useChat } from '@/context/ChatContext';

export default function DeleteConversationModal() {
  const {
    pendingDeleteConversation,
    cancelDeleteConversation,
    confirmDeleteConversation,
  } = useChat();

  useEffect(() => {
    if (!pendingDeleteConversation) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        cancelDeleteConversation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingDeleteConversation, cancelDeleteConversation]);

  if (!pendingDeleteConversation) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
      onClick={cancelDeleteConversation}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-chat-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-gradient-to-b from-[#110C1D] via-[#09070F] to-[#050408] border border-purple-500/45 shadow-[0_24px_70px_rgba(0,0,0,0.95),0_0_42px_rgba(147,51,234,0.32)] overflow-hidden text-zinc-100"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-purple-600/20 border border-purple-400/40 flex items-center justify-center text-purple-300 shrink-0 shadow-[0_0_16px_rgba(168,85,247,0.28)]">
              <Trash2 className="w-5 h-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-purple-400">
                Permanent Action
              </div>
              <h3
                id="delete-chat-modal-title"
                className="text-base font-bold text-white mt-0.5"
              >
                Delete this chat?
              </h3>
            </div>
          </div>

          <div className="rounded-xl bg-black/60 border border-purple-500/25 px-3.5 py-2.5 text-xs text-purple-200 truncate">
            &ldquo;{pendingDeleteConversation.title}&rdquo;
          </div>

          <p className="text-xs leading-relaxed text-zinc-300">
            Connor will permanently forget this entire conversation, including previous follow-ups, uploaded file summaries, and pre-click scan history. This action cannot be undone.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-purple-500/20">
            <button
              type="button"
              onClick={cancelDeleteConversation}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#130F1F] hover:bg-[#1C162E] text-purple-200 border border-purple-500/30 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteConversation}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#7E22CE] hover:from-[#A855F7] hover:to-[#9333EA] text-white shadow-[0_6px_22px_rgba(147,51,234,0.45)] transition-all active:scale-95"
            >
              Delete Chat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
