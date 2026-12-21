import { Badge } from '@/components/ui/badge';
import { useTr } from '@/lib/ui';
import type { EffectiveStatus } from '@/lib/types';

export const cap = (word: string) => word[0].toUpperCase() + word.slice(1);

export default function StatusBadge({ status }: { status: EffectiveStatus }) {
  const tr = useTr();
  return <Badge variant={status}>{tr(cap(status))}</Badge>;
}
