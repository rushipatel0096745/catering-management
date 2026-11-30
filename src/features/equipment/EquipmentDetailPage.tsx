import { useMemo, useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/useAuth';
import { formatDate } from '@/lib/format';
import { EQUIP_MOVE_TYPE_KEY } from '@/lib/i18nKeys';
import {
  useDeleteEquipmentMovement,
  useEquipmentList,
  useEquipmentMovements,
  useEquipmentStatus,
} from './useEquipment';

export function EquipmentDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const role = useAuth((s) => s.profile?.role);
  const canDelete = role === 'owner' || role === 'manager';

  const { data: list = [] } = useEquipmentList();
  const { data: statuses = [] } = useEquipmentStatus();
  const { data: movements = [], isLoading } = useEquipmentMovements(id);
  const deleteMovement = useDeleteEquipmentMovement();

  const item = useMemo(() => list.find((e) => e.id === id), [list, id]);
  const status = useMemo(() => statuses.find((s) => s.equipment_id === id), [statuses, id]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon">
          <Link to="/equipment" aria-label={t('common.back')}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{item?.name ?? t('nav.equipment')}</h1>
          {status && (
            <p className="text-xs text-muted-foreground">
              {t('common.total')}: {status.total_qty} · {t('equipment.outNow')}: {status.out_now} ·{' '}
              {t('equipment.available')}: {status.available}
            </p>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('equipment.movementHistory')}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-24 animate-pulse rounded bg-muted/40" />
          ) : movements.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('inventory.noMovements')}</p>
          ) : (
            <div className="divide-y">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatDate(m.move_date)}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                        {t(EQUIP_MOVE_TYPE_KEY[m.move_type])}
                      </span>
                      {m.events && (
                        <Link
                          to={`/orders/${m.events.id}`}
                          className="text-xs text-primary hover:underline"
                        >
                          {m.events.title || `#${m.events.bill_no}`}
                        </Link>
                      )}
                      {m.profiles?.full_name && (
                        <span className="text-xs text-muted-foreground">
                          · {m.profiles.full_name}
                        </span>
                      )}
                    </div>
                    {m.note && <p className="text-xs text-muted-foreground">{m.note}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{m.qty}</span>
                    {canDelete && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setDeletingId(m.id)}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deletingId)}
        onOpenChange={(open) => {
          if (!open) setDeletingId(null);
        }}
        title={t('inventory.deleteMoveTitle')}
        description={t('inventory.deleteMoveDesc')}
        loading={deleteMovement.isPending}
        onConfirm={() => {
          if (!deletingId) return;
          void deleteMovement.mutateAsync(deletingId).then(() => setDeletingId(null));
        }}
      />
    </div>
  );
}
