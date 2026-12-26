import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Menu,
  MoreVertical,
  Settings,
  SlidersHorizontal,
  SquarePen,
  Trash2,
  AudioLines,
  Download,
} from 'lucide-react';
import type { GeminiModelInfo } from '../types';
import type { Translations } from '../i18n';

interface TopBarProps {
  t: Translations;
  selectedModel: GeminiModelInfo | null;
  hasActiveConversation: boolean;
  onOpenSidebar: () => void;
  onOpenModelSelector: () => void;
  onNewChat: () => void;
  onOpenVoiceMode: () => void;
  onOpenTools: () => void;
  onOpenSettings: () => void;
  onExportChat: () => void;
  onDeleteConversation: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  t,
  selectedModel,
  hasActiveConversation,
  onOpenSidebar,
  onOpenModelSelector,
  onNewChat,
  onOpenVoiceMode,
  onOpenTools,
  onOpenSettings,
  onExportChat,
  onDeleteConversation,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-2 sm:px-4 h-14 pt-safe bg-white/85 dark:bg-[#0E1016]/85 backdrop-blur-md border-b border-slate-200/70 dark:border-white/[0.06]">
      {/* Left: Hamburger + Model Selector */}
      <div className="flex items-center gap-1 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open menu"
          className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onOpenModelSelector}
          className="min-h-[40px] max-w-[200px] sm:max-w-[260px] flex items-center gap-1.5 px-3 rounded-xl text-sm font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap cursor-pointer"
        >
          <span className="truncate">
            {selectedModel ? selectedModel.displayName : t.selectModel}
          </span>
          <ChevronDown className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
        </button>
      </div>

      {/* Right: New Chat + More menu */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onNewChat}
          aria-label={t.newChat}
          title={t.newChat}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <SquarePen className="w-[18px] h-[18px]" />
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="More options"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <MoreVertical className="w-[18px] h-[18px]" />
          </button>

          {menuOpen && (
            <div className="absolute end-0 top-12 w-52 rounded-2xl bg-white dark:bg-[#181C28] border border-slate-200 dark:border-white/10 shadow-xl py-1.5 z-40 animate-fade-in-up">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenVoiceMode();
                }}
                className="w-full min-h-[42px] px-3.5 flex items-center gap-3 text-sm text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <AudioLines className="w-4 h-4 text-indigo-500" />
                <span>{t.voiceMode}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenTools();
                }}
                className="w-full min-h-[42px] px-3.5 flex items-center gap-3 text-sm text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-slate-500" />
                <span>{t.tools}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
                className="w-full min-h-[42px] px-3.5 flex items-center gap-3 text-sm text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-500" />
                <span>{t.settings}</span>
              </button>

              {hasActiveConversation && (
                <>
                  <div className="my-1.5 border-t border-slate-200/70 dark:border-white/[0.07]" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onExportChat();
                    }}
                    className="w-full min-h-[42px] px-3.5 flex items-center gap-3 text-sm text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-slate-500" />
                    <span>Export chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDeleteConversation();
                    }}
                    className="w-full min-h-[42px] px-3.5 flex items-center gap-3 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{t.delete}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
