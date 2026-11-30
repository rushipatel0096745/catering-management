import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Users, Wand2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormDialog } from '@/components/common/FormDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useEventAttendance } from '@/features/staff/useAttendance';
import { useStaffList } from '@/features/staff/useStaff';
import {
  useCreateLedgerEntries,
  useEventEarnings,
  useSoftDeleteLedgerEntry,
  useUpdateLedgerEntry,
  type EventEarningWithStaff,
} from '@/features/staff/useStaffLedger';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { Staff } from '@/types/database';

interface OrderStaffTabProps {
  eventId: string;
  eventDate: string;
}

interface PreviewRow {
  staff_id: string;
  name: string;
  units: number;
  rate_paise: number;
  amount_paise: number;
}

export function OrderStaffTab({ eventId, eventDate }: OrderStaffTabProps) {
  const { t } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const canEditAttendance = role === 'owner' || role === 'manager';

  const { data: attendance = [], isLoading: attLoading } = useEventAttendance(eventId);
  const { data: earnings = [], isLoading: earnLoading } = useEventEarnings(eventId);
  const { data: staffList = [] } = useStaffList(false);

  const createEntries = useCreateLedgerEntries();
  const updateEntry = useUpdateLedgerEntry();
  const softDeleteEntry = useSoftDeleteLedgerEntry();

  const staffById = useMemo(() => {
    const map = new Map<string, Staff>();
    for (const s of staffList) {
      if ('default_rate_paise' in s) {
        map.set(s.id, s);
      }
    }
    return map;
  }, [staffList]);

  // Preview dialog for "Create earnings from attendance"
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);

  const existingEarningStaffIds = useMemo(
    () => new Set(earnings.map((e) => e.staff_id)),
    [earnings],
  );

  const missingAttendees = useMemo(
    () => attendance.filter((a) => !existingEarningStaffIds.has(a.staff_id)),
    [attendance, existingEarningStaffIds],
  );

  const openCreateFromAttendance = () => {
    const rows: PreviewRow[] = missingAttendees.map((a) => {
      const staff = staffById.get(a.staff_id);
      const rate = staff?.default_rate_paise ?? 0;
      const units = Number(a.units);
      return {
        staff_id: a.staff_id,
        name: staff?.name ?? '—',
        units,
        rate_paise: rate,
        amount_paise: Math.round(units * rate),
      };
    });
    setPreviewRows(rows);
    setPreviewOpen(true);
  };

  const updatePreviewRate = (idx: number, ratePaise: number | null) => {
    const rate = ratePaise ?? 0;
    setPreviewRows((prev) =>
      prev.map((r, i) =>
        i === idx
          ? { ...r, rate_paise: rate, amount_paise: Math.round(r.units * rate) }
          : r,
      ),
    );
  };

  const updatePreviewAmount = (idx: number, amountPaise: number | null) => {
    setPreviewRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, amount_paise: amountPaise ?? 0 } : r)),
    );
  };

  const handleConfirmPreview = async () => {
    const valid = previewRows.filter(
      (r) => r.amount_paise > 0 && !existingEarningStaffIds.has(r.staff_id),
    );
    if (valid.length === 0) return;
    await createEntries.mutateAsync(
      valid.map((r) => ({
        staff_id: r.staff_id,
        event_id: eventId,
        entry_type: 'earning' as const,
        units: r.units,
        rate_paise: r.rate_paise,
        amount_paise: r.amount_paise,
        entry_date: eventDate,
        is_paid: false,
      })),
    );
    setPreviewOpen(false);
  };

  // Manual add / edit earning dialog
  const [manualOpen, setManualOpen] = useState(false);
  const [editing, setEditing] = useState<EventEarningWithStaff | null>(null);
  const [formStaffId, setFormStaffId] = useState('');
  const [formAmount, setFormAmount] = useState<number | null>(null);
  const [formNote, setFormNote] = useState('');

  const openAddManual = () => {
    setEditing(null);
    setFormStaffId(staffList[0]?.id ?? '');
    setFormAmount(null);
    setFormNote('');
    setManualOpen(true);
  };

  const openEditEarning = (row: EventEarningWithStaff) => {
    setEditing(row);
    setFormStaffId(row.staff_id);
    setFormAmount(row.amount_paise);
    setFormNote(row.note ?? '');
    setManualOpen(true);
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formAmount || formAmount <= 0) return;

    if (editing) {
      await updateEntry.mutateAsync({
        id: editing.id,
        amount_paise: formAmount,
        note: formNote.trim() || null,
      });
    } else {
      if (!formStaffId) return;
      await createEntries.mutateAsync({
        staff_id: formStaffId,
        event_id: eventId,
        entry_type: 'earning',
        amount_paise: formAmount,
        entry_date: eventDate,
        is_paid: false,
        note: formNote.trim() || null,
      });
    }
    setManualOpen(false);
  };

  // Soft delete confirm
  const [deleting, setDeleting] = useState<EventEarningWithStaff | null>(null);

  const totalStaffCost = useMemo(
    () => earnings.reduce((sum, e) => sum + e.amount_paise, 0),
    [earnings],
  );

  return (
    <div className="space-y-4">
      {/* Attendance card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" />
            {t('attendance.title')} ({attendance.length})
          </CardTitle>
          {canEditAttendance && (
            <Button asChild variant="outline" size="sm">
              <Link to={`/attendance?eventId=${eventId}`}>
                <Pencil className="h-3.5 w-3.5" />
                {t('orders.staff.editAttendance')}
              </Link>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {attLoading ? (
            <div className="h-12 animate-pulse rounded bg-muted/40" />
          ) : attendance.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('orders.staff.noAttendance')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {attendance.map((a) => {
                const staff = staffById.get(a.staff_id);
                return (
                  <span
                    key={a.id}
                    className="inline-flex items-center gap-1.5 rounded-md border bg-muted/30 px-2.5 py-1 text-sm"
                  >
                    <span className="font-medium">{staff?.name ?? '—'}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      × {a.units}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Earnings card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{t('orders.staff.earningsTitle')}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('orders.staff.totalCost')}:{' '}
              <span className="font-semibold text-foreground tabular-nums">
                {formatINR(totalStaffCost)}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {missingAttendees.length > 0 && (
              <Button type="button" variant="outline" onClick={openCreateFromAttendance}>
                <Wand2 className="h-4 w-4" />
                {t('orders.staff.createFromAttendance')} ({missingAttendees.length})
              </Button>
            )}
            <Button type="button" onClick={openAddManual}>
              <Plus className="h-4 w-4" />
              {t('orders.staff.addManual')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {earnLoading ? (
            <div className="h-20 animate-pulse rounded bg-muted/40" />
          ) : earnings.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('orders.staff.noEarnings')}</p>
          ) : (
            <div className="divide-y">
              {earnings.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/staff/${row.staff_id}`}
                        className="font-medium hover:underline"
                      >
                        {row.staff?.name ?? '—'}
                      </Link>
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
                          row.is_paid
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800',
                        )}
                      >
                        {row.is_paid ? t('staff.paid') : t('staff.unpaid')}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {row.units !== null && row.rate_paise !== null
                        ? `${row.units} × ${formatINR(row.rate_paise)}`
                        : t('orders.staff.manualEntry')}
                      {row.note ? ` · ${row.note}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">
                      {formatINR(row.amount_paise)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEditEarning(row)}
                      aria-label={t('common.edit')}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => setDeleting(row)}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview dialog: Create earnings from attendance */}
      <FormDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={t('orders.staff.createFromAttendance')}
        description={t('orders.staff.previewDescription')}
        className="md:max-w-2xl"
      >
        <div className="space-y-3">
          {previewRows.map((row, idx) => (
            <div
              key={row.staff_id}
              className="grid grid-cols-1 gap-2 rounded-md border p-3 sm:grid-cols-12 sm:items-center"
            >
              <div className="sm:col-span-4">
                <p className="font-medium">{row.name}</p>
                <p className="text-xs text-muted-foreground">
                  {t('orders.staff.unitsLabel', { units: row.units })}
                </p>
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs text-muted-foreground">
                  {t('orders.staff.rate')}
                </label>
                <MoneyInput
                  value={row.rate_paise}
                  onChange={(v) => updatePreviewRate(idx, v)}
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs text-muted-foreground">
                  {t('common.amount')}
                </label>
                <MoneyInput
                  value={row.amount_paise}
                  onChange={(v) => updatePreviewAmount(idx, v)}
                />
              </div>
            </div>
          ))}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPreviewOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => void handleConfirmPreview()}
              disabled={
                createEntries.isPending ||
                previewRows.every((r) => r.amount_paise <= 0)
              }
            >
              {createEntries.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        </div>
      </FormDialog>

      {/* Manual add / edit earning dialog */}
      <FormDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        title={editing ? t('orders.staff.editEarning') : t('orders.staff.addManual')}
      >
        <form onSubmit={(e) => void handleSaveManual(e)} className="space-y-4">
          {!editing && (
            <div>
              <label className="mb-1 block text-sm font-medium">{t('nav.staff')}</label>
              <select
                value={formStaffId}
                onChange={(e) => setFormStaffId(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                required
              >
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.staff_type ? ` (${s.staff_type})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.amount')}</label>
            <MoneyInput value={formAmount} onChange={setFormAmount} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.note')}</label>
            <Input
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
              placeholder={t('orders.staff.notePlaceholder')}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setManualOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={
                !formAmount ||
                formAmount <= 0 ||
                createEntries.isPending ||
                updateEntry.isPending
              }
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Soft delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t('orders.staff.deleteTitle')}
        description={t('orders.staff.deleteDesc', {
          name: deleting?.staff?.name ?? '',
          amount: formatINR(deleting?.amount_paise),
        })}
        loading={softDeleteEntry.isPending}
        onConfirm={() => {
          if (!deleting) return;
          void softDeleteEntry.mutateAsync(deleting.id).then(() => setDeleting(null));
        }}
      />
    </div>
  );
}
