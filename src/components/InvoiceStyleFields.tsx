import { useEffect, useState } from 'react';
import { PenLine, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import SignatureDialog from '@/components/SignatureDialog';
import { logoColors } from '@/lib/logo-color';
import { useTr } from '@/lib/ui';
import { STYLES } from '@/lib/state';
import type { InvoiceStyle, Theme } from '@/lib/types';
import { cn } from '@/lib/utils';

export const SWATCHES = ['#5b4fe0', '#0ea5a4', '#ef4565', '#22b573', '#f59e0b', '#1f2937'];

const STYLE_NAMES: Record<InvoiceStyle, string> = { classic: 'Classic', modern: 'Modern', minimal: 'Minimal' };

// A tiny drawing of each layout, like the "Invoice style" thumbnails.
function Thumb({ style, color }: { style: InvoiceStyle; color: string }) {
  return (
    <svg viewBox="0 0 60 78" className="h-16 w-12 rounded-sm bg-white shadow-xs ring-1 ring-border" aria-hidden="true">
      {style === 'modern' && <rect x="0" y="0" width="60" height="16" fill={color} />}
      {style !== 'modern' && <rect x="6" y="8" width="22" height="5" rx="1" fill={color} />}
      <rect x="6" y="22" width="20" height="3" rx="1" fill="#cbd0e0" />
      <rect x="34" y="22" width="20" height="3" rx="1" fill="#cbd0e0" />
      {style === 'minimal' ? <rect x="6" y="34" width="48" height="1.5" fill={color} /> : <rect x="6" y="32" width="48" height="6" fill={color} opacity={style === 'classic' ? 1 : 0.18} />}
      <rect x="6" y="43" width="48" height="2.5" rx="1" fill="#e3e6f0" />
      <rect x="6" y="50" width="48" height="2.5" rx="1" fill="#e3e6f0" />
      <rect x="34" y="60" width="20" height="6" rx="1.5" fill={color} opacity="0.85" />
    </svg>
  );
}

// Colour, layout and signature of an invoice. Used for each invoice and for the defaults in Configuration.
export default function InvoiceStyleFields({ color, style, signature, logo, themes = [], onRemoveTheme, onChange }: {
  color: string;
  style: InvoiceStyle;
  signature: string;
  /** The business logo; its main colours are offered as theme colours. */
  logo?: string;
  /** Saved named themes, shown as chips. */
  themes?: Theme[];
  onRemoveTheme?: (id: string) => void;
  onChange: (patch: { color?: string; style?: InvoiceStyle; signature?: string }) => void;
}) {
  const tr = useTr();
  const [signing, setSigning] = useState(false);
  const [fromLogo, setFromLogo] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    if (!logo) setFromLogo([]);
    else logoColors(logo).then((c) => live && setFromLogo(c));
    return () => { live = false; };
  }, [logo]);
  const swatch = (c: string, title?: string) => (
    <button
      key={c}
      type="button"
      title={title}
      aria-label={title ? `${title} ${c}` : c}
      aria-pressed={color.toLowerCase() === c}
      onClick={() => onChange({ color: c })}
      className={cn('size-8 rounded-full ring-offset-2 ring-offset-card transition', color.toLowerCase() === c && 'ring-2 ring-primary')}
      style={{ background: c }}
    />
  );
  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <span className="text-sm font-medium">{tr('Invoice style')}</span>
        <div className="flex flex-wrap gap-3">
          {STYLES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={style === s}
              onClick={() => onChange({ style: s })}
              className={cn('grid justify-items-center gap-1.5 rounded-lg border-2 border-transparent p-1.5 text-xs text-muted-foreground', style === s && 'border-primary text-primary')}
            >
              <Thumb style={s} color={color} />
              {tr(STYLE_NAMES[s])}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-2">
        <span className="text-sm font-medium">{tr('Theme color')}</span>
        <div className="flex flex-wrap items-center gap-2.5">
          {fromLogo.length > 0 && (
            <>
              {fromLogo.map((c) => swatch(c, tr('From your logo')))}
              <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
            </>
          )}
          {SWATCHES.filter((c) => !fromLogo.includes(c)).map((c) => swatch(c))}
          <label className="relative size-8 cursor-pointer overflow-hidden rounded-full border-2 border-dashed text-center text-xs leading-7 text-muted-foreground" title={tr('Pick any color')}>
            +
            <input type="color" value={color} onChange={(e) => onChange({ color: e.target.value })} className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={tr('Pick any color')} />
          </label>
        </div>
        {themes.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {themes.map((t) => (
              <span key={t.id} className={cn('inline-flex items-center gap-1.5 rounded-full border py-1 pr-1.5 pl-2.5 text-xs', color.toLowerCase() === t.color.toLowerCase() && 'border-primary bg-accent')}>
                <button type="button" className="inline-flex items-center gap-1.5" onClick={() => onChange({ color: t.color })}>
                  <span className="size-3.5 rounded-full" style={{ background: t.color }} />
                  {t.name}
                </button>
                {onRemoveTheme && <button type="button" aria-label={tr('Remove')} className="rounded-full p-0.5 text-muted-foreground hover:text-foreground" onClick={() => onRemoveTheme(t.id)}><X className="size-3" /></button>}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-2">
        <span className="text-sm font-medium">{tr('Signature')}</span>
        {signature ? (
          <div className="flex items-center gap-3">
            <img src={signature} alt="" className="h-14 max-w-48 rounded-md border bg-white object-contain p-1.5" />
            <Button type="button" variant="outline" size="sm" onClick={() => setSigning(true)}><PenLine /> {tr('Change')}</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ signature: '' })}><Trash2 /> {tr('Remove')}</Button>
          </div>
        ) : (
          <div><Button type="button" variant="outline" size="sm" onClick={() => setSigning(true)}><PenLine /> {tr('Add signature')}</Button></div>
        )}
      </div>
      <SignatureDialog open={signing} onClose={() => setSigning(false)} onSave={(signature) => { onChange({ signature }); setSigning(false); }} />
    </div>
  );
}
