import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// A row of numbered circles joined by lines: done steps get a tick, the current one is highlighted.
export default function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center" aria-label="Progress">
      {steps.map((label, i) => (
        <li key={label} className={cn('flex items-center', i < steps.length - 1 && 'flex-1')} aria-current={i === current ? 'step' : undefined}>
          <span className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                'flex size-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors',
                i < current && 'border-primary bg-primary text-primary-foreground',
                i === current && 'border-primary bg-accent text-accent-foreground',
                i > current && 'border-border bg-card text-muted-foreground'
              )}
            >
              {i < current ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cn('hidden text-[11px] font-medium whitespace-nowrap sm:block', i === current ? 'text-foreground' : 'text-muted-foreground')}>{label}</span>
          </span>
          {i < steps.length - 1 && <span className={cn('mx-2 mb-5 h-0.5 flex-1 rounded sm:mb-5', i < current ? 'bg-primary' : 'bg-border')} />}
        </li>
      ))}
    </ol>
  );
}
