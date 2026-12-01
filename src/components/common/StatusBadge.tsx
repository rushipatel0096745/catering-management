import { useTranslation } from 'react-i18next';
import { EVENT_STATUS_KEY } from '@/lib/i18nKeys';
import { cn } from '@/lib/utils';
import type { EventStatus } from '@/types/database';

const STATUS_STYLES: Record<EventStatus, string> = {
  enquiry: 'bg-slate-100 text-slate-800 border-slate-200',
  quotation: 'bg-amber-100 text-amber-900 border-amber-200',
  confirmed: 'bg-blue-100 text-blue-900 border-blue-200',
  in_progress: 'bg-purple-100 text-purple-900 border-purple-200',
  completed: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  settled: 'bg-green-100 text-green-900 border-green-200',
  cancelled: 'bg-red-100 text-red-900 border-red-200',
};

export function StatusBadge({ status, className }: { status: EventStatus; className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        STATUS_STYLES[status],
        className,
      )}
    >
      {t(EVENT_STATUS_KEY[status])}
    </span>
  );
}
