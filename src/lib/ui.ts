import { useCallback } from 'react';
import { useStore } from './store';
import { BS } from './ui-bs';
import { DE } from './ui-de';
import { FR } from './ui-fr';
import { ES } from './ui-es';

export const DICTIONARIES: Record<string, Record<string, string>> = { 'bs-BA': BS, 'de-DE': DE, 'fr-FR': FR, 'es-ES': ES };

// The interface is written in English; other languages are looked up by the English text, and anything
// without a translation simply stays in English. {name} placeholders are filled from `vars`.
export type Tr = (text: string, vars?: Record<string, string | number>) => string;

export function translate(lang: string, text: string, vars?: Record<string, string | number>) {
  const base = DICTIONARIES[lang]?.[text] || text;
  return vars ? base.replace(/\{(\w+)\}/g, (_: string, key: string) => String(vars[key] ?? '')) : base;
}

export function useTr() {
  const { state } = useStore();
  const lang = state.profile.uiLanguage;
  return useCallback<Tr>((text, vars) => translate(lang, text, vars), [lang]);
}
