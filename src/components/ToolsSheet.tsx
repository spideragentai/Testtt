import React from 'react';
import { Braces, Brain, Globe, ImagePlus, X } from 'lucide-react';
import type { GeminiModelInfo, ThinkingLevel, ToolOptions } from '../types';
import type { Translations } from '../i18n';

interface ToolsSheetProps {
  open: boolean;
  t: Translations;
  selectedModel: GeminiModelInfo | null;
  availableImageModels: GeminiModelInfo[];
  tools: ToolOptions;
  onChange: (next: ToolOptions) => void;
  onSwitchToImageModel: (model: GeminiModelInfo) => void;
  onClose: () => void;
}

export const ToolsSheet: React.FC<ToolsSheetProps> = ({
  open,
  t,
  selectedModel,
  availableImageModels,
  tools,
  onChange,
  onSwitchToImageModel,
  onClose,
}) => {
  if (!open) return null;

  const canSearch = Boolean(selectedModel?.capabilities.searchGrounding);
  const canImage = Boolean(selectedModel?.capabilities.imageGeneration);
  const canThink = Boolean(selectedModel?.capabilities.thinking);
  const canJson = Boolean(selectedModel?.capabilities.structuredJson);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#141722] border border-slate-200 dark:border-white/10 shadow-2xl animate-slide-up-sheet sm:animate-fade-in-up pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-200/70 dark:border-white/[0.06]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {t.tools}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5">
          {/* Google Search Grounding */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Globe className="w-5 h-5 text-blue-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Google Search grounding
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {canSearch
                    ? 'Ground answers in live web search and display clickable source links.'
                    : 'Not supported by the selected model. Choose a Gemini chat model.'}
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canSearch || tools.structuredJson}
              checked={tools.searchGrounding && canSearch}
              onChange={(e) => onChange({ ...tools, searchGrounding: e.target.checked })}
              className="w-5 h-5 mt-1 accent-indigo-600 cursor-pointer disabled:opacity-40"
            />
          </div>

          <div className="border-t border-slate-200/60 dark:border-white/[0.06]" />

          {/* Image Generation */}
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <ImagePlus className="w-5 h-5 text-purple-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Image generation
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {canImage
                      ? 'Generate or edit images directly with the selected model.'
                      : availableImageModels.length > 0
                        ? 'Switch to an image-capable model returned by your API key.'
                        : 'No image-generation models were reported for this API key (may require a paid tier).'}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                disabled={!canImage}
                checked={tools.imageGeneration && canImage}
                onChange={(e) =>
                  onChange({
                    ...tools,
                    imageGeneration: e.target.checked,
                    structuredJson: e.target.checked ? false : tools.structuredJson,
                  })
                }
                className="w-5 h-5 mt-1 accent-indigo-600 cursor-pointer disabled:opacity-40"
              />
            </div>

            {!canImage && availableImageModels.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSwitchToImageModel(availableImageModels[0]);
                  onChange({ ...tools, imageGeneration: true, structuredJson: false });
                  onClose();
                }}
                className="ms-8 min-h-[36px] px-3.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-medium hover:bg-indigo-500/20 transition cursor-pointer"
              >
                Switch to {availableImageModels[0].displayName}
              </button>
            )}
          </div>

          <div className="border-t border-slate-200/60 dark:border-white/[0.06]" />

          {/* Reasoning Depth */}
          <div className="space-y-2.5">
            <div className="flex items-start gap-3">
              <Brain className="w-5 h-5 text-indigo-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Reasoning depth
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {canThink
                    ? 'Adjust thinking budget for harder reasoning and coding tasks.'
                    : 'Not reported for the selected model.'}
                </p>
              </div>
            </div>
            <div className="ms-8 grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F4F6FA] dark:bg-[#0E1016]">
              {(['default', 'low', 'medium', 'high'] as ThinkingLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  disabled={!canThink}
                  onClick={() => onChange({ ...tools, thinkingLevel: lvl })}
                  className={`min-h-[34px] rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer disabled:opacity-40 ${
                    tools.thinkingLevel === lvl
                      ? 'bg-white dark:bg-[#1E2333] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200/60 dark:border-white/[0.06]" />

          {/* Structured JSON Output */}
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Braces className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Structured JSON output
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Request strict JSON responses with an optional JSON schema.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                disabled={!canJson || tools.imageGeneration}
                checked={tools.structuredJson && canJson}
                onChange={(e) =>
                  onChange({
                    ...tools,
                    structuredJson: e.target.checked,
                    searchGrounding: e.target.checked ? false : tools.searchGrounding,
                  })
                }
                className="w-5 h-5 mt-1 accent-indigo-600 cursor-pointer disabled:opacity-40"
              />
            </div>

            {tools.structuredJson && (
              <textarea
                dir="ltr"
                value={tools.jsonSchemaText}
                onChange={(e) => onChange({ ...tools, jsonSchemaText: e.target.value })}
                placeholder={'Optional JSON schema, e.g.\n{"type":"object","properties":{"summary":{"type":"string"}}}'}
                rows={3}
                className="w-full rounded-xl bg-[#F4F6FA] dark:bg-[#0E1016] border border-slate-200 dark:border-white/10 p-3 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            )}
          </div>
        </div>

        <div className="p-4 border-t border-slate-200/70 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-2xl gemini-gradient-bg text-white text-sm font-semibold hover:opacity-95 transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
