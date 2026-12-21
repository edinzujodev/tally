import { readdirSync, readFileSync } from 'node:fs';
import { LANGUAGES, labels, normLang } from './i18n.js';
import { DICTIONARIES, translate } from './ui.js';
import { migrateProfile } from './state.js';

// Every English string passed to tr('...') in the app.
function usedStrings() {
  const found = new Set();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (/\.jsx$/.test(entry.name)) {
        const src = readFileSync(path, 'utf8');
        for (const m of src.matchAll(/\btr\(\s*'((?:[^'\\]|\\.)*)'/g)) found.add(m[1].replace(/\\'/g, "'"));
      }
    }
  };
  walk('src');
  return found;
}

describe('languages', () => {
  it('offers English, Bosnian, German, French and Spanish', () => {
    expect(LANGUAGES.map((l) => l.code)).toEqual(['en-US', 'bs-BA', 'de-DE', 'fr-FR', 'es-ES']);
  });

  it('maps browser language codes onto a supported language', () => {
    expect(normLang('de')).toBe('de-DE');
    expect(normLang('fr-CA')).toBe('fr-FR');
    expect(normLang('es-MX')).toBe('es-ES');
    expect(normLang('bs')).toBe('bs-BA');
    expect(normLang('ja')).toBe('en-US');
    expect(normLang(undefined)).toBe('en-US');
  });

  it('has every invoice label in every language', () => {
    for (const { code } of LANGUAGES) {
      const t = labels(code);
      expect(Object.values(t).every(Boolean)).toBe(true);
      expect(t.paymentDetails).toBeTruthy();
    }
  });

  it('translates every interface string in every language', () => {
    const used = usedStrings();
    expect(used.size).toBeGreaterThan(100);
    for (const [code, dict] of Object.entries(DICTIONARIES)) {
      const missing = [...used].filter((s) => !dict[s]);
      expect(missing, `${code} is missing translations`).toEqual([]);
    }
  });

  it('keeps placeholders intact in every translation', () => {
    const en = Object.keys(DICTIONARIES['bs-BA']);
    for (const [code, dict] of Object.entries(DICTIONARIES)) {
      for (const key of en) {
        const want = (key.match(/\{\w+\}/g) || []).sort();
        const got = ((dict[key] || '').match(/\{\w+\}/g) || []).sort();
        expect(got, `${code}: ${key}`).toEqual(want);
      }
    }
  });

  it('fills placeholders in the new languages', () => {
    expect(translate('de-DE', 'Delete {number}?', { number: 'INV-1' })).toBe('INV-1 löschen?');
    expect(translate('fr-FR', 'Clients')).toBe('Clients');
  });

  it('gives each language a default note and keeps a saved language', () => {
    const p = migrateProfile({ defaultLanguage: 'fr' });
    expect(p.defaultLanguage).toBe('fr-FR');
    expect(p.defaultNotes['es-ES']).toBeTruthy();
    expect(migrateProfile({ uiLanguage: 'de-DE' }).uiLanguage).toBe('de-DE');
  });
});
