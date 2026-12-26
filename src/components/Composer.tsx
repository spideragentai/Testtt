import React, { useEffect, useRef } from 'react';
import {
  ArrowUp,
  AudioLines,
  Camera,
  FileAudio,
  FileText,
  FileVideo,
  Globe,
  ImagePlus,
  Loader2,
  Mic,
  Paperclip,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import type { Attachment, ToolOptions } from '../types';
import type { Translations } from '../i18n';
import { formatFileSize } from '../utils/files';
import { detectTextDirection } from '../utils/rtl';

interface ComposerProps {
  t: Translations;
  value: string;
  onChange: (val: string) => void;
  attachments: Attachment[];
  onFilesSelected: (files: FileList | null) => void;
  onRemoveAttachment: (id: string) => void;
  tools: ToolOptions;
  onOpenTools: () => void;
  onSend: () => void;
  onStop: () => void;
  isGenerating: boolean;
  isDictating: boolean;
  onToggleDictate: () => void;
  onOpenVoiceMode: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  cameraInputRef: React.RefObject<HTMLInputElement | null>;
}

export const Composer: React.FC<ComposerProps> = ({
  t,
  value,
  onChange,
  attachments,
  onFilesSelected,
  onRemoveAttachment,
  tools,
  onOpenTools,
  onSend,
  onStop,
  isGenerating,
  isDictating,
  onToggleDictate,
  onOpenVoiceMode,
  fileInputRef,
  cameraInputRef,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, 168);
    el.style.height = `${nextHeight}px`;
  }, [value]);

  const hasValidAttachments = attachments.some((a) => a.uploadStatus !== 'error');
  const isUploadingAny = attachments.some((a) => a.uploadStatus === 'uploading');
  const canSend = (value.trim().length > 0 || hasValidAttachments) && !isUploadingAny;

  const activeToolsCount =
    (tools.searchGrounding ? 1 : 0) +
    (tools.imageGeneration ? 1 : 0) +
    (tools.structuredJson ? 1 : 0) +
    (tools.thinkingLevel !== 'default' ? 1 : 0);

  const dir = detectTextDirection(value);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && window.innerWidth >= 768) {
      e.preventDefault();
      if (canSend && !isGenerating) {
        onSend();
      }
    }
  };

  return (
    <div className="w-full px-3 sm:px-5 pt-2 pb-3 pb-safe bg-gradient-to-t from-white via-white/95 to-transparent dark:from-[#0E1016] dark:via-[#0E1016]/95 dark:to-transparent">
      <div className="max-w-3xl mx-auto">
        {/* Attachment previews */}
        {attachments.length > 0 && (
          <div className="mb-2 flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
            {attachments.map((att) => (
              <div
                key={att.id}
                className={`relative shrink-0 rounded-2xl border flex items-center gap-2.5 overflow-hidden ${
                  att.uploadStatus === 'error'
                    ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-300 dark:border-rose-500/30 pr-8 pl-3 py-2'
                    : 'bg-[#F4F6FA] dark:bg-[#171B26] border-slate-200 dark:border-white/10'
                }`}
              >
                {att.kind === 'image' && att.dataUrl && att.uploadStatus !== 'error' ? (
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    className="h-16 w-16 object-cover block"
                  />
                ) : (
                  <div className="flex items-center gap-2 px-3 py-2 pr-8 max-w-[190px]">
                    {att.uploadStatus === 'uploading' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-500 shrink-0" />
                    ) : att.kind === 'audio' ? (
                      <FileAudio className="w-4 h-4 text-indigo-500 shrink-0" />
                    ) : att.kind === 'video' ? (
                      <FileVideo className="w-4 h-4 text-purple-500 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                        {att.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {att.uploadStatus === 'uploading'
                          ? `Uploading ${att.uploadProgress ?? 0}%`
                          : att.uploadStatus === 'error'
                            ? att.errorMessage || 'Error'
                            : formatFileSize(att.size)}
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                  className="absolute top-1 end-1 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black/85 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Active tools summary line */}
        {activeToolsCount > 0 && (
          <div className="mb-1.5 px-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-indigo-600 dark:text-indigo-400">
            {tools.searchGrounding && (
              <span className="inline-flex items-center gap-1 font-medium">
                <Globe className="w-3 h-3" /> Search
              </span>
            )}
            {tools.imageGeneration && (
              <span className="inline-flex items-center gap-1 font-medium">
                <ImagePlus className="w-3 h-3" /> Image generation
              </span>
            )}
            {tools.structuredJson && (
              <span className="font-medium">JSON output</span>
            )}
            {tools.thinkingLevel !== 'default' && (
              <span className="font-medium">Thinking: {tools.thinkingLevel}</span>
            )}
          </div>
        )}

        {/* Floating composer card */}
        <div className="rounded-[28px] bg-[#F4F6FA] dark:bg-[#161924] border border-slate-200/90 dark:border-white/[0.09] shadow-lg shadow-slate-900/5 dark:shadow-black/30 px-2.5 pt-2 pb-1.5 transition-colors focus-within:border-indigo-500/50">
          <textarea
            ref={textareaRef}
            dir={dir}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isDictating ? 'Listening...' : t.composerPlaceholder}
            className="w-full max-h-[168px] min-h-[40px] px-3 py-1.5 bg-transparent text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none focus:outline-none custom-scrollbar"
          />

          <div className="flex items-center justify-between gap-1 pt-0.5">
            {/* Left media & tools */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach file"
                title="Attach file"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <Paperclip className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                aria-label="Take photo"
                title="Take photo"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <Camera className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                onClick={onOpenTools}
                aria-label={t.tools}
                title={t.tools}
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                  activeToolsCount > 0
                    ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/12'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                }`}
              >
                <SlidersHorizontal className="w-[18px] h-[18px]" />
              </button>
            </div>

            {/* Right mic / voice / send / stop */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleDictate}
                aria-label="Voice dictation"
                title="Voice dictation"
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                  isDictating
                    ? 'text-white bg-rose-500 animate-pulse'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                }`}
              >
                <Mic className="w-[18px] h-[18px]" />
              </button>

              {isGenerating ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label={t.stop}
                  title={t.stop}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 active:scale-95 transition cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : canSend ? (
                <button
                  type="button"
                  onClick={onSend}
                  aria-label="Send message"
                  title="Send message"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full gemini-gradient-bg text-white shadow-sm hover:opacity-95 active:scale-95 transition cursor-pointer"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenVoiceMode}
                  aria-label={t.voiceMode}
                  title={t.voiceMode}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full gemini-gradient-bg text-white shadow-sm hover:opacity-95 active:scale-95 transition cursor-pointer"
                >
                  <AudioLines className="w-[18px] h-[18px]" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,application/pdf,text/*,audio/*,video/*,.md,.json,.csv,.ts,.tsx,.js,.jsx,.py,.java,.kt,.swift,.go,.rs,.html,.css,.sql,.yaml,.yml"
          className="hidden"
          onChange={(e) => {
            onFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            onFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
};
