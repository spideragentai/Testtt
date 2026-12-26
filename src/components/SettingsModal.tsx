import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type AppLanguage,
  type AppSettings,
  type GeminiModelInfo,
  type TextSize,
  type ThemeMode,
} from '../types';
import type { Translations } from '../i18n';
import { maskApiKey } from '../services/authStorage';
import { getAvailableVoices } from '../services/voiceService';
import { GeminiLogo } from './GeminiLogo';

interface SettingsModalProps {
  open: boolean;
  t: Translations;
  apiKey: string;
  keyStorageMode: 'local' | 'session';
  settings: AppSettings;
  models: GeminiModelInfo[];
  conversationCount: number;
  onUpdateSettings: (next: AppSettings) => void;
  onTestConnection: () => Promise<{ ok: boolean; message: string }>;
  onReplaceKey: () => void;
  onDisconnect: () => void;
  onExportConversations: () => void;
  onDeleteAllConversations: () => void;
  onClearCache: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  t,
  apiKey,
  keyStorageMode,
  settings,
  models,
  conversationCount,
  onUpdateSettings,
  onTestConnection,
  onReplaceKey,
  onDisconnect,
  onExportConversations,
  onDeleteAllConversations,
  onClearCache,
  onClose,
}) => {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setTestResult(null);
    const loadVoices = () => setVoices(getAvailableVoices());
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, [open]);

  if (!open) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await onTestConnection();
    setTestResult(res);
    setTesting(false);
  };

  const resetAiSettings = () => {
    onUpdateSettings({
      ...settings,
      systemInstruction: DEFAULT_SETTINGS.systemInstruction,
      responseLanguage: DEFAULT_SETTINGS.responseLanguage,
      temperature: null,
      maxOutputTokens: null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl h-[92dvh] sm:h-[84dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#12151F] border border-slate-200 dark:border-white/10 shadow-2xl animate-slide-up-sheet sm:animate-fade-in-up pb-safe overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-14 border-b border-slate-200/80 dark:border-white/[0.06] shrink-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {t.settings}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-5 py-6 space-y-8">
          {/* 1. Appearance */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Palette className="w-4 h-4 text-indigo-500" />
              <span>Appearance</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {([
                ['light', 'Light', Sun],
                ['dark', 'Dark', Moon],
                ['system', 'System', Monitor],
              ] as Array<[ThemeMode, string, React.FC<{ className?: string }>]>).map(
                ([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, theme: mode })}
                    className={`min-h-[44px] px-3 rounded-2xl border flex items-center justify-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                      settings.theme === mode
                        ? 'bg-indigo-500/12 border-indigo-500/40 text-indigo-700 dark:text-indigo-300'
                        : 'bg-[#F4F6FA] dark:bg-[#191D2A] border-slate-200/70 dark:border-white/[0.06] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                )
              )}
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-sm text-slate-700 dark:text-slate-300">Text size</span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A]">
                {([
                  ['sm', 'Small'],
                  ['md', 'Default'],
                  ['lg', 'Large'],
                ] as Array<[TextSize, string]>).map(([sz, label]) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, textSize: sz })}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      settings.textSize === sz
                        ? 'bg-white dark:bg-[#252B3D] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-sm text-slate-700 dark:text-slate-300">Interface language</span>
              <select
                value={settings.language}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, language: e.target.value as AppLanguage })
                }
                className="min-h-[40px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200/80 dark:border-white/10 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                <option value="en">English</option>
                <option value="fa">فارسی (Persian)</option>
                <option value="ar">العربية (Arabic)</option>
              </select>
            </div>
          </section>

          <hr className="border-slate-200/70 dark:border-white/[0.06]" />

          {/* 2. AI Settings */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Sliders className="w-4 h-4 text-purple-500" />
                <span>AI Settings</span>
              </div>
              <button
                type="button"
                onClick={resetAiSettings}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Reset defaults
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Default model
              </label>
              <select
                value={settings.defaultModelId}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, defaultModelId: e.target.value })
                }
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} ({m.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Custom system instructions
              </label>
              <textarea
                rows={3}
                value={settings.systemInstruction}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, systemInstruction: e.target.value })
                }
                placeholder="Guide tone, expertise, or formatting preferences across chats..."
                className="w-full rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200/80 dark:border-white/10 p-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Response language
                </label>
                <select
                  value={settings.responseLanguage}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, responseLanguage: e.target.value })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200/80 dark:border-white/10 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="auto">Auto (match user message)</option>
                  <option value="English">English</option>
                  <option value="Persian">Persian (فارسی)</option>
                  <option value="Arabic">Arabic (العربية)</option>
                  <option value="French">French</option>
                  <option value="Spanish">Spanish</option>
                  <option value="German">German</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Max output tokens (optional)
                </label>
                <input
                  type="number"
                  min={64}
                  max={65536}
                  placeholder="Model default"
                  value={settings.maxOutputTokens ?? ''}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      maxOutputTokens: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200/80 dark:border-white/10 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Temperature (optional override)
                </label>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {settings.temperature === null ? 'Default' : settings.temperature.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={settings.temperature ?? 1}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, temperature: Number(e.target.value) })
                }
                className="w-full accent-indigo-600"
              />
            </div>
          </section>

          <hr className="border-slate-200/70 dark:border-white/[0.06]" />

          {/* 3. Voice Settings */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Volume2 className="w-4 h-4 text-blue-500" />
              <span>Voice Settings</span>
            </div>

            {voices.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Speech synthesis voice
                </label>
                <select
                  value={settings.voiceName}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, voiceName: e.target.value })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200/80 dark:border-white/10 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="">System default voice</option>
                  {voices.map((v) => (
                    <option key={`${v.name}-${v.lang}`} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Speech speed
                </label>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {settings.speechRate.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.8}
                step={0.1}
                value={settings.speechRate}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, speechRate: Number(e.target.value) })
                }
                className="w-full accent-indigo-600"
              />
            </div>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Auto-speak AI responses
              </span>
              <input
                type="checkbox"
                checked={settings.autoSpeakResponses}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoSpeakResponses: e.target.checked })
                }
                className="w-5 h-5 accent-indigo-600"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <span className="text-sm text-slate-700 dark:text-slate-300 block">
                  Prefer Gemini Live API when supported
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Falls back to browser STT + Gemini + TTS if unavailable.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.preferLiveApi}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, preferLiveApi: e.target.checked })
                }
                className="w-5 h-5 accent-indigo-600 shrink-0"
              />
            </label>
          </section>

          <hr className="border-slate-200/70 dark:border-white/[0.06]" />

          {/* 4. API Settings */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <KeyRound className="w-4 h-4 text-emerald-500" />
              <span>API Settings</span>
            </div>

            <div className="rounded-2xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200/70 dark:border-white/[0.06] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Stored key</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {keyStorageMode === 'local' ? 'Saved on device' : 'Session only'}
                </span>
              </div>
              <p dir="ltr" className="text-sm font-mono text-slate-900 dark:text-slate-100">
                {maskApiKey(apiKey)}
              </p>
            </div>

            {testResult && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
                  testResult.ok
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/25'
                    : 'bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-500/25'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="min-h-[42px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                {testing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Test connection</span>
              </button>

              <button
                type="button"
                onClick={onReplaceKey}
                className="min-h-[42px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Replace key</span>
              </button>

              <button
                type="button"
                onClick={onDisconnect}
                className="min-h-[42px] px-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center justify-center gap-2 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </div>
          </section>

          <hr className="border-slate-200/70 dark:border-white/[0.06]" />

          {/* 5. Data */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Database className="w-4 h-4 text-slate-500" />
              <span>Data</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onExportConversations}
                disabled={conversationCount === 0}
                className="min-h-[42px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] disabled:opacity-45 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export ({conversationCount})</span>
              </button>

              <button
                type="button"
                onClick={onClearCache}
                className="min-h-[42px] px-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191D2A] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Clear cache</span>
              </button>

              <button
                type="button"
                onClick={onDeleteAllConversations}
                disabled={conversationCount === 0}
                className="min-h-[42px] px-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center justify-center gap-2 hover:bg-rose-100 dark:hover:bg-rose-500/20 disabled:opacity-45 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete all chats</span>
              </button>
            </div>
          </section>

          <hr className="border-slate-200/70 dark:border-white/[0.06]" />

          {/* 6. About & Security */}
          <section className="space-y-3 pb-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Info className="w-4 h-4 text-slate-500" />
              <span>About &amp; Privacy</span>
            </div>

            <div className="flex items-center gap-3">
              <GeminiLogo size={36} />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Gemini API
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your AI. Your API Key. · Installable Web App (PWA) · v1.0
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400 pt-1">
              <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <p>
                All requests go directly from your browser over HTTPS to Google’s official
                Gemini API endpoints (<code className="font-mono">generativelanguage.googleapis.com</code>)
                using only the key you supply. Conversations stay in local browser storage and
                exported files never include your API key. Note that browser storage is not
                hardware-backed like native Android Keystore.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
