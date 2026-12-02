'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useChat } from '@/context/ChatContext';

export default function ConversationItem({ conversation }) {
  const { activeId, selectConversation, renameConversation, deleteConversation } = useChat();
  const isActive = activeId === conversation.id;

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(conversation.title);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSaveRename = (e) => {
    e.stopPropagation();
    if (editTitle.trim()) {
      renameConversation(conversation.id, editTitle.trim());
    } else {
      setEditTitle(conversation.title);
    }
    setIsEditing(false);
  };

  const handleCancelRename = (e) => {
    e.stopPropagation();
    setEditTitle(conversation.title);
    setIsEditing(false);
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    deleteConversation(conversation.id);
    setIsConfirmingDelete(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-pink-50/85 dark:bg-[#171222]/80 border border-pink-400/50 dark:border-purple-400/40 text-sm">
        <input
          ref={inputRef}
          type="text"
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSaveRename(e);
            if (e.key === 'Escape') handleCancelRename(e);
          }}
          className="flex-1 min-w-0 bg-transparent px-1 py-0.5 text-xs text-slate-900 dark:text-white focus:outline-none border-b border-pink-400 dark:border-purple-400"
        />
        <button
          onClick={handleSaveRename}
          className="px-1.5 py-0.5 text-[11px] font-medium text-[#DB2777] dark:text-purple-300 hover:text-pink-900 dark:hover:text-purple-200 rounded"
          title="Save title"
        >
          Save
        </button>
        <button
          onClick={handleCancelRename}
          className="px-1.5 py-0.5 text-[11px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          title="Cancel"
        >
          Cancel
        </button>
      </div>
    );
  }

  if (isConfirmingDelete) {
    return (
      <div className="flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg bg-red-500/10 border border-red-500/30 dark:shadow-[0_0_12px_rgba(239,68,68,0.2)] text-xs">
        <span className="text-red-600 dark:text-red-400 font-medium truncate">Delete this chat?</span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleDelete}
            className="px-2 py-0.5 rounded bg-red-600 text-white font-medium hover:bg-red-700 text-xs shadow-sm"
          >
            Delete
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsConfirmingDelete(false);
            }}
            className="px-1.5 py-0.5 text-[11px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => selectConversation(conversation.id)}
      className={`group relative flex items-center gap-2 px-3 py-2 rounded-lg text-xs md:text-sm cursor-pointer transition-all duration-200 select-none border ${
        isActive
          ? 'bg-gradient-to-r from-white/95 via-pink-50/90 to-purple-50/80 dark:bg-none dark:bg-[#231936]/65 text-purple-950 dark:text-white font-medium border-pink-300/80 dark:border-purple-400/30 shadow-[0_3px_12px_rgba(244,114,182,0.14)] dark:shadow-none'
          : 'border-transparent text-slate-700 dark:text-zinc-400 hover:bg-pink-50/75 dark:hover:bg-white/5 dark:hover:border-white/10 hover:text-purple-950 dark:hover:text-zinc-100'
      }`}
    >
      <span className="flex-1 truncate text-left" title={conversation.title}>
        {conversation.title}
      </span>

      {/* Action buttons (Rename & Delete) on hover or active */}
      <div
        className={`items-center gap-1 shrink-0 ${
          isActive ? 'flex' : 'hidden group-hover:flex'
        }`}
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsEditing(true);
          }}
          className="px-1.5 py-0.5 rounded text-[11px] text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
          title="Rename chat"
        >
          Rename
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsConfirmingDelete(true);
          }}
          className="px-1.5 py-0.5 rounded text-[11px] text-slate-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
          title="Delete chat"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
