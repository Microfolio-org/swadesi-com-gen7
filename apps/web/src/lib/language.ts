import { LANGUAGE_NAMES, RTL_LANGUAGES, SUPPORTED_LANGUAGES } from '@swadesi/types';
import type { LanguageCode } from '@swadesi/types';

export { LANGUAGE_NAMES, RTL_LANGUAGES, SUPPORTED_LANGUAGES };
export type { LanguageCode };

const STORAGE_KEY = 'swadesi_lang';

export function getStoredLanguage(): LanguageCode {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && SUPPORTED_LANGUAGES.includes(stored as LanguageCode)) {
    return stored as LanguageCode;
  }
  // Detect from browser
  const browserLang = navigator.language.split('-')[0] as LanguageCode;
  if (SUPPORTED_LANGUAGES.includes(browserLang)) {
    return browserLang;
  }
  return 'hi'; // Default to Hindi
}

export function setStoredLanguage(lang: LanguageCode): void {
  localStorage.setItem(STORAGE_KEY, lang);
  // Update document direction for RTL languages
  document.documentElement.dir = RTL_LANGUAGES.includes(lang) ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
}

export function isRTL(lang: LanguageCode): boolean {
  return RTL_LANGUAGES.includes(lang);
}
