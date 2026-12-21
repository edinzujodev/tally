import { cn } from '@/lib/utils';

// A small row of buttons where exactly one is selected (filters, currency switch).
export default function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-md px-3 py-1 text-[13px] font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground',
            o.value === value && 'bg-card text-foreground shadow-xs'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
