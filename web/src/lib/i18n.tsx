import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Lang, Localized } from './types';
import { zh, type MessageKey } from './locales/zh';
import { en } from './locales/en';
import { ja } from './locales/ja';
import { ar } from './locales/ar';
import { vi } from './locales/vi';
import { ko } from './locales/ko';
import { es } from './locales/es';
import { pt } from './locales/pt';
import { ru } from './locales/ru';
import { tr } from './locales/tr';
import { fr } from './locales/fr';
import { id } from './locales/id';
import { hi } from './locales/hi';

export type { Lang, MessageKey };

export interface LangMeta {
  code: Lang;
  /** Native name shown in the language menu */
  label: string;
  /** Short badge shown on the toggle button */
  short: string;
}

export const LANGS: LangMeta[] = [
  { code: 'zh', label: '中文', short: '中' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'ja', label: '日本語', short: '日' },
  { code: 'ko', label: '한국어', short: '한' },
  { code: 'es', label: 'Español', short: 'ES' },
  { code: 'pt', label: 'Português', short: 'PT' },
  { code: 'ru', label: 'Русский', short: 'RU' },
  { code: 'tr', label: 'Türkçe', short: 'TR' },
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'vi', label: 'Tiếng Việt', short: 'VI' },
  { code: 'id', label: 'Bahasa Indonesia', short: 'ID' },
  { code: 'hi', label: 'हिन्दी', short: 'हि' },
  { code: 'ar', label: 'العربية', short: 'ع' },
];

const DECKS: Record<Lang, Record<MessageKey, string>> = { zh, en, ja, ko, es, pt, ru, tr, fr, vi, id, hi, ar };

const STORAGE_KEY = 'sparkpass.lang.v1';
const HTML_LANG: Record<Lang, string> = {
  zh: 'zh-CN',
  en: 'en',
  ja: 'ja',
  ko: 'ko',
  es: 'es',
  pt: 'pt-BR',
  ru: 'ru',
  tr: 'tr',
  fr: 'fr',
  vi: 'vi',
  id: 'id',
  hi: 'hi',
  ar: 'ar',
};
const OTHER_LANGS: Exclude<Lang, 'zh'>[] = ['en', 'ja', 'ar', 'vi', 'ko', 'es', 'pt', 'ru', 'tr', 'fr', 'id', 'hi'];

/** Pick the translation for the current language, falling back to the base text. */
export function loc(lang: Lang, base: string | undefined, i18n: Localized | undefined): string {
  if (lang === 'zh') return base ?? '';
  return i18n?.[lang] ?? base ?? '';
}

type Vars = Record<string, string | number>;

function interpolate(tpl: string, vars?: Vars): string {
  if (!vars) return tpl;
  return tpl.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

/** Pure translation usable outside React (e.g. when writing ledger events in every language). */
export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  const deck = DECKS[lang] ?? DECKS.zh;
  return interpolate(deck[key] ?? DECKS.en[key] ?? key, vars);
}

/** Build the Chinese source string plus translations for every other locale. */
export function localize(key: MessageKey, vars?: Vars): { zh: string; i18n: Localized } {
  const i18n: Localized = {};
  for (const l of OTHER_LANGS) i18n[l] = translate(l, key, vars);
  return { zh: translate('zh', key, vars), i18n };
}

const PREFIX_ORDER: Array<[string, Lang]> = [
  ['zh', 'zh'],
  ['ja', 'ja'],
  ['ko', 'ko'],
  ['vi', 'vi'],
  ['ar', 'ar'],
  ['es', 'es'],
  ['pt', 'pt'],
  ['ru', 'ru'],
  ['tr', 'tr'],
  ['fr', 'fr'],
  ['id', 'id'],
  ['hi', 'hi'],
];

function detectLang(): Lang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && LANGS.some((l) => l.code === saved)) return saved as Lang;
  } catch {
    /* storage unavailable — fall back to the browser language */
  }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'zh').toLowerCase();
  for (const [prefix, code] of PREFIX_ORDER) {
    if (nav.startsWith(prefix)) return code;
  }
  return 'en';
}

interface I18nValue {
  lang: Lang;
  dir: 'ltr' | 'rtl';
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Vars) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => detectLang());

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const t = useCallback((key: MessageKey, vars?: Vars) => translate(lang, key, vars), [lang]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = HTML_LANG[lang];
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = translate(lang, 'meta.title');
  }, [lang]);

  const value = useMemo<I18nValue>(
    () => ({ lang, dir: lang === 'ar' ? 'rtl' : 'ltr', setLang, t }),
    [lang, setLang, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
