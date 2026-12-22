import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import Segmented from '@/components/Segmented';
import { useTr } from '@/lib/ui';

const W = 520;
const H = 180;
const SCRIPT_FONTS = ['"Segoe Script", "Brush Script MT", cursive', '"Lucida Handwriting", "Apple Chancery", cursive', '"Snell Roundhand", "Segoe Print", cursive'];

// Crops the drawing to its ink, so the signature has no empty margins on the invoice.
function trimmed(canvas: HTMLCanvasElement): string {
  const ctx = canvas.getContext('2d')!;
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return '';
  const pad = 6;
  x0 = Math.max(x0 - pad, 0); y0 = Math.max(y0 - pad, 0);
  x1 = Math.min(x1 + pad, width - 1); y1 = Math.min(y1 + pad, height - 1);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext('2d')!.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

// Draw a signature with the mouse or a finger, or type your name in a handwriting font.
export default function SignatureDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (dataUrl: string) => void }) {
  const tr = useTr();
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [text, setText] = useState('');
  const [font, setFont] = useState(0);
  const [empty, setEmpty] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const ctx = () => {
    const c = canvas.current!.getContext('2d')!;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#111827';
    c.fillStyle = '#111827';
    return c;
  };
  const clear = () => {
    canvas.current?.getContext('2d')?.clearRect(0, 0, W, H);
    setEmpty(true);
  };

  useEffect(() => {
    if (open) { setMode('draw'); setText(''); setFont(0); setEmpty(true); }
  }, [open]);

  // Typed signatures are redrawn whenever the text or font changes.
  useEffect(() => {
    if (!open || mode !== 'type' || !canvas.current) return;
    const c = ctx();
    c.clearRect(0, 0, W, H);
    if (text.trim()) {
      c.font = `64px ${SCRIPT_FONTS[font]}`;
      c.textBaseline = 'middle';
      c.fillText(text, 16, H / 2, W - 32);
    }
    setEmpty(!text.trim());
  }, [open, mode, text, font]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'draw') return;
    canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const { x, y } = point(e);
    const c = ctx();
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 0.01, y + 0.01);
    c.stroke();
    setEmpty(false);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const { x, y } = point(e);
    const c = ctx();
    c.lineTo(x, y);
    c.stroke();
  };
  const up = () => { drawing.current = false; };

  const save = () => {
    const url = trimmed(canvas.current!);
    if (url) onSave(url);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={tr('Close')} className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{tr('Add signature')}</DialogTitle>
          <DialogDescription>{tr('It is printed at the bottom of the invoice.')}</DialogDescription>
        </DialogHeader>
        <Segmented
          value={mode}
          onChange={(m) => { setMode(m); clear(); }}
          options={[{ value: 'draw', label: tr('Draw') }, { value: 'type', label: tr('Type') }]}
        />
        {mode === 'type' && (
          <div className="flex gap-2">
            <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={tr('Your name')} />
            <Button type="button" variant="outline" onClick={() => setFont((f) => (f + 1) % SCRIPT_FONTS.length)}>{tr('Change style')}</Button>
          </div>
        )}
        <canvas
          ref={canvas}
          width={W}
          height={H}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label={tr('Signature')}
          className="w-full touch-none rounded-lg border border-dashed bg-white"
          style={{ cursor: mode === 'draw' ? 'crosshair' : 'default' }}
        />
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={clear}>{tr('Clear')}</Button>
          <Button type="button" variant="outline" onClick={onClose}>{tr('Cancel')}</Button>
          <Button type="button" onClick={save} disabled={empty}>{tr('Use signature')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
