'use client';

import React, { useState, memo } from 'react';
import { formatMessageTime } from '@/lib/dateUtils';
import { formatFileSize } from '@/lib/fileUploadHelpers';

function UserMessage({ message }) {
  const [copied, setCopied] = useState(false);
  const attachments = message?.attachments || message?.metadata?.attachments || [];

  const handleCopy = () => {
    if (!message?.content) return;
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group flex justify-end gap-3 px-4 py-3 md:px-6">
      <div className="flex flex-col items-end max-w-2xl">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">
            {formatMessageTime(message.createdAt)}
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
            You
          </span>
        </div>

        {/* Message Bubble */}
        <div className="relative rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#A855F7] via-purple-500 to-purple-600 dark:bg-none dark:bg-[#231936]/80 dark:backdrop-blur-md dark:border dark:border-purple-400/25 text-white dark:text-zinc-100 px-4 py-3 text-sm leading-relaxed shadow-[0_8px_22px_rgba(168,85,247,0.22)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {attachments.map((att, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/20 dark:bg-white/10 border border-white/25 text-[11px] font-medium"
                >
                  <span>{att.name}</span>
                  {att.size ? (
                    <span className="text-[10px] opacity-85">({formatFileSize(att.size)})</span>
                  ) : null}
                </span>
              ))}
            </div>
          )}
          <p className="whitespace-pre-wrap break-words">{message.content}</p>

          {/* Copy Button */}
          <div className="absolute -bottom-6 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={handleCopy}
              className="text-[11px] text-slate-600 dark:text-zinc-400 hover:text-purple-700 dark:hover:text-white p-1"
              title="Copy message"
            >
              {copied ? (
                <span className="text-[#9333EA] dark:text-purple-300 font-medium">Copied</span>
              ) : (
                <span>Copy</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Avatar */}
      <div className="w-8 h-8 rounded-full bg-purple-50 dark:bg-[#161221]/80 border border-purple-200 dark:border-white/15 flex items-center justify-center text-xs font-bold text-purple-700 dark:text-purple-200 shrink-0 mt-5 shadow-[0_2px_10px_rgba(168,85,247,0.14)] dark:shadow-none">
        Y
      </div>
    </div>
  );
}

export default memo(UserMessage);
