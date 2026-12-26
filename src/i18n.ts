import type { AppLanguage } from './types';

export interface Translations {
  appName: string;
  tagline: string;
  loginWelcome: string;
  apiKeyLabel: string;
  apiKeyPlaceholder: string;
  connectBtn: string;
  connecting: string;
  getApiKey: string;
  keepConnected: string;
  sessionOnly: string;
  privacySummary: string;
  newChat: string;
  searchChats: string;
  settings: string;
  connected: string;
  offline: string;
  emptyGreetingMorning: string;
  emptyGreetingAfternoon: string;
  emptyGreetingEvening: string;
  emptySubtitle: string;
  composerPlaceholder: string;
  today: string;
  yesterday: string;
  prev7Days: string;
  prev30Days: string;
  older: string;
  pinned: string;
  noConversations: string;
  voiceMode: string;
  models: string;
  tools: string;
  rename: string;
  delete: string;
  pin: string;
  unpin: string;
  cancel: string;
  save: string;
  copy: string;
  copied: string;
  regenerate: string;
  readAloud: string;
  stop: string;
  share: string;
  edit: string;
  retry: string;
  selectModel: string;
  changeKey: string;
  disconnect: string;
  installApp: string;
}

const en: Translations = {
  appName: 'Gemini API',
  tagline: 'Your AI. Your API Key.',
  loginWelcome: 'Connect directly to Google Gemini using your own API key from Google AI Studio.',
  apiKeyLabel: 'Gemini API Key',
  apiKeyPlaceholder: 'Paste your Gemini API key',
  connectBtn: 'Connect',
  connecting: 'Verifying key...',
  getApiKey: 'Get API Key',
  keepConnected: 'Keep connected on this device',
  sessionOnly: 'This session only',
  privacySummary: 'Your key is sent directly to Google Gemini API endpoints over HTTPS and never to third-party servers. Browser storage is less secure than a native device keystore.',
  newChat: 'New chat',
  searchChats: 'Search conversations',
  settings: 'Settings',
  connected: 'API connected',
  offline: 'Offline',
  emptyGreetingMorning: 'Good morning',
  emptyGreetingAfternoon: 'Good afternoon',
  emptyGreetingEvening: 'Good evening',
  emptySubtitle: 'How can I help you today?',
  composerPlaceholder: 'Message Gemini...',
  today: 'Today',
  yesterday: 'Yesterday',
  prev7Days: 'Previous 7 days',
  prev30Days: 'Previous 30 days',
  older: 'Older',
  pinned: 'Pinned',
  noConversations: 'No conversations yet',
  voiceMode: 'Voice Mode',
  models: 'Models',
  tools: 'Tools',
  rename: 'Rename',
  delete: 'Delete',
  pin: 'Pin',
  unpin: 'Unpin',
  cancel: 'Cancel',
  save: 'Save',
  copy: 'Copy',
  copied: 'Copied',
  regenerate: 'Regenerate',
  readAloud: 'Read aloud',
  stop: 'Stop',
  share: 'Share',
  edit: 'Edit',
  retry: 'Retry',
  selectModel: 'Select model',
  changeKey: 'Change API key',
  disconnect: 'Disconnect API key',
  installApp: 'Install app',
};

const fa: Translations = {
  appName: 'Gemini API',
  tagline: 'هوش مصنوعی شما. کلید API شما.',
  loginWelcome: 'با کلید API شخصی خود از Google AI Studio مستقیماً به Google Gemini متصل شوید.',
  apiKeyLabel: 'کلید API جمینای',
  apiKeyPlaceholder: 'کلید API خود را اینجا وارد کنید',
  connectBtn: 'اتصال',
  connecting: 'در حال بررسی کلید...',
  getApiKey: 'دریافت کلید API',
  keepConnected: 'اتصال روی این دستگاه ذخیره شود',
  sessionOnly: 'فقط برای همین نشست',
  privacySummary: 'کلید شما فقط از طریق HTTPS مستقیماً به سرورهای رسمی گوگل ارسال می‌شود و هرگز ذخیره نمی‌شود یا به سرویس دیگری فرستاده نمی‌شود. حافظه مرورگر امنیت کلیدخانه بومی سیستم‌عامل را ندارد.',
  newChat: 'گفتگوی جدید',
  searchChats: 'جستجو در گفتگوها',
  settings: 'تنظیمات',
  connected: 'API متصل است',
  offline: 'آفلاین',
  emptyGreetingMorning: 'صبح بخیر',
  emptyGreetingAfternoon: 'ظهر بخیر',
  emptyGreetingEvening: 'عصر بخیر',
  emptySubtitle: 'امروز چطور می‌توانم کمکتان کنم؟',
  composerPlaceholder: 'پیامی برای جمینای بنویسید...',
  today: 'امروز',
  yesterday: 'دیروز',
  prev7Days: '۷ روز گذشته',
  prev30Days: '۳۰ روز گذشته',
  older: 'قدیمی‌تر',
  pinned: 'سنجاق‌شده',
  noConversations: 'هنوز گفتگویی وجود ندارد',
  voiceMode: 'حالت صوتی',
  models: 'مدل‌ها',
  tools: 'ابزارها',
  rename: 'تغییر نام',
  delete: 'حذف',
  pin: 'سنجاق',
  unpin: 'برداشتن سنجاق',
  cancel: 'لغو',
  save: 'ذخیره',
  copy: 'کپی',
  copied: 'کپی شد',
  regenerate: 'تولید مجدد',
  readAloud: 'خواندن با صدا',
  stop: 'توقف',
  share: 'اشتراک‌گذاری',
  edit: 'ویرایش',
  retry: 'تلاش مجدد',
  selectModel: 'انتخاب مدل',
  changeKey: 'تغییر کلید API',
  disconnect: 'قطع اتصال کلید',
  installApp: 'نصب برنامه',
};

const ar: Translations = {
  appName: 'Gemini API',
  tagline: 'ذكاؤك الاصطناعي. مفتاح API الخاص بك.',
  loginWelcome: 'اتصل مباشرة بـ Google Gemini باستخدام مفتاح API الخاص بك من Google AI Studio.',
  apiKeyLabel: 'مفتاح Gemini API',
  apiKeyPlaceholder: 'الصق مفتاح Gemini API هنا',
  connectBtn: 'اتصال',
  connecting: 'جارٍ التحقق من المفتاح...',
  getApiKey: 'الحصول على مفتاح API',
  keepConnected: 'البقاء متصلاً على هذا الجهاز',
  sessionOnly: 'لهذه الجلسة فقط',
  privacySummary: 'يُرسل مفتاحك مباشرة إلى خوادم Google Gemini الرسمية عبر HTTPS فقط، ولا يُرسل لأي طرف ثالث. تخزين المتصفح أقل أماناً من خزنة مفاتيح النظام الأصلية.',
  newChat: 'محادثة جديدة',
  searchChats: 'البحث في المحادثات',
  settings: 'الإعدادات',
  connected: 'API متصل',
  offline: 'غير متصل',
  emptyGreetingMorning: 'صباح الخير',
  emptyGreetingAfternoon: 'مساء الخير',
  emptyGreetingEvening: 'مساء النور',
  emptySubtitle: 'كيف يمكنني مساعدتك اليوم؟',
  composerPlaceholder: 'اكتب رسالة لـ Gemini...',
  today: 'اليوم',
  yesterday: 'أمس',
  prev7Days: 'آخر 7 أيام',
  prev30Days: 'آخر 30 يوماً',
  older: 'أقدم',
  pinned: 'مثبتة',
  noConversations: 'لا توجد محادثات بعد',
  voiceMode: 'الوضع الصوتي',
  models: 'النماذج',
  tools: 'الأدوات',
  rename: 'إعادة تسمية',
  delete: 'حذف',
  pin: 'تثبيت',
  unpin: 'إلغاء التثبيت',
  cancel: 'إلغاء',
  save: 'حفظ',
  copy: 'نسخ',
  copied: 'تم النسخ',
  regenerate: 'إعادة التوليد',
  readAloud: 'قراءة بصوت عالٍ',
  stop: 'إيقاف',
  share: 'مشاركة',
  edit: 'تعديل',
  retry: 'إعادة المحاولة',
  selectModel: 'اختر نموذجاً',
  changeKey: 'تغيير مفتاح API',
  disconnect: 'فصل مفتاح API',
  installApp: 'تثبيت التطبيق',
};

const DICT: Record<AppLanguage, Translations> = { en, fa, ar };

export function getTranslations(lang: AppLanguage): Translations {
  return DICT[lang] ?? en;
}

export function getDynamicGreeting(t: Translations): string {
  const hour = new Date().getHours();
  if (hour < 12) return t.emptyGreetingMorning;
  if (hour < 17) return t.emptyGreetingAfternoon;
  return t.emptyGreetingEvening;
}
