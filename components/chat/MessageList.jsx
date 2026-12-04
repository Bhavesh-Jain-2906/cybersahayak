'use client';

import React, { useEffect, useRef } from 'react';
import { useChat } from '@/context/ChatContext';
import WelcomeScreen from './WelcomeScreen';
import UserMessage from './UserMessage';
import AssistantMessage from './AssistantMessage';
import LoadingIndicator from './LoadingIndicator';

export default function MessageList() {
  const { activeConversation, activeId, isLoading, streamingStage, error, clearError, retryLastMessage } = useChat();
  const containerRef = useRef(null);
  const messageRefs = useRef(new Map());
  const prevStateRef = useRef({ convId: null, count: 0, lastRole: null, wasLoading: false });
  const userScrolledDuringTurnRef = useRef(false);
  const prevObservedScrollTopRef = useRef(0);

  const messages = activeConversation?.messages || [];
  const hasStreamingMessage = messages.some((m) => m.isStreaming);
  const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
  const lastContentLen = lastMsg?.content?.length || 0;

  // Detect manual upward scrollbar drag so programmatic downward scroll never fights user reading
  const handleContainerScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const currentTop = el.scrollTop;
    if (currentTop < prevObservedScrollTopRef.current - 6) {
      userScrolledDuringTurnRef.current = true;
    }
    prevObservedScrollTopRef.current = currentTop;
  };

  // Smart chat scroll anchoring:
  // - When the user sends a prompt or an error shows, scroll cleanly to show their message & loading/retry indicator.
  // - When Connor begins or finishes an assistant reply, align up to the TOP of that reply (and stop there so Step 1 stays in view).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prev = prevStateRef.current;
    const convChanged = prev.convId !== activeId;
    const countChanged = prev.count !== messages.length;
    const lastRole = lastMsg?.role || null;
    const startedLoading = !prev.wasLoading && isLoading;

    if (convChanged || (countChanged && lastRole === 'user') || startedLoading) {
      userScrolledDuringTurnRef.current = false;
    }

    prevStateRef.current = {
      convId: activeId,
      count: messages.length,
      lastRole,
      wasLoading: isLoading,
    };

    if (userScrolledDuringTurnRef.current) return;

    if (error || (isLoading && !hasStreamingMessage) || lastRole === 'user') {
      const targetTop = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTo({ top: targetTop, behavior: convChanged ? 'auto' : 'smooth' });
      return;
    }

    if (lastRole === 'assistant' && lastMsg?.id) {
      const msgNode = messageRefs.current.get(lastMsg.id);
      if (msgNode) {
        const anchorTarget = Math.max(0, msgNode.offsetTop - 16);
        // If user already sits at or below Connor's response start (e.g. reading further down), never yank them back
        if (!convChanged && el.scrollTop >= anchorTarget) return;

        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        const desiredTop = Math.max(0, Math.min(anchorTarget, maxScroll));
        el.scrollTo({ top: desiredTop, behavior: convChanged || hasStreamingMessage ? 'auto' : 'smooth' });
      }
    }
  }, [activeId, messages.length, lastMsg?.id, lastMsg?.role, lastContentLen, hasStreamingMessage, isLoading, error]);

  if (messages.length === 0 && !error) {
    return (
      <div className="relative z-10 flex-1 overflow-y-auto">
        <WelcomeScreen />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleContainerScroll}
      onWheel={() => {
        userScrolledDuringTurnRef.current = true;
      }}
      onTouchMove={() => {
        userScrolledDuringTurnRef.current = true;
      }}
      className="relative z-10 flex-1 overflow-y-auto py-4 space-y-2 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800"
    >
      {messages.map((message) => (
        <div
          key={message.id}
          ref={(node) => {
            if (node) {
              messageRefs.current.set(message.id, node);
            } else {
              messageRefs.current.delete(message.id);
            }
          }}
        >
          {message.role === 'user' ? (
            <UserMessage message={message} />
          ) : (
            <AssistantMessage message={message} />
          )}
        </div>
      ))}

      {isLoading && !hasStreamingMessage && <LoadingIndicator stageText={streamingStage} />}

      {/* Error State Banner with Retry */}
      {error && (
        <div className="px-4 md:px-6 py-2 animate-fade-in">
          <div className="max-w-2xl mx-auto p-4 rounded-xl bg-red-500/10 dark:bg-red-950/20 border border-red-500/30 dark:border-red-500/40 shadow-sm dark:shadow-[0_0_20px_rgba(239,68,68,0.2)] flex items-start justify-between gap-3">
            <div>
              <h4 className="text-xs font-semibold text-red-700 dark:text-red-300">
                Response Generation Interrupted
              </h4>
              <p className="mt-0.5 text-xs text-red-600/90 dark:text-red-400 leading-relaxed">
                {error.message}
              </p>
              {error.retryPrompt && (
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    onClick={retryLastMessage}
                    className="inline-flex items-center px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium text-xs shadow-sm transition-colors"
                  >
                    Retry Request
                  </button>
                  <button
                    onClick={clearError}
                    className="px-2.5 py-1 rounded-lg border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300 hover:bg-red-100/50 dark:hover:bg-red-900/30 transition-colors"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={clearError}
              className="px-2 py-1 rounded text-[11px] font-medium text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-200"
              title="Dismiss error"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <div className="h-4" />
    </div>
  );
}
