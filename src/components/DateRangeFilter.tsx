import { useState } from 'react';
import { DayPicker, type DateRange } from 'react-day-picker';
import 'react-day-picker/style.css';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DAY_LOCALES, enGB, fromISO, toISO } from '@/lib/day-locales';
import { formatDate } from '@/lib/invoice';
import { useTr } from '@/lib/ui';
import type { DateRange as Range } from '@/lib/expenses';

// A button that opens a calendar to pick "from – to". An empty range means "any date".
export default function DateRangeFilter({ value, onChange, lang, presets }: {
  value: Range;
  onChange: (r: Range) => void;
  lang: string;
  presets?: { label: string; range: Range }[];
}) {
  const tr = useTr();
  const [open, setOpen] = useState(false);
  const selected: DateRange = { from: fromISO(value.from), to: fromISO(value.to) };
  const text = value.from || value.to ? `${value.from ? formatDate(value.from) : '…'} – ${value.to ? formatDate(value.to) : '…'}` : tr('Any date');
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="bg-card font-normal">
          <CalendarDays className="text-muted-foreground" />
          <span className="tabular-nums">{text}</span>
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" align="end">
        <DayPicker
          mode="range"
          selected={selected}
          onSelect={(r) => onChange({ from: r?.from ? toISO(r.from) : '', to: r?.to ? toISO(r.to) : r?.from ? toISO(r.from) : '' })}
          locale={DAY_LOCALES[lang as keyof typeof DAY_LOCALES] || enGB}
          weekStartsOn={1}
          defaultMonth={selected.from || new Date()}
          showOutsideDays
        />
        <div className="flex flex-wrap items-center gap-1 border-t px-1 pt-2">
          {presets?.map((p) => (
            <Button key={p.label} type="button" variant="ghost" size="sm" onClick={() => { onChange(p.range); setOpen(false); }}>{p.label}</Button>
          ))}
          <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => { onChange({ from: '', to: '' }); setOpen(false); }}>{tr('Clear')}</Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>{tr('Done')}</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
