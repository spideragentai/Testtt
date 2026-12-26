import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Search,
  Settings,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation } from '../types';
import type { Translations } from '../i18n';
import { groupConversations, type ConversationGroupKey } from '../services/storageService';
import { detectTextDirection } from '../utils/rtl';
import { GeminiLogo } from './GeminiLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  conversations: Conversation[];
  activeConversationId: string | null;
  isOnline: boolean;
  isConnected: boolean;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePinConversation: (id: string) => void;
  onRequestDeleteConversation: (id: string) => void;
  onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onClose,
  t,
  conversations,
  activeConversationId,
  isOnline,
  isConnected,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onTogglePinConversation,
  onRequestDeleteConversation,
  onOpenSettings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const touchStartX = useRef<number | null>(null);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const groups = useMemo(() => groupConversations(filteredConversations), [filteredConversations]);

  const groupLabels: Record<ConversationGroupKey, string> = {
    pinned: t.pinned,
    today: t.today,
    yesterday: t.yesterday,
    prev7Days: t.prev7Days,
    prev30Days: t.prev30Days,
    older: t.older,
  };

  const commitRename = (id: string) => {
    const trimmed = editTitle.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const isRtl = document.documentElement.dir === 'rtl';
    if ((!isRtl && dx < -64) || (isRtl && dx > 64)) {
      onClose();
    }
    touchStartX.current = null;
  };

  const sidebarContent = (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="h-full w-72 max-w-[84vw] lg:w-72 flex flex-col bg-[#F7F8FC] dark:bg-[#11141C] border-e border-slate-200/80 dark:border-white/[0.06] pt-safe pb-safe"
    >
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-14 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <GeminiLogo size={26} />
          <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-white truncate">
            {t.appName}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* New Chat button */}
      <div className="px-3 pb-2 space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onClose();
          }}
          className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-[#1A1F2D] border border-slate-200/80 dark:border-white/[0.08] text-slate-900 dark:text-white text-sm font-medium flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-[#222839] transition-colors cursor-pointer"
        >
          <SquarePen className="w-4 h-4 text-indigo-500" />
          <span>{t.newChat}</span>
        </button>

        {/* Search conversations */}
        <div className="relative flex items-center rounded-xl bg-slate-200/60 dark:bg-[#0B0D13] border border-transparent focus-within:border-indigo-500/40 transition-colors">
          <Search className="w-4 h-4 text-slate-400 ms-3 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchChats}
            className="w-full min-h-[38px] bg-transparent px-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-2.5 py-2 space-y-4">
        {groups.length === 0 ? (
          <p className="text-center text-xs text-slate-500 dark:text-slate-500 py-8">
            {searchQuery ? 'No matching conversations' : t.noConversations}
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.key}>
              <h3 className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-500">
                {groupLabels[group.key]}
              </h3>
              <div className="space-y-0.5">
                {group.items.map((conv) => {
                  const isActive = conv.id === activeConversationId;
                  const isEditing = conv.id === editingId;
                  const menuOpen = conv.id === activeMenuId;

                  return (
                    <div key={conv.id} className="relative group">
                      {isEditing ? (
                        <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white dark:bg-[#1C2130] border border-indigo-500/50">
                          <input
                            type="text"
                            autoFocus
                            value={editTitle}
                            dir={detectTextDirection(editTitle)}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(conv.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(conv.id)}
                            className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-emerald-500 hover:bg-emerald-500/10 cursor-pointer"
                            aria-label="Save name"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div
                          className={`flex items-center rounded-xl transition-colors ${
                            isActive
                              ? 'bg-indigo-500/12 text-slate-900 dark:text-white font-medium'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          <button
                            type="button"
                            dir={detectTextDirection(conv.title)}
                            onClick={() => {
                              onSelectConversation(conv.id);
                              onClose();
                            }}
                            className="flex-1 min-w-0 min-h-[40px] px-2.5 text-start text-[13px] truncate cursor-pointer flex items-center gap-1.5"
                          >
                            {conv.pinned && (
                              <Pin className="w-3 h-3 text-indigo-500 shrink-0" />
                            )}
                            <span className="truncate">{conv.title}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuId(menuOpen ? null : conv.id);
                            }}
                            aria-label="Conversation options"
                            className="min-w-[34px] min-h-[34px] me-0.5 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {menuOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-30"
                            onClick={() => setActiveMenuId(null)}
                          />
                          <div className="absolute end-1 top-10 z-40 w-40 rounded-2xl bg-white dark:bg-[#191E2B] border border-slate-200 dark:border-white/10 shadow-xl py-1 animate-fade-in-up">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null);
                                setEditTitle(conv.title);
                                setEditingId(conv.id);
                              }}
                              className="w-full min-h-[38px] px-3 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{t.rename}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null);
                                onTogglePinConversation(conv.id);
                              }}
                              className="w-full min-h-[38px] px-3 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                            >
                              {conv.pinned ? (
                                <>
                                  <PinOff className="w-3.5 h-3.5" />
                                  <span>{t.unpin}</span>
                                </>
                              ) : (
                                <>
                                  <Pin className="w-3.5 h-3.5" />
                                  <span>{t.pin}</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null);
                                onRequestDeleteConversation(conv.id);
                              }}
                              className="w-full min-h-[38px] px-3 flex items-center gap-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t.delete}</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer: Install, Settings, Status */}
      <div className="p-2.5 border-t border-slate-200/80 dark:border-white/[0.06] space-y-1 shrink-0">
        <PWAInstallButton label={t.installApp} variant="row" />

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onClose();
          }}
          className="w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 text-slate-500" />
          <span className="font-medium">{t.settings}</span>
        </button>

        <div className="px-3 py-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>{!isOnline ? t.offline : isConnected ? t.connected : 'Not connected'}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block h-full shrink-0">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={onClose}
          />
          <aside className="relative z-10 h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
};
