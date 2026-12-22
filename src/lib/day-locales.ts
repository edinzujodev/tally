import { bs } from 'date-fns/locale/bs';
import { enGB } from 'date-fns/locale/en-GB';
import { de } from 'date-fns/locale/de';
import { fr } from 'date-fns/locale/fr';
import { es } from 'date-fns/locale/es';
import type { LangCode } from './types';

export const DAY_LOCALES = { 'bs-BA': bs, 'de-DE': de, 'fr-FR': fr, 'es-ES': es } as Partial<Record<LangCode, typeof enGB>>;
export { enGB };

export const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromISO = (iso: string) => (iso ? new Date(iso + 'T00:00:00') : undefined);
