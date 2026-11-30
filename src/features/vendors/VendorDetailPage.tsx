import { useState } from 'react';
import { ArrowLeft, FileImage, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ReceiptViewerDialog } from '@/features/expenses/ReceiptViewerDialog';
import { formatDate } from '@/lib/format';
import { PAY_MODE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { VendorPayment } from '@/types/database';
import {
  useSoftDeleteVendorPayment,
  useVendorDetail,
} from './useVendors';
import { VendorPaymentDialog } from './VendorPaymentDialog';

export function VendorDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = useVendorDetail(id);
  const softDeletePayment = useSoftDeleteVendorPayment(id ?? '');

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [deletingPayment, setDeletingPayment] = useState<VendorPayment | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-28 animate-pulse rounded-lg border bg-muted/40" />
        <div className="h-64 animate-pulse rounded-lg border bg-muted/40" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card className="p-6 text-center">
          <p className="text-sm font-medium">
            {error instanceof Error ? error.message : t('common.loadError')}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.retry')}
          </Button>
        </Card>
      </div>
    );
  }

  const { vendor, balance, creditExpenses, payments } = data;

  const handleConfirmDelete = async () => {
    if (!deletingPayment) return;
    try {
      await softDeletePayment.mutateAsync(deletingPayment.id);
      setDeletingPayment(null);
    } catch {
      // Toast handled by hook
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="min-h-[44px]">
          <Link to="/vendors">
            <ArrowLeft className="h-4 w-4" />
            {t('vendors.backToVendors')}
          </Link>
        </Button>

        <Button
          type="button"
          onClick={() => setPaymentDialogOpen(true)}
          className="min-h-[44px]"
        >
          <Plus className="h-4 w-4" />
          {t('vendors.addPayment')}
        </Button>
      </div>

      {/* Header card */}
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{vendor.name}</h1>
            {(vendor.phone || vendor.notes) && (
              <p className="mt-1 text-sm text-muted-foreground">
                {vendor.phone}
                {vendor.phone && vendor.notes ? ' · ' : ''}
                {vendor.notes}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 border-t pt-4">
            <div>
              <p className="text-xs text-muted-foreground">
                {t('vendors.creditPurchases')}
              </p>
              <p className="text-lg font-semibold tabular-nums">
                {formatINR(balance.credit_purchases_paise)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('vendors.paid')}</p>
              <p className="text-lg font-semibold tabular-nums text-emerald-700">
                {formatINR(balance.paid_paise)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('vendors.payable')}</p>
              <p
                className={cn(
                  'text-lg font-bold tabular-nums',
                  balance.payable_paise > 0 ? 'text-destructive' : 'text-emerald-700',
                )}
              >
                {formatINR(balance.payable_paise)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Two lists */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Credit purchases */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t('vendors.creditExpensesList')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {creditExpenses.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                {t('vendors.noCreditExpenses')}
              </p>
            ) : (
              <div className="divide-y">
                {creditExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{exp.category_name ?? '—'}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(exp.paid_on)} ·{' '}
                          {exp.event_id ? (
                            <Link
                              to={`/orders/${exp.event_id}`}
                              className="text-primary hover:underline"
                            >
                              {exp.event_bill_no ? `#${exp.event_bill_no} · ` : ''}
                              {exp.event_title || t('orders.title')}
                            </Link>
                          ) : (
                            t('expenses.overhead')
                          )}
                        </p>
                        {exp.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {exp.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {exp.receipt_path && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('expenses.viewReceipt')}
                            onClick={() => setViewingReceipt(exp.receipt_path)}
                          >
                            <FileImage className="h-4 w-4 text-primary" />
                          </Button>
                        )}
                        <span className="font-semibold tabular-nums">
                          {formatINR(exp.amount_paise)}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payments made */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('vendors.paymentsList')}</CardTitle>
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                {t('vendors.noPayments')}
              </p>
            ) : (
              <div className="divide-y">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">
                        {formatDate(pay.paid_on)} ·{' '}
                        {t(PAY_MODE_KEY[pay.mode])}
                      </p>
                      {pay.note && (
                        <p className="text-xs text-muted-foreground">{pay.note}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-semibold tabular-nums text-emerald-700">
                        {formatINR(pay.amount_paise)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t('common.delete')}
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeletingPayment(pay)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <VendorPaymentDialog
        vendorId={vendor.id}
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
      />

      <ReceiptViewerDialog
        receiptPath={viewingReceipt}
        open={Boolean(viewingReceipt)}
        onOpenChange={(open) => {
          if (!open) setViewingReceipt(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingPayment)}
        onOpenChange={(open) => {
          if (!open) setDeletingPayment(null);
        }}
        title={t('vendors.deletePaymentTitle')}
        description={t('vendors.deletePaymentConfirm', {
          amount: deletingPayment ? formatINR(deletingPayment.amount_paise) : '',
        })}
        confirmLabel={t('common.delete')}
        loading={softDeletePayment.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
