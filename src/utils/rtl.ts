const RTL_REGEX = /[\u0591-\u07FF\u200F\u202B\u202E\uFB1D-\uFDFD\uFE70-\uFEFC]/;
const LTR_REGEX = /[A-Za-z]/;

/**
 * Determines primary reading direction for a piece of text so mixed
 * Persian/Arabic and English conversations align naturally.
 */
export function detectTextDirection(text: string): 'rtl' | 'ltr' {
  if (!text) return 'ltr';
  const sample = text.replace(/```[\s\S]*?```/g, '').trim();
  if (!sample) return 'ltr';

  // Inspect first meaningful strong character
  for (const ch of sample) {
    if (RTL_REGEX.test(ch)) return 'rtl';
    if (LTR_REGEX.test(ch)) return 'ltr';
  }
  return 'ltr';
}

export function isRtlLanguage(lang: string): boolean {
  return lang === 'fa' || lang === 'ar';
}
