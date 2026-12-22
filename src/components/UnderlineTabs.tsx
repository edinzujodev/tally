import { cn } from '@/lib/utils';

// Tabs with an underline under the active one (the invoice status tabs).
export default function UnderlineTabs<T extends string>({ value, onChange, options }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            '-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-3 py-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground',
            o.value === value && 'border-primary text-primary hover:text-primary'
          )}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={cn('rounded-full bg-muted px-1.5 text-[11px] tabular-nums', o.value === value && 'bg-accent')}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
