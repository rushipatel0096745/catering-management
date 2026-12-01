import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type StatTone = 'default' | 'success' | 'warning' | 'danger';

const TONE_BORDER: Record<StatTone, string> = {
  default: '',
  success: 'border-emerald-200 bg-emerald-50/40',
  warning: 'border-amber-200 bg-amber-50/40',
  danger: 'border-red-200 bg-red-50/40',
};

export function StatCard({
  label,
  value,
  subtitle,
  tone = 'default',
  to,
  className,
}: {
  label: string;
  value: ReactNode;
  subtitle?: string;
  tone?: StatTone;
  to?: string;
  className?: string;
}) {
  const inner = (
    <Card className={cn('transition-colors', TONE_BORDER[tone], to && 'hover:bg-muted/30', className)}>
      <CardContent className="p-4 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="text-xl font-bold tracking-tight money-tabular">{value}</div>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </CardContent>
    </Card>
  );

  return to ? (
    <Link to={to} className="block">
      {inner}
    </Link>
  ) : (
    inner
  );
}
