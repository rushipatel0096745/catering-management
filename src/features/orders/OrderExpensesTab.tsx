import { useMemo, useState } from 'react';
import { FileImage, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ReceiptViewerDialog } from '@/features/expenses/ReceiptViewerDialog';
import {
  useEventExpenses,
  useSoftDeleteExpense,
  type ExpenseWithRelations,
} from '@/features/expenses/useExpenses';
import { formatDate } from '@/lib/format';
import { EXPENSE_PAY_MODE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';

interface OrderExpensesTabProps {
  eventId: string;
}

export function OrderExpensesTab({ eventId }: OrderExpensesTabProps) {
  const { t } = useTranslation();
  const { data = [], isLoading, isError, error, refetch } = useEventExpenses(eventId);
  const softDelete = useSoftDeleteExpense();

  const [viewingReceipt, setViewingReceipt] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ExpenseWithRelations | null>(null);

  const totalPaise = useMemo(
    () => data.reduce((sum, e) => sum + e.amount_paise, 0),
    [data],
  );

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    try {
      await softDelete.mutateAsync(deleting.id);
      setDeleting(null);
    } catch {
      // Toast handled by hook
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base">{t('orders.detail.tabs.expenses')}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {t('expenses.total')}:{' '}
            <span className="font-semibold tabular-nums text-foreground">
              {formatINR(totalPaise)}
            </span>
          </p>
        </div>
        <Button asChild size="sm" className="min-h-[44px]">
          <Link to={`/expenses/new?eventId=${eventId}`}>
            <Plus className="h-4 w-4" />
            {t('expenses.addExpense')}
          </Link>
        </Button>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="h-24 animate-pulse rounded border bg-muted/40" />
        ) : isError ? (
          <div className="py-4 text-center">
            <p className="text-sm text-destructive">
              {error instanceof Error ? error.message : t('common.loadError')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => void refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.retry')}
            </Button>
          </div>
        ) : data.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t('expenses.emptyForEvent')}
          </p>
        ) : (
          <div className="divide-y">
            {data.map((row) => (
              <div
                key={row.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{row.category_name ?? '—'}</span>
                      <span className="text-xs text-muted-foreground">
                        · {formatDate(row.paid_on)} · {t(EXPENSE_PAY_MODE_KEY[row.mode])}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {row.vendor_id && row.vendor_name && (
                        <>
                          <Link
                            to={`/vendors/${row.vendor_id}`}
                            className="text-primary hover:underline"
                          >
                            {row.vendor_name}
                          </Link>
                          {row.description ? ' · ' : ''}
                        </>
                      )}
                      {row.description}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <span className="font-semibold tabular-nums">
                      {formatINR(row.amount_paise)}
                    </span>
                    <div className="flex items-center gap-1">
                      {row.receipt_path && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t('expenses.viewReceipt')}
                          onClick={() => setViewingReceipt(row.receipt_path)}
                        >
                          <FileImage className="h-4 w-4 text-primary" />
                        </Button>
                      )}
                      <Button asChild variant="ghost" size="icon" aria-label={t('common.edit')}>
                        <Link to={`/expenses/${row.id}/edit`}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t('common.delete')}
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleting(row)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </CardContent>

      <ReceiptViewerDialog
        receiptPath={viewingReceipt}
        open={Boolean(viewingReceipt)}
        onOpenChange={(open) => {
          if (!open) setViewingReceipt(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t('expenses.deleteTitle')}
        description={t('expenses.deleteConfirm', {
          amount: deleting ? formatINR(deleting.amount_paise) : '',
        })}
        confirmLabel={t('common.delete')}
        loading={softDelete.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </Card>
  );
}
