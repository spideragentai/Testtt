import React from 'react';
import { GeminiLogo } from './GeminiLogo';

interface SplashScreenProps {
  tagline: string;
  statusText?: string;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ tagline, statusText }) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white dark:bg-[#0E1016] text-slate-900 dark:text-slate-100 select-none overflow-hidden px-6">
      {/* Subtle ambient background glow */}
      <div
        className="pointer-events-none absolute w-[420px] h-[420px] rounded-full blur-3xl opacity-30 dark:opacity-25 animate-pulse-aura"
        style={{
          background:
            'radial-gradient(circle, rgba(79,124,255,0.45) 0%, rgba(124,92,255,0.32) 45%, transparent 72%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center animate-fade-in-up">
        <GeminiLogo size={84} glow animated />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Gemini API
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {tagline}
        </p>

        {statusText && (
          <div className="mt-8 flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-indigo-500/30 border-t-indigo-500 animate-spin" />
            <span>{statusText}</span>
          </div>
        )}
      </div>
    </div>
  );
};
