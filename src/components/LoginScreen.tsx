import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AppError, KeyStorageMode } from '../types';
import type { Translations } from '../i18n';
import { GeminiLogo } from './GeminiLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  t: Translations;
  initialKey?: string;
  initialStorageMode?: KeyStorageMode;
  onConnect: (apiKey: string, mode: KeyStorageMode) => Promise<void>;
  isConnecting: boolean;
  error: AppError | null;
  onClearError: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  t,
  initialKey = '',
  initialStorageMode = 'local',
  onConnect,
  isConnecting,
  error,
  onClearError,
}) => {
  const [apiKey, setApiKey] = useState(initialKey);
  const [showKey, setShowKey] = useState(false);
  const [storageMode, setStorageMode] = useState<KeyStorageMode>(initialStorageMode);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setLocalValidationError('Please enter your Gemini API key before connecting.');
      inputRef.current?.focus();
      return;
    }
    setLocalValidationError(null);
    await onConnect(trimmed, storageMode);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setApiKey(text.trim());
        setLocalValidationError(null);
        onClearError();
      }
    } catch {
      inputRef.current?.focus();
    }
  };

  const handleClear = () => {
    setApiKey('');
    setLocalValidationError(null);
    onClearError();
    inputRef.current?.focus();
  };

  const activeError = localValidationError
    ? { title: 'API key required', message: localValidationError }
    : error;

  return (
    <div className="relative min-h-[100dvh] w-full flex flex-col justify-center items-center px-5 py-10 bg-white dark:bg-[#0E1016] text-slate-900 dark:text-slate-100 overflow-y-auto pt-safe pb-safe">
      {/* Soft top-centered ambient gradient */}
      <div
        className="pointer-events-none fixed top-[-140px] left-1/2 -translate-x-1/2 w-[560px] h-[420px] rounded-full blur-3xl opacity-25 dark:opacity-20"
        style={{
          background:
            'radial-gradient(circle, rgba(79,124,255,0.5) 0%, rgba(124,92,255,0.34) 48%, transparent 72%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md animate-fade-in-up">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center mb-8">
          <GeminiLogo size={64} glow animated />
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {t.appName}
          </h1>
          <p className="mt-1.5 text-sm font-medium gemini-gradient-text">
            {t.tagline}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-sm">
            {t.loginWelcome}
          </p>
        </div>

        {/* Form card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-[#F4F6FA] dark:bg-[#151822] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-sm"
        >
          <label
            htmlFor="gemini-api-key-input"
            className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
          >
            {t.apiKeyLabel}
          </label>

          <div
            className={`relative flex items-center rounded-2xl bg-white dark:bg-[#0E1016] border transition-colors ${
              activeError
                ? 'border-rose-500/70 focus-within:border-rose-500'
                : 'border-slate-200 dark:border-white/10 focus-within:border-indigo-500'
            }`}
          >
            <input
              ref={inputRef}
              id="gemini-api-key-input"
              type={showKey ? 'text' : 'password'}
              dir="ltr"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                if (localValidationError) setLocalValidationError(null);
                if (error) onClearError();
              }}
              placeholder={t.apiKeyPlaceholder}
              disabled={isConnecting}
              className="w-full min-h-[48px] bg-transparent pl-4 pr-28 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none font-mono"
            />
            <div className="absolute right-1.5 flex items-center">
              {apiKey ? (
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={isConnecting}
                  aria-label="Clear API key"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePaste}
                  disabled={isConnecting}
                  aria-label="Paste API key from clipboard"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                  <ClipboardPaste className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                disabled={isConnecting}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Persistence mode segmented control */}
          <div className="mt-4 grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#0E1016] border border-slate-200/60 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => setStorageMode('local')}
              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
                storageMode === 'local'
                  ? 'bg-white dark:bg-[#1D212E] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t.keepConnected}
            </button>
            <button
              type="button"
              onClick={() => setStorageMode('session')}
              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
                storageMode === 'session'
                  ? 'bg-white dark:bg-[#1D212E] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t.sessionOnly}
            </button>
          </div>

          {/* Error state */}
          {activeError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 p-3.5 text-sm text-rose-800 dark:text-rose-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <div className="min-w-0">
                <p className="font-semibold text-xs">{activeError.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                  {activeError.message}
                </p>
              </div>
            </div>
          )}

          {/* Primary Connect Button */}
          <button
            type="submit"
            disabled={isConnecting}
            className="mt-5 w-full min-h-[48px] rounded-2xl gemini-gradient-bg text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] transition disabled:opacity-65 cursor-pointer"
          >
            {isConnecting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.connecting}</span>
              </>
            ) : (
              <span>{t.connectBtn}</span>
            )}
          </button>

          {/* Secondary Get API Key link */}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#1D212E] border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200 text-sm font-medium flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-[#252A3A] transition-colors"
          >
            <span>{t.getApiKey}</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </a>
        </form>

        {/* Privacy note */}
        <div className="mt-5 flex items-start gap-2.5 px-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-indigo-500 dark:text-indigo-400" />
          <p>{t.privacySummary}</p>
        </div>

        {/* Optional PWA install button when supported */}
        <div className="mt-5 flex justify-center">
          <PWAInstallButton label={t.installApp} variant="subtle" />
        </div>
      </div>
    </div>
  );
};
