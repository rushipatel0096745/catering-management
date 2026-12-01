import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Boxes,
  ClipboardCheck,
  IndianRupee,
  PackagePlus,
  PlusCircle,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useOrdersList } from '@/features/orders/useOrders';
import { formatDate } from '@/lib/format';
import { formatINR } from '@/lib/money';

export function QuickAddSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const role = useAuth((s) => s.profile?.role);
  const canCreateOrder = role === 'owner' || role === 'manager';
  const canAddPayment = role === 'owner' || role === 'manager' || role === 'accountant';

  const [pickingOrder, setPickingOrder] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const ordersQuery = useOrdersList();

  const filteredOrders = useMemo(() => {
    const list = ordersQuery.data ?? [];
    const q = orderSearch.trim().toLowerCase();
    return list
      .filter((o) => o.status !== 'cancelled')
      .filter((o) => {
        if (!q) return true;
        return (
          (o.title?.toLowerCase().includes(q) ?? false) ||
          (o.client_name?.toLowerCase().includes(q) ?? false) ||
          String(o.bill_no).includes(q)
        );
      })
      .slice(0, 15);
  }, [ordersQuery.data, orderSearch]);

  if (!open) return null;

  function go(to: string) {
    setPickingOrder(false);
    setOrderSearch('');
    onClose();
    navigate(to);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:p-4"
      onClick={() => {
        setPickingOrder(false);
        onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-t-2xl border bg-background p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-lg md:rounded-lg md:pb-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {pickingOrder && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setPickingOrder(false)}
                aria-label={t('common.back')}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <h2 className="text-base font-semibold">
              {pickingOrder ? t('quickAdd.pickOrder') : t('quickAdd.title')}
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setPickingOrder(false);
              onClose();
            }}
            aria-label={t('common.close')}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {!pickingOrder ? (
          <div className="grid grid-cols-2 gap-2">
            {canCreateOrder && (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-14 flex-col gap-1.5 py-3"
                onClick={() => go('/orders/new')}
              >
                <PlusCircle className="h-5 w-5 text-primary" />
                <span className="text-xs font-medium">{t('quickAdd.newOrder')}</span>
              </Button>
            )}
            {canAddPayment && (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-14 flex-col gap-1.5 py-3"
                onClick={() => setPickingOrder(true)}
              >
                <IndianRupee className="h-5 w-5 text-success" />
                <span className="text-xs font-medium">{t('quickAdd.addPayment')}</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-14 flex-col gap-1.5 py-3"
              onClick={() => go('/expenses/new')}
            >
              <Receipt className="h-5 w-5 text-primary" />
              <span className="text-xs font-medium">{t('quickAdd.addExpense')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-14 flex-col gap-1.5 py-3"
              onClick={() => go('/inventory/purchase')}
            >
              <PackagePlus className="h-5 w-5 text-primary" />
              <span className="text-xs font-medium">{t('quickAdd.stockPurchase')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-14 flex-col gap-1.5 py-3"
              onClick={() => go('/inventory/movements')}
            >
              <Boxes className="h-5 w-5 text-primary" />
              <span className="text-xs font-medium">{t('quickAdd.issueStock')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-14 flex-col gap-1.5 py-3"
              onClick={() => go('/attendance')}
            >
              <ClipboardCheck className="h-5 w-5 text-primary" />
              <span className="text-xs font-medium">{t('quickAdd.markAttendance')}</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                autoFocus
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder={t('orders.searchPlaceholder')}
                className="pl-9"
              />
            </div>
            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {filteredOrders.map((o) => (
                <button
                  key={o.event_id}
                  type="button"
                  onClick={() => go(`/orders/${o.event_id}?tab=payments`)}
                  className="flex w-full min-h-11 items-center justify-between gap-2 rounded-md border p-2.5 text-left text-sm hover:bg-muted cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      #{o.bill_no} · {o.title || o.client_name || t('orders.untitled')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(o.event_date)} {o.client_name ? `· ${o.client_name}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-destructive money-tabular">
                    {formatINR(o.due_paise)}
                  </span>
                </button>
              ))}
              {filteredOrders.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  {t('common.noResults')}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
