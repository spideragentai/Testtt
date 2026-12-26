import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileAudio,
  FileText,
  FileVideo,
  Pencil,
  RefreshCw,
  Share2,
  Square,
  Volume2,
} from 'lucide-react';
import type { ChatMessage, TextSize } from '../types';
import type { Translations } from '../i18n';
import { detectTextDirection } from '../utils/rtl';
import { formatFileSize } from '../utils/files';
import { GeminiLogo } from './GeminiLogo';

interface CodeBlockProps {
  className?: string;
  children?: React.ReactNode;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ className, children }) => {
  const [copied, setCopied] = useState(false);

  const langMatch = /language-([\w+-]+)/.exec(className || '');
  const language = langMatch ? langMatch[1] : 'code';

  const rawText = useMemo(() => {
    const extract = (node: React.ReactNode): string => {
      if (typeof node === 'string') return node;
      if (typeof node === 'number') return String(node);
      if (Array.isArray(node)) return node.map(extract).join('');
      if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
        return extract(node.props.children);
      }
      return '';
    };
    return extract(children).replace(/\n$/, '');
  }, [children]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      dir="ltr"
      className="my-3 rounded-2xl overflow-hidden bg-[#181B25] border border-white/[0.08] text-slate-100 text-left"
    >
      <div className="flex items-center justify-between px-3.5 py-2 bg-white/[0.04] border-b border-white/[0.06]">
        <span className="text-xs font-mono text-slate-400">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 min-h-[28px] px-2.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto custom-scrollbar p-3.5">
        <pre className="!m-0 !p-0">
          <code className={className}>{children}</code>
        </pre>
      </div>
    </div>
  );
};

interface ChatMessageItemProps {
  message: ChatMessage;
  t: Translations;
  textSize: TextSize;
  isStreaming?: boolean;
  isSpeaking?: boolean;
  onEditUserMessage?: (messageId: string, newText: string) => void;
  onRegenerate?: () => void;
  onRetry?: () => void;
  onSpeak?: (text: string, messageId: string) => void;
  onStopSpeaking?: () => void;
  onErrorAction?: (action: 'retry' | 'change_key' | 'select_model' | 'check_connection' | 'none') => void;
}

export const ChatMessageItem: React.FC<ChatMessageItemProps> = ({
  message,
  t,
  textSize,
  isStreaming = false,
  isSpeaking = false,
  onEditUserMessage,
  onRegenerate,
  onRetry,
  onSpeak,
  onStopSpeaking,
  onErrorAction,
}) => {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(message.text);
  const [showThoughts, setShowThoughts] = useState(false);

  const dir = useMemo(() => detectTextDirection(message.text), [message.text]);
  const textSizeClass =
    textSize === 'sm' ? 'chat-text-sm' : textSize === 'lg' ? 'chat-text-lg' : 'chat-text-md';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text: message.text });
        return;
      } catch {
        // Fallback to copy
      }
    }
    void handleCopy();
  };

  const handleSaveEdit = () => {
    const trimmed = editValue.trim();
    if (!trimmed) return;
    setIsEditing(false);
    onEditUserMessage?.(message.id, trimmed);
  };

  if (message.role === 'user') {
    return (
      <div className="flex flex-col items-end gap-1.5 group animate-fade-in-up">
        {/* Attachments preview */}
        {message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap justify-end gap-2 max-w-[88%] sm:max-w-[75%]">
            {message.attachments.map((att) => (
              <div
                key={att.id}
                className="rounded-2xl overflow-hidden bg-[#F4F6FA] dark:bg-[#181C28] border border-slate-200/80 dark:border-white/[0.08]"
              >
                {att.kind === 'image' && att.dataUrl ? (
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="max-h-48 max-w-[220px] object-cover block"
                  />
                ) : (
                  <div className="flex items-center gap-2.5 px-3 py-2 text-xs text-slate-700 dark:text-slate-200">
                    {att.kind === 'audio' ? (
                      <FileAudio className="w-4 h-4 text-indigo-500 shrink-0" />
                    ) : att.kind === 'video' ? (
                      <FileVideo className="w-4 h-4 text-purple-500 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                    )}
                    <div className="min-w-0 max-w-[160px]">
                      <p className="truncate font-medium">{att.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatFileSize(att.size)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {isEditing ? (
          <div className="w-full max-w-[90%] sm:max-w-[78%] rounded-2xl bg-[#F4F6FA] dark:bg-[#181C28] border border-indigo-500/60 p-3">
            <textarea
              dir={dir}
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              rows={3}
              autoFocus
              className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 focus:outline-none resize-y"
            />
            <div className="mt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditValue(message.text);
                  setIsEditing(false);
                }}
                className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="min-h-[36px] px-4 rounded-xl text-xs font-semibold text-white gemini-gradient-bg hover:opacity-95 cursor-pointer"
              >
                {t.save}
              </button>
            </div>
          </div>
        ) : (
          message.text && (
            <div
              dir={dir}
              className={`max-w-[88%] sm:max-w-[75%] rounded-3xl rounded-ee-lg bg-[#EFF2F8] dark:bg-[#1C2130] text-slate-900 dark:text-slate-100 px-4 py-3 whitespace-pre-wrap break-words ${textSizeClass}`}
            >
              {message.text}
            </div>
          )
        )}

        {!isEditing && message.text && (
          <div className="flex items-center gap-0.5 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={t.copy}
              title={copied ? t.copied : t.copy}
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            {onEditUserMessage && (
              <button
                type="button"
                onClick={() => {
                  setEditValue(message.text);
                  setIsEditing(true);
                }}
                aria-label={t.edit}
                title={t.edit}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // Model error message
  if (message.isError && message.errorDetails) {
    const err = message.errorDetails;
    return (
      <div className="flex items-start gap-3 animate-fade-in-up">
        <div className="mt-1 shrink-0">
          <GeminiLogo size={24} />
        </div>
        <div className="flex-1 min-w-0 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 p-4 text-rose-900 dark:text-rose-100">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{err.title}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed opacity-90">{err.message}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {(err.actionHint === 'retry' || onRetry) && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[36px] px-3.5 rounded-xl bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 transition cursor-pointer"
              >
                {t.retry}
              </button>
            )}
            {err.actionHint === 'select_model' && onErrorAction && (
              <button
                type="button"
                onClick={() => onErrorAction('select_model')}
                className="min-h-[36px] px-3.5 rounded-xl bg-white dark:bg-white/10 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-50 dark:hover:bg-white/15 transition cursor-pointer"
              >
                Select another model
              </button>
            )}
            {err.actionHint === 'change_key' && onErrorAction && (
              <button
                type="button"
                onClick={() => onErrorAction('change_key')}
                className="min-h-[36px] px-3.5 rounded-xl bg-white dark:bg-white/10 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-50 dark:hover:bg-white/15 transition cursor-pointer"
              >
                {t.changeKey}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 animate-fade-in-up">
      <div className="mt-1 shrink-0">
        <GeminiLogo size={24} glow={isStreaming} animated={isStreaming} />
      </div>

      <div className="flex-1 min-w-0">
        {/* Optional collapsible thinking summary */}
        {message.thoughtText && (
          <div className="mb-2">
            <button
              type="button"
              onClick={() => setShowThoughts((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              {showThoughts ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <span>Reasoning</span>
            </button>
            {showThoughts && (
              <div
                dir={detectTextDirection(message.thoughtText)}
                className="mt-1.5 p-3 rounded-2xl bg-[#F4F6FA] dark:bg-[#151822] border border-slate-200/70 dark:border-white/[0.06] text-xs leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap"
              >
                {message.thoughtText}
              </div>
            )}
          </div>
        )}

        {/* Main Markdown text */}
        {message.text ? (
          <div
            dir={dir}
            className={`markdown-body text-slate-800 dark:text-slate-100 ${textSizeClass} ${
              isStreaming ? 'streaming-cursor' : ''
            }`}
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex, rehypeHighlight]}
              components={{
                pre: ({ children }) => <>{children}</>,
                code: ({ className, children, ...props }) => {
                  const isBlock = /language-/.test(className || '') || (typeof children === 'string' && children.includes('\n'));
                  if (isBlock) {
                    return <CodeBlock className={className}>{children}</CodeBlock>;
                  }
                  return (
                    <code className={className} {...props}>
                      {children}
                    </code>
                  );
                },
                a: ({ href, children }) => (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {message.text}
            </ReactMarkdown>
          </div>
        ) : isStreaming ? (
          <div className="flex items-center gap-2 py-1.5 text-sm text-slate-500 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:0ms]" />
            <span className="h-2 w-2 rounded-full bg-violet-500 animate-bounce [animation-delay:150ms]" />
            <span className="h-2 w-2 rounded-full bg-blue-500 animate-bounce [animation-delay:300ms]" />
          </div>
        ) : null}

        {/* Generated images */}
        {message.generatedMedia && message.generatedMedia.length > 0 && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {message.generatedMedia.map((item, idx) => (
              <div
                key={idx}
                className="relative group rounded-2xl overflow-hidden bg-[#F4F6FA] dark:bg-[#151822] border border-slate-200/70 dark:border-white/[0.08]"
              >
                <img
                  src={item.dataUrl}
                  alt={`Generated image ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block"
                />
                <a
                  href={item.dataUrl}
                  download={`gemini-image-${idx + 1}.${item.mimeType.includes('jpeg') ? 'jpg' : 'png'}`}
                  className="absolute bottom-2.5 end-2.5 min-h-[36px] px-3 rounded-xl bg-black/65 backdrop-blur-sm text-white text-xs font-medium inline-flex items-center gap-1.5 opacity-90 hover:opacity-100 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save</span>
                </a>
              </div>
            ))}
          </div>
        )}

        {/* Grounded web search citations */}
        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-white/[0.06]">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Sources
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {message.sources.map((src, i) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline max-w-full"
                >
                  <span className="truncate max-w-[220px]">
                    {i + 1}. {src.title}
                  </span>
                  <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Response action bar */}
        {!isStreaming && message.text && (
          <div className="mt-2 flex items-center gap-0.5 text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={t.copy}
              title={copied ? t.copied : t.copy}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>

            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label={t.regenerate}
                title={t.regenerate}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}

            {isSpeaking ? (
              <button
                type="button"
                onClick={onStopSpeaking}
                aria-label={t.stop}
                title={t.stop}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              onSpeak && (
                <button
                  type="button"
                  onClick={() => onSpeak(message.text, message.id)}
                  aria-label={t.readAloud}
                  title={t.readAloud}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              )
            )}

            <button
              type="button"
              onClick={handleShare}
              aria-label={t.share}
              title={t.share}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
