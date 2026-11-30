import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { PAY_MODE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import type { EventPayment } from '@/types/database';
import { PaymentFormDialog } from './PaymentFormDialog';
import {
  useEventPayments,
  useSoftDeletePayment,
  type PaymentWithUser,
} from './usePayments';

interface PaymentsTabProps {
  eventId: string;
  billTotalPaise: number;
  receivedPaise: number;
  duePaise: number;
}

export function PaymentsTab({
  eventId,
  billTotalPaise,
  receivedPaise,
  duePaise,
}: PaymentsTabProps) {
  const { t } = useTranslation();
  const { data = [], isLoading, isError, error, refetch } = useEventPayments(eventId);
  const softDelete = useSoftDeletePayment(eventId);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EventPayment | null>(null);
  const [deleting, setDeleting] = useState<EventPayment | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    try {
      await softDelete.mutateAsync(deleting.id);
      setDeleting(null);
    } catch {
      // Error toast handled by useCrudMutation
    }
  };

  const columns: DataTableColumn<PaymentWithUser>[] = [
    {
      key: 'date',
      header: t('payments.paidOn'),
      cell: (p) => <span className="whitespace-nowrap">{formatDate(p.paid_on)}</span>,
    },
    {
      key: 'mode',
      header: t('payments.mode'),
      cell: (p) => t(PAY_MODE_KEY[p.mode]),
    },
    {
      key: 'amount',
      header: t('payments.amount'),
      className: 'text-right tabular-nums font-semibold',
      cell: (p) => formatINR(p.amount_paise),
    },
    {
      key: 'note',
      header: t('common.notes'),
      cell: (p) => (
        <span className="line-clamp-2 text-muted-foreground">{p.note || '—'}</span>
      ),
    },
    {
      key: 'added_by',
      header: t('payments.addedBy'),
      cell: (p) => p.added_by_name || '—',
    },
    {
      key: 'actions',
      header: t('common.actions'),
      className: 'text-right',
      cell: (p) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing(p);
              setDialogOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            {t('common.edit')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => setDeleting(p)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('common.delete')}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-3 gap-4 flex-1">
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.billTotal')}</p>
              <p className="text-lg font-bold tabular-nums">{formatINR(billTotalPaise)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.received')}</p>
              <p className="text-lg font-semibold tabular-nums text-emerald-700">
                {formatINR(receivedPaise)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.due')}</p>
              <p className="text-lg font-semibold tabular-nums">{formatINR(duePaise)}</p>
            </div>
          </div>

          <Button
            type="button"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t('payments.addPayment')}
          </Button>
        </CardContent>
      </Card>

      <DataTable
        data={data}
        columns={columns}
        getRowId={(p) => p.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
        emptyTitle={t('payments.empty')}
      />

      <PaymentFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        eventId={eventId}
        payment={editing}
        billTotalPaise={billTotalPaise}
        receivedPaise={receivedPaise}
        duePaise={duePaise}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t('payments.deleteTitle')}
        description={t('payments.deleteConfirm', {
          amount: deleting ? formatINR(deleting.amount_paise) : '',
        })}
        confirmLabel={t('common.delete')}
        loading={softDelete.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
