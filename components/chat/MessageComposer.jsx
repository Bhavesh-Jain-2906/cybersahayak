'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, Send, Square } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import {
  ALLOWED_FILE_ACCEPT,
  MAX_ATTACHMENTS,
  validateClientFiles,
  formatFileSize,
} from '@/lib/fileUploadHelpers';

export default function MessageComposer() {
  const { sendMessage, stopGenerating, isLoading, activeId } = useChat();
  const [input, setInput] = useState('');
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [fileError, setFileError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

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

  const handleFilesAdded = (fileList) => {
    setFileError('');
    const { accepted, errors } = validateClientFiles(fileList, attachedFiles);
    setAttachedFiles(accepted);
    if (errors.length > 0) {
      setFileError(errors[0]);
    }
  };

  const handleFileInputChange = (e) => {
    handleFilesAdded(e.target.files);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = (index) => {
    setAttachedFiles((prev) => prev.filter((_, idx) => idx !== index));
    setFileError('');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if ((!input.trim() && attachedFiles.length === 0) || isLoading) return;

    sendMessage(input.trim(), attachedFiles);
    setInput('');
    setAttachedFiles([]);
    setFileError('');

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

  const canSend = Boolean((input.trim() || attachedFiles.length > 0) && !isLoading);

  return (
    <div className="relative z-10 w-full max-w-4xl mx-auto px-3 sm:px-4 pb-3 pt-2">
      {/* Input box with frosted white-and-pink glass translucency in light mode & dark noir in dark mode */}
      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative flex flex-col rounded-2xl bg-gradient-to-br from-white/95 via-[#FFF3F8]/90 to-[#FCE7F3]/85 dark:bg-none dark:bg-[#0B0914]/75 backdrop-blur-xl border shadow-[0_10px_32px_rgba(244,114,182,0.15),0_4px_16px_rgba(168,85,247,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.65)] focus-within:border-pink-400 focus-within:dark:border-purple-400/50 focus-within:ring-2 focus-within:ring-pink-300/35 focus-within:dark:ring-purple-500/20 transition-all duration-200 ${
          isDragging
            ? 'border-pink-500 ring-2 ring-pink-400/40 dark:border-purple-400 dark:ring-purple-500/35'
            : 'border-pink-200/90 dark:border-white/10'
        }`}
      >
        {/* Attached Files Preview Strip */}
        {(attachedFiles.length > 0 || fileError) && (
          <div className="px-3.5 pt-2.5 space-y-1.5 border-b border-pink-100/80 dark:border-white/10 pb-2">
            {attachedFiles.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {attachedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-purple-500/15 border border-pink-200 dark:border-purple-400/30 text-[11px] text-slate-800 dark:text-purple-100"
                  >
                    <span className="font-medium truncate max-w-[180px]">{file.name}</span>
                    <span className="text-[10px] text-slate-500 dark:text-purple-200/70">
                      {formatFileSize(file.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAttachment(idx)}
                      className="font-semibold text-pink-700 hover:text-red-600 dark:text-purple-300 dark:hover:text-red-400"
                      aria-label={`Remove ${file.name}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <span className="text-[10px] text-slate-500 dark:text-zinc-400 ml-1">
                  Crop or blur OTPs, PINs &amp; CVVs before uploading.
                </span>
              </div>
            )}

            {fileError && (
              <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                {fileError}
              </p>
            )}
          </div>
        )}

        <div className="flex items-end gap-2 p-3">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ALLOWED_FILE_ACCEPT}
            onChange={handleFileInputChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading || attachedFiles.length >= MAX_ATTACHMENTS}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/85 hover:bg-pink-50 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 hover:text-pink-700 dark:text-zinc-300 dark:hover:text-white border border-pink-200/80 dark:border-white/10 transition-colors shrink-0 disabled:opacity-50"
            title="Attach scam screenshot, PDF, .eml email, or chat export (max 3 files)"
            aria-label="Attach files"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            placeholder="Ask Connor or paste a suspicious link / UPI ID, or attach a screenshot or PDF..."
            className="flex-1 max-h-44 resize-none bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-zinc-500 focus:outline-none leading-relaxed py-1 px-1 scrollbar-thin disabled:opacity-60"
          />

          {/* Send / Stop Button */}
          {isLoading ? (
            <button
              type="button"
              onClick={stopGenerating}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-all shrink-0 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-400/30"
              title="Stop generating response"
              aria-label="Stop generating"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition-all shrink-0 ${
                canSend
                  ? 'bg-gradient-to-r from-[#EC4899] via-[#C084FC] to-[#9333EA] hover:from-[#DB2777] hover:to-[#7E22CE] dark:bg-none dark:bg-[#F4F4F5] dark:hover:bg-white text-white dark:text-[#09090B] shadow-[0_6px_18px_rgba(236,72,153,0.28)] dark:shadow-none active:scale-95'
                  : 'bg-gradient-to-br from-pink-50 to-purple-50 dark:bg-none dark:bg-white/5 text-pink-500 dark:text-zinc-500 cursor-not-allowed border border-pink-200/85 dark:border-white/10'
              }`}
              title="Send message (Enter)"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Keyboard hints & safe notice */}
        <div className="flex items-center justify-between px-3.5 py-1.5 border-t border-pink-100 dark:border-white/10 bg-gradient-to-r from-white/50 via-[#FDF2F8]/80 to-white/50 dark:bg-none rounded-b-2xl text-[11px] text-slate-600 dark:text-zinc-400">
          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline">Zero-Credential Policy: Never disclose PINs, OTPs or Passwords</span>
            <span className="sm:hidden">Never share OTPs or PINs</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <span>Enter to send</span>
            <span>•</span>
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
