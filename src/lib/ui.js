import { useCallback } from 'react';
import { useStore } from './store.jsx';
import { BS } from './ui-bs.js';

// The interface is written in English; Bosnian is looked up by the English text, and anything
// without a translation simply stays in English. {name} placeholders are filled from `vars`.
export function translate(lang, text, vars) {
  const base = (lang === 'bs-BA' && BS[text]) || text;
  return vars ? base.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? '')) : base;
}

export function useTr() {
  const { state } = useStore();
  const lang = state.profile.uiLanguage;
  return useCallback((text, vars) => translate(lang, text, vars), [lang]);
}
