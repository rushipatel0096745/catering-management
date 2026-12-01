import { AlertTriangle, Ban, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { EVENT_STATUS_KEY } from '@/lib/i18nKeys';
import { cn } from '@/lib/utils';
import type { DayStatusResult } from './calendarUtils';
import type { DateOtherOrder } from './useCalendar';

interface DayAvailabilityAlertProps {
  date: string;
  statusResult: DayStatusResult;
  otherOrders: DateOtherOrder[];
  showCalendarLink?: boolean;
}

const STYLE_BY_STATUS = {
  blocked: 'border-slate-300 bg-slate-100 text-slate-900',
  overbooked: 'border-red-300 bg-red-50 text-red-950',
  full: 'border-amber-300 bg-amber-50 text-amber-950',
  free: 'border-blue-300 bg-blue-50 text-blue-950',
  available: '',
} as const;

export function DayAvailabilityAlert({
  date,
  statusResult,
  otherOrders,
  showCalendarLink = false,
}: DayAvailabilityAlertProps) {
  const { t } = useTranslation();

  if (statusResult.status === 'available' && otherOrders.length === 0) {
    return null;
  }

  const Icon =
    statusResult.status === 'blocked'
      ? Ban
      : statusResult.status === 'free'
        ? Info
        : AlertTriangle;

  const heading =
    statusResult.status === 'blocked'
      ? t('calendar.warning.blocked', { title: statusResult.blockTitle })
      : statusResult.status === 'overbooked'
        ? t('calendar.warning.overbooked', {
            count: statusResult.count,
            limit: statusResult.limit,
          })
        : statusResult.status === 'full'
          ? t('calendar.warning.full', {
              count: statusResult.count,
              limit: statusResult.limit,
            })
          : t('calendar.warning.underLimit', {
              count: statusResult.count,
              limit: statusResult.limit,
            });

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-2 rounded-md border p-3 text-sm',
        STYLE_BY_STATUS[statusResult.status],
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <Icon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="font-semibold">{heading}</p>
        </div>
        {showCalendarLink && (
          <Link
            to={`/calendar?date=${date}`}
            className="shrink-0 text-xs font-medium underline hover:opacity-80"
          >
            {t('calendar.viewInCalendar')}
          </Link>
        )}
      </div>

      {otherOrders.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-6 text-xs">
          {otherOrders.map((o) => (
            <li key={o.id}>
              <Link to={`/orders/${o.id}`} className="underline hover:opacity-80">
                #{o.bill_no} — {o.title || t('orders.title')}
              </Link>{' '}
              ({t(EVENT_STATUS_KEY[o.status])})
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
