import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarClock, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { dueDateFor, effectiveStatus, formatDate, money, todayISO, totals } from '@/lib/invoice';
import { addDaysISO } from '@/lib/notifications';

// Overdue invoices, and sent invoices that fall due within a week.
export default function NotificationsBell() {
  const { state } = useStore();
  const tr = useTr();
  const items = useMemo(() => {
    const today = todayISO();
    const soon = addDaysISO(today, 7);
    return state.invoices
      .filter((i) => !i.archived)
      .map((inv) => ({ inv, status: effectiveStatus(inv), due: dueDateFor(inv), T: totals(inv) }))
      .filter((r) => r.status === 'overdue' || (r.status === 'sent' && r.due >= today && r.due <= soon))
      .sort((a, b) => a.due.localeCompare(b.due));
  }, [state.invoices]);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-full" aria-label={tr('Notifications')}>
          <Bell />
          {items.length > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive ring-2 ring-background" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="border-b px-4 py-3 text-sm font-semibold">{tr('Notifications')}</div>
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{tr('You are all caught up.')}</p>
        ) : (
          <ul className="max-h-80 divide-y overflow-y-auto">
            {items.map(({ inv, status, due, T }) => (
              <li key={inv.id}>
                <Link to={`/invoices/${inv.id}`} className="flex items-start gap-3 px-4 py-3 text-sm hover:bg-muted/60">
                  <span className={status === 'overdue' ? 'mt-0.5 rounded-full bg-red-50 p-1.5 text-red-600' : 'mt-0.5 rounded-full bg-amber-50 p-1.5 text-amber-600'}>
                    {status === 'overdue' ? <TriangleAlert className="size-3.5" /> : <CalendarClock className="size-3.5" />}
                  </span>
                  <span className="grid gap-0.5">
                    <span className="font-medium">{inv.number} · {inv.client?.name || tr('No client')}</span>
                    <span className="text-xs text-muted-foreground">
                      {status === 'overdue' ? tr('Overdue since {date}', { date: formatDate(due) }) : tr('Due {date}', { date: formatDate(due) })} · {money(T.balance, inv.currency)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
