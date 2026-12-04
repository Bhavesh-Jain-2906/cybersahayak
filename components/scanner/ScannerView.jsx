'use client';

import React, { useState, useRef } from 'react';
import { Paperclip } from 'lucide-react';
import ViewHeader from '@/components/layout/ViewHeader';
import ScanReportCard from '@/components/security/ScanReportCard';
import { useChat } from '@/context/ChatContext';
import { useAuth } from '@/context/AuthContext';
import {
  ALLOWED_FILE_ACCEPT,
  validateClientFiles,
  formatFileSize,
} from '@/lib/fileUploadHelpers';

const SAMPLE_PRESETS = [
  {
    label: 'PayPaI Homoglyph Trap',
    text: 'PayPaI.com',
  },
  {
    label: 'Fake SBI KYC SMS',
    text: 'Dear customer, your SBI YONO account will be suspended today. Update PAN & KYC immediately at http://sbi-kyc-update.xyz/verify.apk or call +91 9876543210.',
  },
  {
    label: 'UPI Refund Collect Trap',
    text: 'Congrats! Your cashback of Rs 4,999 from instant-refund@ybl is pending. Enter your UPI PIN to receive the refund directly or scan from http://bit.ly/claim-refund-now',
  },
  {
    label: 'Electricity Disconnection Lure',
    text: 'BESCOM Notice: Electricity power will be disconnected tonight at 9:30 PM because last bill was not updated. Call officer immediately on 9123456789 and install QuickSupport.',
  },
  {
    label: 'Legit Govt Portal',
    text: 'Report cyber financial fraud officially at https://cybercrime.gov.in or track stolen phones on https://sancharsaathi.gov.in (Alert ID: VM-HDFCBK-S).',
  },
];

export default function ScannerView() {
  const { startChatWithPrompt } = useChat();
  const { session } = useAuth();

  const [inputText, setInputText] = useState('');
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    setFileError('');
    const { accepted, errors } = validateClientFiles(e.target.files, files);
    setFiles(accepted);
    if (errors.length > 0) setFileError(errors[0]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
    setFileError('');
  };

  const handleScan = async (e) => {
    if (e) e.preventDefault();
    if ((!inputText.trim() && files.length === 0) || scanning) return;

    setScanning(true);
    setScanError('');
    setScanResult(null);

    try {
      const headers = {};
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      let res;
      if (files.length > 0) {
        const formData = new FormData();
        formData.append('text', inputText.trim());
        files.forEach((file) => formData.append('files', file));
        res = await fetch('/api/scan', { method: 'POST', headers, body: formData });
      } else {
        headers['Content-Type'] = 'application/json';
        res = await fetch('/api/scan', {
          method: 'POST',
          headers,
          body: JSON.stringify({ text: inputText.trim() }),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Scanner returned status ${res.status}`);
      }

      setScanResult(data);
    } catch (err) {
      setScanError(err?.message || 'Failed to run safety scan.');
    } finally {
      setScanning(false);
    }
  };

  const handleAskConnor = () => {
    if (!scanResult?.report) return;
    const prompt = [
      'I just ran a pre-click safety scan on this suspicious content. Please guide me step by step on what to do and whether it is a scam:',
      inputText.trim() ? `Submitted message/link: ${inputText.trim().slice(0, 600)}` : '',
      scanResult.extractedPreview ? `Extracted file text: ${scanResult.extractedPreview.slice(0, 800)}` : '',
      scanResult.report.summaryPromptText ? `Scan findings:\n${scanResult.report.summaryPromptText}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    startChatWithPrompt(prompt);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-gradient-to-b from-white via-[#FCF9FF] to-purple-50/45 dark:bg-none dark:bg-black">
      <ViewHeader
        title="Link, UPI & File Safety Scanner"
        subtitle="Multi-layer pre-click inspection: homoglyph detection, passive DNS & RDAP domain age, OpenPhish, and Tavily web reputation"
      />

      <div className="flex-1 overflow-y-auto text-slate-900 dark:text-slate-100 p-4 md:p-8 scrollbar-thin">
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
          {/* Top Overview Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-white via-[#FDF2F8] to-purple-50 dark:from-[#120D1F] dark:via-[#0D0A16] dark:to-[#07060C] border border-pink-200/80 dark:border-purple-500/25 p-5 md:p-6 shadow-[0_6px_22px_rgba(168,85,247,0.08)] dark:shadow-none">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9333EA] dark:text-purple-300">
              Pre-Click Triage & Document Analysis
            </div>
            <h1 className="text-xl md:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1">
              Check Suspicious Links, UPI IDs & Scam Files Safely
            </h1>
            <p className="mt-1.5 text-xs md:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed max-w-2xl">
              Paste a suspicious SMS, WhatsApp forward, domain/URL (even bare links like PayPaI.com), or UPI ID, or attach a screenshot, PDF, or exported email/chat file. Connor checks lookalike characters, typosquatting, passive DNS, RDAP registration age, OpenPhish, and Tavily web reputation without ever clicking or opening the link.
            </p>
          </div>

          {/* Preset Quick Samples */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Quick Test Examples
            </div>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setInputText(preset.text);
                    setScanResult(null);
                    setScanError('');
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#0B0914] border border-purple-200/80 dark:border-white/10 text-slate-700 dark:text-zinc-300 hover:border-pink-300 dark:hover:border-purple-400/40 hover:text-[#9333EA] dark:hover:text-white transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scan Form */}
          <form
            onSubmit={handleScan}
            className="rounded-2xl bg-white/95 dark:bg-[#0B0914]/80 border border-pink-200/85 dark:border-white/10 p-5 space-y-4 shadow-[0_8px_24px_rgba(244,114,182,0.1)] dark:shadow-none"
          >
            <div>
              <label
                htmlFor="scanner-input"
                className="block text-xs font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
              >
                Paste Suspicious Link, SMS / WhatsApp Text, Phone Number, or UPI ID
              </label>
              <textarea
                id="scanner-input"
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="e.g. https://sbi-kyc-update.xyz/verify.apk  |  refund-support@ybl  |  Urgent SMS from +91 9876543210..."
                className="w-full px-3.5 py-2.5 text-xs md:text-sm rounded-xl bg-purple-50/40 dark:bg-[#06050B] border border-purple-200/80 dark:border-white/10 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-pink-300/40 dark:focus:ring-purple-500/30 focus:border-pink-400 dark:focus:border-purple-400/50 resize-y"
              />
            </div>

            {/* File Attachments Control */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={ALLOWED_FILE_ACCEPT}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={scanning || files.length >= 3}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-white via-[#FDF2F8] to-[#F5F3FF] hover:from-pink-50 hover:to-purple-50 dark:bg-none dark:bg-white/5 dark:hover:bg-white/10 border border-pink-300/75 dark:border-white/15 text-purple-950 dark:text-zinc-200 transition-colors disabled:opacity-50"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Attach Screenshot / PDF / File</span>
                  </button>
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    PNG, JPG, WEBP, PDF, TXT, EML (max 3 files, 4 MB each)
                  </span>
                </div>

                <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Tip: Blur or crop OTPs, PINs, and CVVs first.
                </span>
              </div>

              {files.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {files.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-pink-50/90 dark:bg-purple-500/15 border border-pink-200 dark:border-purple-400/30 text-xs text-slate-800 dark:text-purple-100"
                    >
                      <span className="font-medium truncate max-w-[200px]">{file.name}</span>
                      <span className="text-[10px] text-slate-500 dark:text-purple-200/70">
                        {formatFileSize(file.size)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className="text-[11px] font-semibold text-pink-700 hover:text-red-600 dark:text-purple-300 dark:hover:text-red-400"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {fileError && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/35 text-xs text-amber-900 dark:text-amber-200">
                  {fileError}
                </div>
              )}
            </div>

            {scanError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-300 dark:border-red-500/35 text-xs text-red-700 dark:text-red-200">
                {scanError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              {(inputText || files.length > 0 || scanResult) && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText('');
                    setFiles([]);
                    setFileError('');
                    setScanError('');
                    setScanResult(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                >
                  Clear
                </button>
              )}

              <button
                type="submit"
                disabled={(!inputText.trim() && files.length === 0) || scanning}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#7E22CE] hover:from-[#DB2777] hover:to-[#6D28D9] dark:from-purple-600 dark:to-indigo-600 text-white font-semibold text-xs md:text-sm shadow-[0_6px_18px_rgba(168,85,247,0.28)] dark:shadow-none transition-all disabled:opacity-50"
              >
                {scanning ? 'Analyzing Safely...' : 'Scan Safely'}
              </button>
            </div>
          </form>

          {/* Scan Output */}
          {scanResult && (
            <div className="space-y-4 animate-fade-in">
              {scanResult.report?.hasIndicators ? (
                <ScanReportCard report={scanResult.report} />
              ) : (
                <div className="rounded-xl border border-purple-200/80 dark:border-white/15 bg-white/90 dark:bg-[#0B0914]/85 p-4 text-xs text-slate-700 dark:text-zinc-200">
                  No links, domains, UPI handles, DLT headers, or known phishing lures were extracted from this input alone. Note: neutral text does not confirm a message is safe — verify unexpected money or KYC requests directly in your official bank app.
                </div>
              )}

              {scanResult.extractedPreview && (
                <div className="rounded-xl border border-purple-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0B0914]/75 p-4 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Extracted Screenshot / File Summary
                  </div>
                  <p className="text-xs text-slate-700 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">
                    {scanResult.extractedPreview}
                  </p>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAskConnor}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#7E22CE] hover:from-purple-600 hover:to-purple-800 text-white font-semibold text-xs shadow-sm transition-all"
                >
                  Discuss Results with Connor AI
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
