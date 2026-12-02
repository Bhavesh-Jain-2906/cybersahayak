'use client';

import React from 'react';

export default function WelcomeScreen() {
  return (
    <div className="min-h-full max-w-4xl mx-auto px-4 py-8 flex flex-col items-center justify-center animate-fade-in">
      {/* Main Title & Subtitle */}
      <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white text-center drop-shadow-[0_2px_14px_rgba(255,255,255,0.98)] dark:drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
        Welcome to <span className="bg-gradient-to-r from-[#7E22CE] via-[#9333EA] to-[#A855F7] dark:from-purple-200 dark:via-purple-300 dark:to-purple-400 bg-clip-text text-transparent dark:drop-shadow-[0_0_20px_rgba(168,85,247,0.4)]">Connor</span>
      </h1>
      <p className="mt-2.5 text-sm md:text-base font-medium text-slate-800 dark:text-zinc-300 text-center max-w-xl leading-relaxed drop-shadow-[0_1px_12px_rgba(255,255,255,0.95)] dark:drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
        Your intelligent assistant for understanding cyber threats, identifying online scams, securing compromised accounts, and preserving digital evidence.
      </p>

      {/* Privacy & Safety Guarantee Banner */}
      <div className="mt-6 w-full max-w-2xl p-3.5 rounded-xl bg-white/90 dark:bg-[#0B0914]/65 backdrop-blur-xl border border-purple-200/80 dark:border-white/10 text-xs text-slate-800 dark:text-zinc-300 text-center shadow-[0_8px_24px_rgba(168,85,247,0.08)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.55)]">
        <div className="leading-snug">
          <strong className="font-semibold text-slate-900 dark:text-white">
            Privacy & Safety First:
          </strong>{' '}
          Connor is an educational guidance companion. We will never ask for your passwords, OTPs, or UPI PINs.
        </div>
      </div>
    </div>
  );
}
