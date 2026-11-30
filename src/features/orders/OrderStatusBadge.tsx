import { useTranslation } from 'react-i18next';
import { EVENT_STATUS_KEY } from '@/lib/i18nKeys';
import { cn } from '@/lib/utils';
import type { EventStatus } from '@/types/database';

const STATUS_STYLES: Record<EventStatus, string> = {
  enquiry: 'bg-slate-100 text-slate-800',
  quotation: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-blue-100 text-blue-800',
  in_progress: 'bg-purple-100 text-purple-800',
  completed: 'bg-emerald-100 text-emerald-800',
  settled: 'bg-green-100 text-green-900',
  cancelled: 'bg-red-100 text-red-800',
};

export function OrderStatusBadge({ status }: { status: EventStatus }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        STATUS_STYLES[status],
      )}
    >
      {t(EVENT_STATUS_KEY[status])}
    </span>
  );
}
