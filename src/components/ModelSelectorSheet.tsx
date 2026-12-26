import React, { useMemo, useState } from 'react';
import { Check, RefreshCw, Search, X } from 'lucide-react';
import type { GeminiModelInfo } from '../types';
import type { Translations } from '../i18n';

interface ModelSelectorSheetProps {
  open: boolean;
  t: Translations;
  models: GeminiModelInfo[];
  selectedModelId: string;
  isRefreshing: boolean;
  onSelect: (model: GeminiModelInfo) => void;
  onRefresh: () => void;
  onClose: () => void;
}

type FilterKey = 'all' | 'chat' | 'vision' | 'thinking' | 'image';

export const ModelSelectorSheet: React.FC<ModelSelectorSheetProps> = ({
  open,
  t,
  models,
  selectedModelId,
  isRefreshing,
  onSelect,
  onRefresh,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.filter((m) => {
      if (filter === 'chat' && !m.capabilities.chat) return false;
      if (filter === 'vision' && !m.capabilities.vision) return false;
      if (filter === 'thinking' && !m.capabilities.thinking) return false;
      if (filter === 'image' && !m.capabilities.imageGeneration) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
      );
    });
  }, [models, query, filter]);

  if (!open) return null;

  const formatCapabilities = (m: GeminiModelInfo): string => {
    const parts: string[] = [];
    if (m.capabilities.vision) parts.push('Vision');
    if (m.capabilities.audioInput) parts.push('Audio');
    if (m.capabilities.videoInput) parts.push('Video');
    if (m.capabilities.thinking) parts.push('Reasoning');
    if (m.capabilities.searchGrounding) parts.push('Search');
    if (m.capabilities.imageGeneration) parts.push('Image Gen');
    if (m.capabilities.liveAudio) parts.push('Live Audio');
    return parts.join(' · ') || 'Text';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#141722] border border-slate-200 dark:border-white/10 shadow-2xl animate-slide-up-sheet sm:animate-fade-in-up pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-3" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-200/70 dark:border-white/[0.06]">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {t.selectModel}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {models.length} models available for your API key
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh models"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search + Filter */}
        <div className="px-5 pt-3 pb-2 space-y-2.5">
          <div className="relative flex items-center rounded-xl bg-[#F4F6FA] dark:bg-[#0E1016] border border-slate-200/70 dark:border-white/[0.06]">
            <Search className="w-4 h-4 text-slate-400 ms-3 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter models..."
              className="w-full min-h-[40px] bg-transparent px-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F6FA] dark:bg-[#0E1016] overflow-x-auto custom-scrollbar">
            {([
              ['all', 'All'],
              ['chat', 'Chat'],
              ['vision', 'Multimodal'],
              ['thinking', 'Reasoning'],
              ['image', 'Image Gen'],
            ] as Array<[FilterKey, string]>).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-white dark:bg-[#1E2333] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Model list */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 py-2">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-10">
              No models match your filter.
            </p>
          ) : (
            <div className="space-y-1">
              {filtered.map((m) => {
                const isSelected = m.id === selectedModelId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onSelect(m);
                      onClose();
                    }}
                    className={`w-full text-start p-3.5 rounded-2xl transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-500/10 border border-indigo-500/30'
                        : 'hover:bg-slate-100 dark:hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {m.displayName}
                        </span>
                        {m.isRecommended && (
                          <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 shrink-0">
                            Recommended
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                        {m.id}
                      </p>
                      {m.description && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                          {m.description}
                        </p>
                      )}
                      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatCapabilities(m)}
                        {m.inputTokenLimit > 0 && ` · ${Math.round(m.inputTokenLimit / 1000)}K ctx`}
                      </p>
                    </div>
                    {isSelected && (
                      <Check className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
