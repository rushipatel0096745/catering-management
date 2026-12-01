import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';

type MoneyTone = 'default' | 'due' | 'received';

const TONE_CLASS: Record<MoneyTone, string> = {
  default: 'text-foreground',
  due: 'text-destructive',
  received: 'text-success',
};

export function MoneyText({
  paise,
  tone = 'default',
  emptyFallback = '—',
  className,
}: {
  paise: number | null | undefined;
  tone?: MoneyTone;
  emptyFallback?: string;
  className?: string;
}) {
  return (
    <span className={cn('money-tabular text-right font-semibold', TONE_CLASS[tone], className)}>
      {formatINR(paise, emptyFallback)}
    </span>
  );
}
