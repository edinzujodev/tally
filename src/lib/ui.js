import { useCallback } from 'react';
import { useStore } from './store.jsx';
import { BS } from './ui-bs.js';
import { DE } from './ui-de.js';
import { FR } from './ui-fr.js';
import { ES } from './ui-es.js';

export const DICTIONARIES = { 'bs-BA': BS, 'de-DE': DE, 'fr-FR': FR, 'es-ES': ES };

// The interface is written in English; other languages are looked up by the English text, and anything
// without a translation simply stays in English. {name} placeholders are filled from `vars`.
export function translate(lang, text, vars) {
  const base = DICTIONARIES[lang]?.[text] || text;
  return vars ? base.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? '')) : base;
}

export function useTr() {
  const { state } = useStore();
  const lang = state.profile.uiLanguage;
  return useCallback((text, vars) => translate(lang, text, vars), [lang]);
}
