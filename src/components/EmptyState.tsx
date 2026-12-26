import React from 'react';
import {
  BookOpen,
  Code2,
  FileText,
  Image,
  Languages,
  Lightbulb,
  PenLine,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { getDynamicGreeting, type Translations } from '../i18n';
import { GeminiLogo } from './GeminiLogo';

interface Suggestion {
  id: string;
  category: string;
  prompt: string;
  icon: React.FC<{ className?: string }>;
  requiresAttachment?: 'image' | 'pdf';
}

const SUGGESTIONS_BY_LANG: Record<AppLanguage, Suggestion[]> = {
  en: [
    {
      id: 'write',
      category: 'Write something',
      prompt: 'Write a concise, warm follow-up email after a great product design interview.',
      icon: PenLine,
    },
    {
      id: 'explain',
      category: 'Explain a topic',
      prompt: 'Explain how quantum entanglement works using a clear everyday analogy.',
      icon: BookOpen,
    },
    {
      id: 'code',
      category: 'Generate code',
      prompt: 'Write a reusable TypeScript debounce hook with cleanup and comments.',
      icon: Code2,
    },
    {
      id: 'image',
      category: 'Analyze an image',
      prompt: 'Attach an image and ask me to extract text, describe details, or explain a screenshot.',
      icon: Image,
      requiresAttachment: 'image',
    },
    {
      id: 'brainstorm',
      category: 'Brainstorm ideas',
      prompt: 'Brainstorm 6 creative side-project ideas that solve real daily productivity problems.',
      icon: Lightbulb,
    },
    {
      id: 'translate',
      category: 'Translate text',
      prompt: 'Translate "Technology should feel effortless and human" into Persian, Arabic, and French with tone notes.',
      icon: Languages,
    },
    {
      id: 'summarize',
      category: 'Summarize a document',
      prompt: 'Attach a PDF or text file and I will summarize the key takeaways and action items.',
      icon: FileText,
      requiresAttachment: 'pdf',
    },
  ],
  fa: [
    {
      id: 'write',
      category: 'نوشتن متن',
      prompt: 'یک ایمیل پیگیری حرفه‌ای و صمیمی برای بعد از مصاحبه شغلی بنویس.',
      icon: PenLine,
    },
    {
      id: 'explain',
      category: 'توضیح یک موضوع',
      prompt: 'مفهوم درهم‌تنیدگی کوانتومی را با یک مثال ساده و روزمره توضیح بده.',
      icon: BookOpen,
    },
    {
      id: 'code',
      category: 'تولید کد',
      prompt: 'یک هوک debounce قابل استفاده مجدد در TypeScript همراه با توضیحات بنویس.',
      icon: Code2,
    },
    {
      id: 'image',
      category: 'تحلیل تصویر',
      prompt: 'یک تصویر ارسال کن تا متن آن را استخراج یا جزئیاتش را تحلیل کنم.',
      icon: Image,
      requiresAttachment: 'image',
    },
    {
      id: 'brainstorm',
      category: 'ایده‌پردازی',
      prompt: '۶ ایده کاربردی برای پروژه جانبی که مشکلات روزمره را حل کند پیشنهاد بده.',
      icon: Lightbulb,
    },
    {
      id: 'translate',
      category: 'ترجمه متن',
      prompt: 'این جمله را به فارسی، انگلیسی و عربی روان ترجمه کن: Technology should feel human.',
      icon: Languages,
    },
  ],
  ar: [
    {
      id: 'write',
      category: 'كتابة نص',
      prompt: 'اكتب بريداً إلكترونياً مهنياً ولطيفاً للمتابعة بعد مقابلة عمل ناجحة.',
      icon: PenLine,
    },
    {
      id: 'explain',
      category: 'شرح موضوع',
      prompt: 'اشرح كيف يعمل التشابك الكمي باستخدام تشبيه يومي بسيط.',
      icon: BookOpen,
    },
    {
      id: 'code',
      category: 'كتابة كود',
      prompt: 'اكتب دالة debounce قابلة لإعادة الاستخدام بلغة TypeScript مع شرح مختصر.',
      icon: Code2,
    },
    {
      id: 'image',
      category: 'تحليل صورة',
      prompt: 'أرفق صورة لأستخرج منها النص أو أشرح تفاصيلها.',
      icon: Image,
      requiresAttachment: 'image',
    },
    {
      id: 'brainstorm',
      category: 'عصف ذهني',
      prompt: 'اقترح 6 أفكار لمشاريع جانبية مبتكرة تحل مشكلات إنتاجية يومية.',
      icon: Lightbulb,
    },
    {
      id: 'translate',
      category: 'ترجمة نص',
      prompt: 'ترجم "Technology should feel effortless and human" إلى العربية والفارسية والفرنسية.',
      icon: Languages,
    },
  ],
};

interface EmptyStateProps {
  t: Translations;
  language: AppLanguage;
  onSelectPrompt: (prompt: string) => void;
  onTriggerAttachment: (kind: 'image' | 'pdf') => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  t,
  language,
  onSelectPrompt,
  onTriggerAttachment,
}) => {
  const greeting = getDynamicGreeting(t);
  const suggestions = SUGGESTIONS_BY_LANG[language] ?? SUGGESTIONS_BY_LANG.en;

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pt-8 pb-6 w-full max-w-3xl mx-auto">
      <div className="flex flex-col items-center text-center animate-fade-in-up">
        <GeminiLogo size={56} glow animated />
        <h1 className="mt-5 text-2xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
          <span className="gemini-gradient-text">{greeting}</span>
        </h1>
        <p className="mt-2 text-base sm:text-lg text-slate-500 dark:text-slate-400">
          {t.emptySubtitle}
        </p>
      </div>

      <div className="mt-8 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 animate-fade-in-up">
        {suggestions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.requiresAttachment) {
                  onTriggerAttachment(item.requiresAttachment);
                } else {
                  onSelectPrompt(item.prompt);
                }
              }}
              className="group text-start p-4 rounded-2xl bg-[#F4F6FA] dark:bg-[#151822] hover:bg-[#EAEFF6] dark:hover:bg-[#1C202E] border border-slate-200/70 dark:border-white/[0.06] transition-colors flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {item.category}
                </span>
                <Icon className="w-4 h-4 text-indigo-500/80 dark:text-indigo-400/80 shrink-0 group-hover:scale-105 transition-transform" />
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                {item.prompt}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
