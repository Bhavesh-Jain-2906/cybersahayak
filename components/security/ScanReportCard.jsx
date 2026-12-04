'use client';

import React from 'react';

const LEVEL_STYLES = {
  critical: {
    badge: 'bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300 border-red-300 dark:border-red-500/40',
    panel: 'border-red-200 dark:border-red-500/35 bg-red-50/75 dark:bg-red-950/20',
  },
  high: {
    badge: 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-500/40',
    panel: 'border-amber-200 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/20',
  },
  medium: {
    badge: 'bg-purple-100 dark:bg-purple-500/20 text-purple-900 dark:text-purple-200 border-purple-300 dark:border-purple-400/40',
    panel: 'border-purple-200 dark:border-purple-500/30 bg-purple-50/70 dark:bg-[#140E24]/70',
  },
  safe_known: {
    badge: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/35',
    panel: 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/15',
  },
  unverified: {
    badge: 'bg-amber-100/90 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-500/35',
    panel: 'border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/15',
  },
  low: {
    badge: 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-zinc-200 border-slate-300 dark:border-white/15',
    panel: 'border-purple-200/75 dark:border-white/10 bg-white/80 dark:bg-[#110D1C]/75',
  },
};

function formatRdapAge(ageDays, registrationDate) {
  if (!registrationDate && typeof ageDays !== 'number') return 'Unknown age';
  if (typeof ageDays === 'number') {
    if (ageDays >= 365) {
      const years = Math.floor(ageDays / 365);
      return `${years} yr${years > 1 ? 's' : ''} (${registrationDate})`;
    }
    return `${ageDays} day${ageDays === 1 ? '' : 's'} (${registrationDate})`;
  }
  return registrationDate;
}

const SEVERITY_PILL = {
  critical: 'bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300 border-red-300 dark:border-red-500/35',
  high: 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-500/35',
  medium: 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-200 border-purple-300 dark:border-purple-400/35',
  low: 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-white/15',
  info: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
};

/**
 * Shared offline pre-click indicator breakdown rendered inside both chat responses
 * and the dedicated Link, UPI & File Safety Scanner view.
 */
export default function ScanReportCard({ report, compact = false }) {
  if (!report || !report.hasIndicators) return null;

  const theme = LEVEL_STYLES[report.riskLevel] || LEVEL_STYLES.low;
  const urls = report.urls || [];
  const upiIds = report.upiIds || [];
  const smsHeaders = report.smsHeaders || [];
  const phones = report.phones || [];
  const findings = report.findings || [];
  const intel = report.intel || null;
  const checksPerformed = intel?.checksPerformed || [];
  const intelDomains = intel?.domains || [];

  return (
    <div className={`rounded-xl border p-3.5 text-xs space-y-3 ${theme.panel}`}>
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full border font-semibold text-[11px] ${theme.badge}`}>
            {report.riskLabel}
          </span>
          <span className="text-[11px] font-mono text-slate-600 dark:text-zinc-300">
            Risk Score: {report.riskScore}/100
          </span>
        </div>
        <span className="text-[10px] font-medium text-slate-500 dark:text-zinc-400">
          {checksPerformed.length > 1
            ? 'Multi-Layer Pre-Click Check (Target Page Never Opened)'
            : 'Safe Pre-Click Check (Target Page Never Opened)'}
        </span>
      </div>

      {/* Extracted Indicators Strip */}
      {(urls.length > 0 || upiIds.length > 0 || smsHeaders.length > 0 || phones.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {urls.length > 0 && (
            <div className="p-2.5 rounded-lg bg-white/85 dark:bg-black/40 border border-slate-200/80 dark:border-white/10 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Extracted Links ({urls.length})
              </div>
              {urls.map((u, i) => (
                <div key={i} className="font-mono text-[11px] text-slate-800 dark:text-purple-200 break-all">
                  {u.url}
                </div>
              ))}
            </div>
          )}

          {upiIds.length > 0 && (
            <div className="p-2.5 rounded-lg bg-white/85 dark:bg-black/40 border border-slate-200/80 dark:border-white/10 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                UPI Handles ({upiIds.length})
              </div>
              {upiIds.map((u, i) => (
                <div key={i} className="font-mono text-[11px] text-slate-800 dark:text-purple-200 break-all">
                  {u.vpa} ({u.isKnownHandle ? 'Known PSP Handle' : 'Unverified Handle'})
                </div>
              ))}
            </div>
          )}

          {smsHeaders.length > 0 && (
            <div className="p-2.5 rounded-lg bg-white/85 dark:bg-black/40 border border-slate-200/80 dark:border-white/10 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                SMS DLT Sender IDs ({smsHeaders.length})
              </div>
              {smsHeaders.map((s, i) => (
                <div key={i} className="font-mono text-[11px] text-slate-800 dark:text-purple-200">
                  {s.header} ({s.category})
                </div>
              ))}
            </div>
          )}

          {phones.length > 0 && (
            <div className="p-2.5 rounded-lg bg-white/85 dark:bg-black/40 border border-slate-200/80 dark:border-white/10 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Phone Numbers ({phones.length})
              </div>
              {phones.map((p, i) => (
                <div key={i} className="font-mono text-[11px] text-slate-800 dark:text-purple-200">
                  {p}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Detailed Findings */}
      {findings.length > 0 && (
        <div className="space-y-1.5">
          {(compact ? findings.slice(0, 4) : findings).map((finding, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-lg bg-white/90 dark:bg-black/45 border border-slate-200/80 dark:border-white/10"
            >
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <span
                  className={`px-1.5 py-0.2 rounded border text-[9px] font-bold uppercase ${
                    SEVERITY_PILL[finding.severity] || SEVERITY_PILL.low
                  }`}
                >
                  {finding.severity}
                </span>
                <span className="font-semibold text-slate-900 dark:text-white text-[11px]">
                  {finding.title}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-zinc-300 leading-relaxed">
                {finding.detail}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Passive Threat Intel, RDAP Age & Tavily Web Reputation */}
      {(checksPerformed.length > 0 || intelDomains.length > 0) && (
        <div className="p-2.5 rounded-lg bg-white/85 dark:bg-black/45 border border-slate-200/80 dark:border-white/10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Verification Layers & Web Intelligence
            </span>
            <div className="flex flex-wrap gap-1">
              {checksPerformed.map((chk) => (
                <span
                  key={chk}
                  className="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-500/15 border border-purple-200/70 dark:border-purple-400/25 text-[9px] font-medium text-purple-900 dark:text-purple-200"
                >
                  {chk}
                </span>
              ))}
            </div>
          </div>

          {intelDomains.slice(0, compact ? 1 : 3).map((dom, idx) => (
            <div
              key={`${dom.host}-${idx}`}
              className="pt-1.5 border-t border-slate-200/60 dark:border-white/10 space-y-1.5"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-700 dark:text-zinc-300">
                <span className="font-mono font-semibold text-slate-900 dark:text-white">{dom.host}</span>
                <span>DNS: {dom.dnsStatus}</span>
                <span>Registered: {formatRdapAge(dom.ageDays, dom.registrationDate)}</span>
                {dom.registrar && <span className="truncate max-w-[180px]">Registrar: {dom.registrar}</span>}
              </div>

              {Array.isArray(dom.references) && dom.references.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {dom.references.map((ref, rIdx) => (
                    <a
                      key={rIdx}
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] hover:underline ${
                        ref.verdictTag === 'warning'
                          ? 'bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-200'
                          : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      <span className="font-semibold">{ref.sourceHost}:</span>
                      <span className="truncate max-w-[220px]">{ref.title}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {report.sensitiveWarning && (
        <div className="p-2.5 rounded-lg bg-red-100/80 dark:bg-red-500/20 border border-red-300 dark:border-red-500/40 text-red-900 dark:text-red-200 text-[11px] font-medium">
          Sensitive OTP, PIN, CVV, password, or card digits were detected and masked. Never upload or share unredacted credentials.
        </div>
      )}
    </div>
  );
}
