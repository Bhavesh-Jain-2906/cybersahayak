'use client';

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  getConversations,
  updateConversationTitle,
  deleteConversation as deleteConversationFromDb,
} from '@/lib/supabase/db';

const ChatContext = createContext(null);

async function consumeSseStream(reader, onEvent) {
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const processFrames = (rawChunk, flush = false) => {
    buffer += rawChunk.replace(/\r\n/g, '\n');
    const blocks = buffer.split('\n\n');
    buffer = flush ? '' : blocks.pop() || '';

    for (const block of blocks) {
      if (!block.trim()) continue;
      let eventName = 'message';
      const dataLines = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (dataLines.length === 0) continue;
      const rawData = dataLines.join('\n');
      let parsed = rawData;
      try {
        parsed = JSON.parse(rawData);
      } catch {}
      onEvent(eventName, parsed);
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      const tail = decoder.decode();
      if (tail || buffer) {
        processFrames(tail, true);
      }
      break;
    }
    const textChunk = decoder.decode(value, { stream: true });
    processFrames(textChunk, false);
  }
}

export function ChatProvider({ children }) {
  const { supabase, user, profile, session } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [streamingStage, setStreamingStage] = useState('');
  const [isDbLoading, setIsDbLoading] = useState(false);
  const [error, setError] = useState(null); // { message, retryPrompt, targetConvId }
  const abortControllerRef = useRef(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [pendingDeleteConversation, setPendingDeleteConversation] = useState(null);
  const [activeView, setActiveView] = useState('chat'); // 'chat' | 'dashboard' | 'awareness' | 'quiz' | 'resources'

  const [profileSettings, setProfileSettings] = useState({
    displayName: 'Digital Citizen',
    primaryBank: 'State Bank of India',
    emergencyContact: '',
    conversationTone: 'calm_practical',
  });

  const [quizStats, setQuizStats] = useState({
    completed: false,
    score: 0,
    total: 8,
    lastCompletedDate: null,
  });

  const [recentlyViewedArticles, setRecentlyViewedArticles] = useState(['upi-fraud', 'phishing']);
  const [mounted, setMounted] = useState(false);

  // Sync profile display name when user/profile changes
  useEffect(() => {
    if (profile?.name || user?.user_metadata?.name) {
      const activeName = profile?.name || user?.user_metadata?.name;
      setProfileSettings((prev) => ({
        ...prev,
        displayName: activeName,
      }));
    }
  }, [profile, user]);

  // Load user's conversations from Supabase PostgreSQL whenever user logs in
  const loadConversationsFromDb = useCallback(async () => {
    if (!supabase || !user) {
      setConversations([]);
      setActiveId(null);
      return;
    }

    setIsDbLoading(true);
    try {
      const dbConversations = await getConversations(supabase);
      setConversations(dbConversations);
      if (dbConversations.length > 0) {
        // Default to the most recent conversation if none selected
        setActiveId((prevId) => {
          if (prevId && dbConversations.some((c) => c.id === prevId)) {
            return prevId;
          }
          return dbConversations[0].id;
        });
      } else {
        setActiveId(null);
      }
    } catch (err) {
      console.error('[ChatContext] Failed to load conversations from Supabase:', err);
    } finally {
      setIsDbLoading(false);
    }
  }, [supabase, user]);

  useEffect(() => {
    loadConversationsFromDb();
  }, [loadConversationsFromDb]);

  // Hydrate local UI preferences
  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem('connor_profile') || localStorage.getItem('cybersahayak_profile');
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        setProfileSettings((prev) => ({
          ...prev,
          ...parsed,
          displayName: profile?.name || user?.user_metadata?.name || parsed.displayName || 'Digital Citizen',
        }));
      }
      const savedQuiz = localStorage.getItem('connor_quiz') || localStorage.getItem('cybersahayak_quiz');
      if (savedQuiz) {
        setQuizStats(JSON.parse(savedQuiz));
      }
      const savedArticles = localStorage.getItem('connor_viewed_articles') || localStorage.getItem('cybersahayak_viewed_articles');
      if (savedArticles) {
        setRecentlyViewedArticles(JSON.parse(savedArticles));
      }
    } catch {
      // Ignore localStorage exceptions
    }

    setMounted(true);
  }, [profile, user]);

  // Save profile updates
  const updateProfileSettings = useCallback((newSettings) => {
    setProfileSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      try {
        localStorage.setItem('connor_profile', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  // Save quiz result
  const recordQuizResult = useCallback((score, total) => {
    const newStats = {
      completed: true,
      score,
      total,
      lastCompletedDate: new Date().toISOString(),
    };
    setQuizStats(newStats);
    try {
      localStorage.setItem('connor_quiz', JSON.stringify(newStats));
    } catch {}
  }, []);

  // Track viewed article
  const recordArticleView = useCallback((articleId) => {
    setRecentlyViewedArticles((prev) => {
      const filtered = prev.filter((id) => id !== articleId);
      const updated = [articleId, ...filtered].slice(0, 5);
      try {
        localStorage.setItem('connor_viewed_articles', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  // Current active conversation
  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeId) || null;
  }, [conversations, activeId]);

  // Filtered conversations by search query
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const q = searchQuery.toLowerCase().trim();
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.messages || []).some((m) => m.content && m.content.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  // Create a brand new chat
  const createNewChat = useCallback(() => {
    setActiveId(null);
    setActiveView('chat');
    setError(null);
    setIsMobileSidebarOpen(false);
  }, []);

  // Select an existing chat
  const selectConversation = useCallback((id) => {
    setActiveId(id);
    setError(null);
    setIsMobileSidebarOpen(false);
  }, []);

  // Rename a conversation in Supabase & local state
  const renameConversation = useCallback(
    async (id, newTitle) => {
      if (!newTitle || !newTitle.trim()) return;
      const cleanTitle = newTitle.trim();

      // Optimistic local update
      setConversations((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, title: cleanTitle, updatedAt: new Date().toISOString() } : c
        )
      );

      // Persist in Supabase
      if (supabase) {
        try {
          await updateConversationTitle(supabase, id, cleanTitle);
        } catch (err) {
          console.error('[ChatContext] Failed to rename conversation in Supabase:', err);
        }
      }
    },
    [supabase]
  );

  // Delete a conversation in Supabase & local state
  const deleteConversation = useCallback(
    async (id) => {
      // Optimistic local update
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (activeId === id) {
          setActiveId(next.length > 0 ? next[0].id : null);
        }
        return next;
      });
      setError(null);

      // Persist deletion in Supabase (cascades to messages)
      if (supabase) {
        try {
          await deleteConversationFromDb(supabase, id);
        } catch (err) {
          console.error('[ChatContext] Failed to delete conversation in Supabase:', err);
        }
      }
    },
    [activeId, supabase]
  );

  // Request, cancel, and confirm centered Delete Chat modal actions
  const requestDeleteConversation = useCallback((conversation) => {
    if (conversation?.id) {
      setPendingDeleteConversation(conversation);
    }
  }, []);

  const cancelDeleteConversation = useCallback(() => {
    setPendingDeleteConversation(null);
  }, []);

  const confirmDeleteConversation = useCallback(async () => {
    if (!pendingDeleteConversation?.id) return;
    const idToDelete = pendingDeleteConversation.id;
    setPendingDeleteConversation(null);
    await deleteConversation(idToDelete);
  }, [pendingDeleteConversation, deleteConversation]);

  // Clear all conversations for the user
  const clearAllConversations = useCallback(async () => {
    const idsToDelete = conversations.map((c) => c.id);
    setConversations([]);
    setActiveId(null);
    setError(null);

    if (supabase && idsToDelete.length > 0) {
      try {
        await supabase.from('conversations').delete().in('id', idsToDelete);
      } catch (err) {
        console.error('[ChatContext] Failed to clear all conversations:', err);
      }
    }
  }, [conversations, supabase]);

  // Toggle desktop sidebar
  const toggleDesktopSidebar = useCallback(() => {
    setIsDesktopSidebarOpen((prev) => !prev);
  }, []);

  // Helper to generate a clean title from the prompt
  const generateTitle = (text) => {
    const cleaned = text.trim().replace(/\s+/g, ' ');
    if (cleaned.length <= 34) return cleaned;
    return cleaned.slice(0, 34) + '...';
  };

  // Clear current error state
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Abort active AI response stream cleanly
  const stopGenerating = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  // Send a user message (optionally with uploaded files) to the live LangGraph AI backend via SSE streaming
  const sendMessage = async (content, files = []) => {
    const fileList = Array.isArray(files) ? files : [];
    const hasFiles = fileList.length > 0;
    const rawTrimmed = typeof content === 'string' ? content.trim() : '';

    if ((!rawTrimmed && !hasFiles) || isLoading) return;

    const trimmed =
      rawTrimmed ||
      `Please analyze the attached file(s) (${fileList.map((f) => f.name).join(', ')}) for potential scams, suspicious links, or security risks and guide me on what to do next.`;
    setError(null);

    let targetConvId = activeId;
    let currentHistory = [];

    const tempUserMsgId = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'msg-' + Date.now() + '-user';

    const optimisticAttachments = fileList.map((f) => ({
      name: f.name,
      size: f.size,
      kind: f.type?.startsWith('image/') ? 'image' : 'document',
    }));

    const userMessage = {
      id: tempUserMsgId,
      role: 'user',
      content: trimmed,
      attachments: optimisticAttachments,
      createdAt: new Date().toISOString(),
    };

    const titleSeed = rawTrimmed || fileList[0]?.name || trimmed;

    // If currently no active conversation, create one locally with UUID
    if (!targetConvId || !conversations.some((c) => c.id === targetConvId)) {
      targetConvId = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'conv-' + Date.now();

      const newConv = {
        id: targetConvId,
        title: generateTitle(titleSeed),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [userMessage],
        clarificationsAsked: [],
      };

      setConversations((prev) => [newConv, ...prev]);
      setActiveId(targetConvId);
      currentHistory = [];
    } else {
      const existingConv = conversations.find((c) => c.id === targetConvId);
      currentHistory = existingConv ? existingConv.messages || [] : [];

      const isAlreadyLastMsg =
        existingConv &&
        existingConv.messages.length > 0 &&
        existingConv.messages[existingConv.messages.length - 1].role === 'user' &&
        existingConv.messages[existingConv.messages.length - 1].content === trimmed &&
        !hasFiles;

      if (!isAlreadyLastMsg) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  updatedAt: new Date().toISOString(),
                  messages: [...(c.messages || []), userMessage],
                }
              : c
          )
        );
      }
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsLoading(true);
    setStreamingStage(hasFiles ? 'Inspecting files & pre-click links...' : 'Connecting to Connor...');

    const tempAssistantMsgId = 'stream-' + Date.now() + '-assistant';
    let insertedStreamingMsg = false;
    let streamedText = '';
    let streamMeta = {
      conversationId: targetConvId,
      userMessageId: tempUserMsgId,
      attachments: optimisticAttachments,
      scanReport: null,
    };

    const applyFinalAssistantPayload = (data) => {
      const actualConvId = data.conversationId || streamMeta.conversationId || targetConvId;

      const finalAssistantMsg = {
        id: data.assistantMessageId || tempAssistantMsgId,
        role: 'assistant',
        content: data.response,
        isStreaming: false,
        createdAt: new Date().toISOString(),
        ragUsed: Boolean(data.ragUsed),
        webUsed: Boolean(data.webUsed),
        retrievedSources: data.retrievedSources || [],
        webSources: data.webSources || [],
        scanReport: data.scanReport || streamMeta.scanReport || null,
        attachmentsAnalyzed: data.attachments || streamMeta.attachments || [],
        intent: data.intent,
        metadata: data.metadata,
      };

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === targetConvId || c.id === actualConvId) {
            const nextClarifications = Array.isArray(data.clarificationsAsked)
              ? Array.from(new Set([...(c.clarificationsAsked || []), ...data.clarificationsAsked]))
              : c.clarificationsAsked || [];

            const updatedMessages = (c.messages || []).map((m) => {
              if (m.id === tempUserMsgId || m.id === streamMeta.userMessageId) {
                return {
                  ...m,
                  id: data.userMessageId || m.id,
                  attachments: Array.isArray(data.attachments) ? data.attachments : m.attachments,
                };
              }
              if (m.id === tempAssistantMsgId) {
                return finalAssistantMsg;
              }
              return m;
            });

            const finalMessages = updatedMessages.some((m) => m.id === finalAssistantMsg.id)
              ? updatedMessages
              : [...updatedMessages, finalAssistantMsg];

            return {
              ...c,
              id: actualConvId,
              updatedAt: new Date().toISOString(),
              messages: finalMessages,
              clarificationsAsked: nextClarifications,
            };
          }
          return c;
        })
      );

      if (actualConvId !== targetConvId) {
        setActiveId(actualConvId);
      }
    };

    try {
      const activeConv = conversations.find((c) => c.id === targetConvId);
      const priorClarifications = activeConv?.clarificationsAsked || [];

      const formattedHistory = currentHistory
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const headers = {
        Accept: 'text/event-stream',
      };
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      let res;
      if (hasFiles) {
        const formData = new FormData();
        formData.append(
          'payload',
          JSON.stringify({
            message: rawTrimmed,
            conversationId: targetConvId,
            history: formattedHistory,
            clarificationsAsked: priorClarifications,
            stream: true,
          })
        );
        fileList.forEach((f) => formData.append('files', f));
        res = await fetch('/api/chat', {
          method: 'POST',
          headers,
          body: formData,
          signal: controller.signal,
        });
      } else {
        headers['Content-Type'] = 'application/json';
        res = await fetch('/api/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            message: trimmed,
            conversationId: targetConvId,
            history: formattedHistory,
            clarificationsAsked: priorClarifications,
            stream: true,
          }),
          signal: controller.signal,
        });
      }

      const resContentType = (res.headers.get('content-type') || '').toLowerCase();

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with status ${res.status}`);
      }

      if (resContentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        let receivedDoneEvent = false;
        let streamErrorMsg = '';

        await consumeSseStream(reader, (eventName, payload) => {
          if (eventName === 'meta' && payload && typeof payload === 'object') {
            streamMeta = {
              conversationId: payload.conversationId || targetConvId,
              userMessageId: payload.userMessageId || tempUserMsgId,
              attachments: Array.isArray(payload.attachments) ? payload.attachments : optimisticAttachments,
              scanReport: payload.scanReport || null,
            };

            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== targetConvId && c.id !== streamMeta.conversationId) return c;
                return {
                  ...c,
                  id: streamMeta.conversationId,
                  messages: (c.messages || []).map((m) =>
                    m.id === tempUserMsgId
                      ? { ...m, id: streamMeta.userMessageId, attachments: streamMeta.attachments }
                      : m
                  ),
                };
              })
            );
          } else if (eventName === 'stage' && payload?.stage) {
            setStreamingStage(payload.stage);
          } else if (eventName === 'token' && typeof payload?.text === 'string' && payload.text.length > 0) {
            streamedText += payload.text;
            const currentText = streamedText;
            const firstChunk = !insertedStreamingMsg;
            insertedStreamingMsg = true;

            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== targetConvId && c.id !== streamMeta.conversationId) return c;
                const msgs = c.messages || [];
                if (firstChunk && !msgs.some((m) => m.id === tempAssistantMsgId)) {
                  return {
                    ...c,
                    messages: [
                      ...msgs,
                      {
                        id: tempAssistantMsgId,
                        role: 'assistant',
                        content: currentText,
                        isStreaming: true,
                        scanReport: streamMeta.scanReport,
                        attachmentsAnalyzed: streamMeta.attachments,
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  };
                }
                return {
                  ...c,
                  messages: msgs.map((m) =>
                    m.id === tempAssistantMsgId
                      ? { ...m, content: currentText, scanReport: streamMeta.scanReport || m.scanReport }
                      : m
                  ),
                };
              })
            );
          } else if (eventName === 'done' && payload && typeof payload === 'object') {
            receivedDoneEvent = true;
            applyFinalAssistantPayload(payload);
          } else if (eventName === 'error') {
            streamErrorMsg = payload?.error || 'Response stream failed.';
          }
        });

        if (streamErrorMsg) {
          throw new Error(streamErrorMsg);
        }

        if (!receivedDoneEvent && !controller.signal.aborted && streamedText) {
          applyFinalAssistantPayload({
            response: streamedText,
            conversationId: streamMeta.conversationId,
            userMessageId: streamMeta.userMessageId,
            attachments: streamMeta.attachments,
            scanReport: streamMeta.scanReport,
          });
        }
      } else {
        // Fallback standard JSON parsing
        const data = await res.json().catch(() => ({}));
        if (!data.success) {
          throw new Error(data.error || `Server responded with status ${res.status}`);
        }
        applyFinalAssistantPayload(data);
      }
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        // User intentionally stopped generation: finalize any partial text cleanly without showing an error
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConvId && c.id !== streamMeta.conversationId) return c;
            return {
              ...c,
              messages: (c.messages || []).map((m) =>
                m.id === tempAssistantMsgId ? { ...m, isStreaming: false } : m
              ),
            };
          })
        );
      } else {
        // Clean up empty streaming placeholder if an error occurred before finishing
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConvId && c.id !== streamMeta.conversationId) return c;
            return {
              ...c,
              messages: (c.messages || []).filter((m) => m.id !== tempAssistantMsgId || Boolean(m.content?.trim())),
            };
          })
        );
        setError({
          message: err.message || 'Failed to connect to Connor AI assistant.',
          retryPrompt: rawTrimmed,
          retryFiles: fileList,
          targetConvId: targetConvId,
        });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsLoading(false);
      setStreamingStage('');
    }
  };

  // Retry failed prompt
  const retryLastMessage = useCallback(() => {
    if (!error || (!error.retryPrompt && !error.retryFiles?.length)) return;
    const promptToRetry = error.retryPrompt || '';
    const filesToRetry = error.retryFiles || [];
    setError(null);
    sendMessage(promptToRetry, filesToRetry);
  }, [error, sendMessage]);

  // Start chat with prompt
  const startChatWithPrompt = useCallback(
    (prompt) => {
      setActiveView('chat');
      setActiveId(null);
      setError(null);
      setIsMobileSidebarOpen(false);
      sendMessage(prompt);
    },
    [sendMessage]
  );

  const contextValue = useMemo(
    () => ({
      conversations,
      filteredConversations,
      activeId,
      activeConversation,
      searchQuery,
      setSearchQuery,
      isLoading,
      streamingStage,
      isDbLoading,
      error,
      clearError,
      retryLastMessage,
      stopGenerating,
      isMobileSidebarOpen,
      setIsMobileSidebarOpen,
      isDesktopSidebarOpen,
      toggleDesktopSidebar,
      isSettingsOpen,
      setIsSettingsOpen,
      pendingDeleteConversation,
      requestDeleteConversation,
      cancelDeleteConversation,
      confirmDeleteConversation,
      activeView,
      setActiveView,
      profileSettings,
      updateProfileSettings,
      quizStats,
      recordQuizResult,
      recentlyViewedArticles,
      recordArticleView,
      startChatWithPrompt,
      createNewChat,
      selectConversation,
      renameConversation,
      deleteConversation,
      clearAllConversations,
      sendMessage,
      loadConversationsFromDb,
      mounted,
    }),
    [
      conversations,
      filteredConversations,
      activeId,
      activeConversation,
      searchQuery,
      isLoading,
      streamingStage,
      isDbLoading,
      error,
      clearError,
      retryLastMessage,
      stopGenerating,
      isMobileSidebarOpen,
      isDesktopSidebarOpen,
      toggleDesktopSidebar,
      isSettingsOpen,
      pendingDeleteConversation,
      requestDeleteConversation,
      cancelDeleteConversation,
      confirmDeleteConversation,
      activeView,
      profileSettings,
      updateProfileSettings,
      quizStats,
      recordQuizResult,
      recentlyViewedArticles,
      recordArticleView,
      startChatWithPrompt,
      createNewChat,
      selectConversation,
      renameConversation,
      deleteConversation,
      clearAllConversations,
      sendMessage,
      loadConversationsFromDb,
      mounted,
    ]
  );

  return <ChatContext.Provider value={contextValue}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}
