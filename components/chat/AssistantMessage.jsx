'use client';

import React, { useState, memo } from 'react';
import MarkdownRenderer from '@/components/ui/MarkdownRenderer';
import ScanReportCard from '@/components/security/ScanReportCard';
import { formatMessageTime } from '@/lib/dateUtils';
import { APP_CONFIG } from '@/lib/constants';

function AssistantMessage({ message }) {
  const [copied, setCopied] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [showWebSources, setShowWebSources] = useState(false);
  const [showScanReport, setShowScanReport] = useState(true);

  const handleCopy = () => {
    if (!message?.content) return;
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const hasSources = Boolean(message?.retrievedSources && message.retrievedSources.length > 0);
  const webSources = message?.webSources || message?.metadata?.webSources || [];
  const hasWebSources = webSources.length > 0;
  const scanReport = message?.scanReport || message?.metadata?.scanReport || null;
  const hasScanReport = Boolean(scanReport && scanReport.hasIndicators);
  const isDemo = Boolean(message?.metadata?.isDemo);
  const isStreaming = Boolean(message?.isStreaming);

  return (
    <div className="group flex justify-start gap-3 px-4 py-3 md:px-6">
      {/* Avatar */}
      <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#C084FC] via-purple-400 to-purple-500 dark:from-[#2C1F42] dark:via-[#221834] dark:to-[#161122] text-white dark:text-purple-200 flex items-center justify-center text-xs font-bold shrink-0 shadow-[0_4px_12px_rgba(168,85,247,0.25)] dark:shadow-none ring-1 ring-purple-300/60 dark:ring-purple-400/30 mt-1">
        C
      </div>

      <div className="flex flex-col items-start max-w-3xl min-w-0 w-full">
        {/* Header line */}
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
            Connor
          </span>

          {isStreaming && (
            <span className="inline-flex items-center text-[10px] px-1.5 py-0.2 rounded bg-pink-50 dark:bg-purple-500/15 text-pink-700 dark:text-purple-200 border border-pink-200 dark:border-purple-400/25 font-semibold animate-pulse">
              Streaming
            </span>
          )}

          {hasSources && (
            <span className="inline-flex items-center text-[10px] px-1.5 py-0.2 rounded bg-purple-50 dark:bg-purple-500/15 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-400/25 font-semibold">
              RAG Verified
            </span>
          )}

          {hasWebSources && (
            <span className="inline-flex items-center text-[10px] px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-purple-500/20 text-indigo-800 dark:text-purple-100 border border-indigo-200 dark:border-purple-300/30 font-semibold">
              Web Search
            </span>
          )}

          {isDemo && (
            <span className="inline-flex items-center text-[10px] px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-500/10 text-amber-800 dark:text-amber-500 border border-amber-300 dark:border-amber-500/20 font-medium">
              Demo Mode
            </span>
          )}

          <span className="text-[11px] text-slate-600 dark:text-zinc-400 ml-auto sm:ml-0">
            {formatMessageTime(message.createdAt)}
          </span>
        </div>

        {/* Message Card */}
        <div className="w-full min-w-0 overflow-hidden rounded-2xl rounded-tl-sm bg-white/90 dark:bg-[#0B0914]/75 backdrop-blur-xl border border-purple-200/80 dark:border-white/10 px-4 md:px-5 py-4 shadow-[0_8px_24px_rgba(168,85,247,0.08)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
          <MarkdownRenderer content={message.content} />

          {isStreaming && (
            <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#9333EA] dark:text-purple-300">
              <span className="inline-block w-1.5 h-3.5 rounded-sm bg-[#9333EA] dark:bg-purple-400 animate-pulse" />
              <span>Generating live response...</span>
            </div>
          )}

          {/* Pre-Click Indicator & Evidence Scan Breakdown */}
          {hasScanReport && (
            <div className="mt-3.5 pt-3 border-t border-purple-100 dark:border-purple-500/15">
              <button
                onClick={() => setShowScanReport((prev) => !prev)}
                className="flex items-center justify-between w-full text-left text-xs font-medium text-slate-700 dark:text-purple-200/80 hover:text-[#9333EA] dark:hover:text-purple-200 transition-colors py-1"
              >
                <span>
                  Pre-Click Indicator Scan ({scanReport.riskLabel} • {scanReport.riskScore}/100)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-purple-300/70">
                  {showScanReport ? 'Hide' : 'Show'}
                </span>
              </button>

              {showScanReport && (
                <div className="mt-2">
                  <ScanReportCard report={scanReport} compact />
                </div>
              )}
            </div>
          )}

          {/* RAG Knowledge References Accordion */}
          {hasSources && (
            <div className="mt-3.5 pt-3 border-t border-purple-100 dark:border-purple-500/15">
              <button
                onClick={() => setShowSources((prev) => !prev)}
                className="flex items-center justify-between w-full text-left text-xs font-medium text-slate-700 dark:text-purple-200/80 hover:text-[#9333EA] dark:hover:text-purple-200 transition-colors py-1"
              >
                <span>
                  Knowledge Base Citations ({message.retrievedSources.length} Legal{' '}
                  {message.retrievedSources.length === 1 ? 'Reference' : 'References'})
                </span>
                <span className="text-[11px] text-slate-500 dark:text-purple-300/70">
                  {showSources ? 'Hide' : 'Show'}
                </span>
              </button>

              {showSources && (
                <div className="mt-2 space-y-2 text-xs">
                  {message.retrievedSources.map((src, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-purple-50/75 dark:bg-[#110D1C]/75 border border-purple-200/75 dark:border-purple-500/20 text-slate-700 dark:text-purple-100/90"
                    >
                      <div className="flex items-center justify-between font-semibold text-purple-800 dark:text-purple-300 text-[11px]">
                        <span>
                          {src.legalSection || 'Section'} — {src.act || 'IT Act'}
                        </span>
                        {src.score && (
                          <span className="text-[10px] text-slate-500 dark:text-purple-200/55 font-normal">
                            Match: {Math.round(src.score * 100)}%
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-slate-900 dark:text-slate-100 font-medium">
                        {src.offence}
                      </div>
                      <div className="mt-1 text-[10px] text-slate-500 dark:text-purple-200/60 flex items-center gap-2">
                        {src.category && <span>Category: {src.category}</span>}
                        {src.page && <span>• Page {src.page}</span>}
                        <span>• Source: {src.source || 'cyber-law.pdf'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Web Search Citations Accordion */}
          {hasWebSources && (
            <div className="mt-3.5 pt-3 border-t border-purple-100 dark:border-purple-500/15">
              <button
                onClick={() => setShowWebSources((prev) => !prev)}
                className="flex items-center justify-between w-full text-left text-xs font-medium text-slate-700 dark:text-purple-200/80 hover:text-[#9333EA] dark:hover:text-purple-200 transition-colors py-1"
              >
                <span>
                  Live Web Search Sources ({webSources.length})
                </span>
                <span className="text-[11px] text-slate-500 dark:text-purple-300/70">
                  {showWebSources ? 'Hide' : 'Show'}
                </span>
              </button>

              {showWebSources && (
                <div className="mt-2 space-y-2 text-xs">
                  {webSources.map((src, idx) => (
                    <a
                      key={idx}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-2.5 rounded-lg bg-purple-50/75 dark:bg-[#110D1C]/75 border border-purple-200/75 dark:border-purple-500/20 hover:border-[#9333EA] dark:hover:border-purple-400/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-purple-800 dark:text-purple-300">
                        <span className="truncate">{src.title}</span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-purple-200/60 shrink-0">
                          {src.sourceHost}
                        </span>
                      </div>
                      {src.snippet && (
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-zinc-300 line-clamp-2 leading-relaxed">
                          {src.snippet}
                        </p>
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Emergency Safety Footer Reminder */}
          <div className="mt-4 pt-3 border-t border-purple-100 dark:border-purple-500/15 flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-purple-200/60">
            <span className="truncate">
              Emergency Helpline: Dial{' '}
              <a
                href={`tel:${APP_CONFIG.nationalHelpline}`}
                className="text-[#9333EA] dark:text-purple-300 font-semibold underline hover:text-purple-900 dark:hover:text-purple-200"
              >
                {APP_CONFIG.nationalHelpline}
              </a>{' '}
              or visit{' '}
              <a
                href={APP_CONFIG.officialPortal}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#9333EA] dark:text-purple-300 font-semibold underline hover:text-purple-900 dark:hover:text-purple-200"
              >
                cybercrime.gov.in
              </a>
            </span>

            {!isStreaming && (
              <button
                onClick={handleCopy}
                className="text-[11px] text-slate-600 hover:text-[#9333EA] dark:text-purple-300/65 dark:hover:text-purple-100 p-1 shrink-0"
                title="Copy response"
              >
                {copied ? (
                  <span className="text-[#9333EA] dark:text-purple-300 font-medium">Copied</span>
                ) : (
                  <span>Copy</span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(AssistantMessage);
