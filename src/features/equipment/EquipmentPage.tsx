import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useExpenseEventsPicker } from '@/features/expenses/useExpenses';
import { validateReturnChecklistRow } from '@/features/inventory/estimateUtils';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/toast';
import type { Database, Equipment } from '@/types/database';
import {
  useCreateEquipment,
  useCreateEquipmentMovements,
  useEquipmentList,
  useEquipmentStatus,
  useEventEquipmentOut,
  useUpdateEquipment,
} from './useEquipment';

interface IssueLine {
  equipment_id: string;
  qty: string;
}

interface ReturnDraftRow {
  equipment_id: string;
  name: string;
  outstanding: number;
  returned: number;
  lost: number;
  damaged: number;
  note: string;
}

export function EquipmentPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';
  const canEditMaster = role === 'owner' || role === 'manager';
  const canMove = role !== 'accountant';
  const toastError = useToastStore((s) => s.error);

  const statusQuery = useEquipmentStatus();
  const { data: allEquipment = [] } = useEquipmentList();
  const { data: events = [] } = useExpenseEventsPicker(isSupervisor);

  const createEquip = useCreateEquipment();
  const updateEquip = useUpdateEquipment();
  const createMovements = useCreateEquipmentMovements();

  const equipById = useMemo(
    () => new Map(allEquipment.map((e) => [e.id, e])),
    [allEquipment],
  );
  const availableById = useMemo(
    () => new Map((statusQuery.data ?? []).map((s) => [s.equipment_id, s.available])),
    [statusQuery.data],
  );

  // Add/edit equipment dialog
  const [masterOpen, setMasterOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [name, setName] = useState('');
  const [totalQty, setTotalQty] = useState('0');
  const [active, setActive] = useState(true);

  const openAddMaster = () => {
    setEditing(null);
    setName('');
    setTotalQty('0');
    setActive(true);
    setMasterOpen(true);
  };

  const openEditMaster = (eq: Equipment) => {
    setEditing(eq);
    setName(eq.name);
    setTotalQty(String(eq.total_qty));
    setActive(eq.active);
    setMasterOpen(true);
  };

  const handleSaveMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number.parseInt(totalQty, 10);
    if (!name.trim() || !Number.isFinite(qty) || qty < 0) return;
    if (editing) {
      await updateEquip.mutateAsync({
        id: editing.id,
        name: name.trim(),
        total_qty: qty,
        active,
      });
    } else {
      await createEquip.mutateAsync({ name: name.trim(), total_qty: qty, active });
    }
    setMasterOpen(false);
  };

  // Issue equipment dialog
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueEventId, setIssueEventId] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [issueNote, setIssueNote] = useState('');
  const [issueLines, setIssueLines] = useState<IssueLine[]>([]);

  const openIssueDialog = (prefillEventId = '') => {
    setIssueEventId(prefillEventId || events[0]?.id || '');
    setIssueDate(new Date().toISOString().slice(0, 10));
    setIssueNote('');
    const first = statusQuery.data?.[0];
    setIssueLines(first ? [{ equipment_id: first.equipment_id, qty: '1' }] : []);
    setIssueOpen(true);
  };

  // Return checklist dialog
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnEventId, setReturnEventId] = useState('');
  const [returnDate, setReturnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const eventOutQuery = useEventEquipmentOut(returnOpen ? returnEventId : undefined);
  const [returnRows, setReturnRows] = useState<ReturnDraftRow[]>([]);

  const openReturnDialog = (prefillEventId = '') => {
    setReturnEventId(prefillEventId || events[0]?.id || '');
    setReturnDate(new Date().toISOString().slice(0, 10));
    setReturnOpen(true);
  };

  useEffect(() => {
    const action = searchParams.get('action');
    const evId = searchParams.get('eventId') ?? '';
    if (action === 'issue' && canMove && (statusQuery.data?.length ?? 0) > 0) {
      openIssueDialog(evId);
    } else if (action === 'return' && canMove) {
      openReturnDialog(evId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (!returnOpen) return;
    const out = (eventOutQuery.data ?? []).filter((r) => r.outstanding > 0);
    setReturnRows(
      out.map((r) => ({
        equipment_id: r.equipment_id,
        name: r.name,
        outstanding: r.outstanding,
        returned: r.outstanding,
        lost: 0,
        damaged: 0,
        note: '',
      })),
    );
  }, [eventOutQuery.data, returnOpen]);

  const handleSaveIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueEventId) return;
    const valid = issueLines.filter((l) => l.equipment_id && Number.parseInt(l.qty, 10) > 0);
    if (valid.length === 0) return;
    await createMovements.mutateAsync(
      valid.map((l) => ({
        equipment_id: l.equipment_id,
        event_id: issueEventId,
        move_type: 'issue' as const,
        qty: Number.parseInt(l.qty, 10),
        move_date: issueDate,
        note: issueNote.trim() || null,
      })),
    );
    setIssueOpen(false);
  };

  const handleSaveReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnEventId) return;

    for (const r of returnRows) {
      if (!validateReturnChecklistRow(r.outstanding, r.returned, r.lost, r.damaged)) {
        toastError(t('equipment.returnExceedsError', { name: r.name, max: r.outstanding }));
        return;
      }
    }

    const inserts: Database['public']['Tables']['equipment_movements']['Insert'][] = [];
    for (const r of returnRows) {
      const note = r.note.trim() || null;
      if (r.returned > 0) {
        inserts.push({
          equipment_id: r.equipment_id,
          event_id: returnEventId,
          move_type: 'return',
          qty: r.returned,
          move_date: returnDate,
          note,
        });
      }
      if (r.lost > 0) {
        inserts.push({
          equipment_id: r.equipment_id,
          event_id: returnEventId,
          move_type: 'loss',
          qty: r.lost,
          move_date: returnDate,
          note,
        });
      }
      if (r.damaged > 0) {
        inserts.push({
          equipment_id: r.equipment_id,
          event_id: returnEventId,
          move_type: 'damage',
          qty: r.damaged,
          move_date: returnDate,
          note,
        });
      }
    }
    if (inserts.length === 0) return;
    await createMovements.mutateAsync(inserts);
    setReturnOpen(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('nav.equipment')}</h1>
        <div className="flex flex-wrap gap-2">
          {canMove && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => openIssueDialog()}>
                <ArrowUpRight className="h-4 w-4" />
                {t('equipment.issue')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => openReturnDialog()}>
                <ArrowDownLeft className="h-4 w-4" />
                {t('equipment.returnChecklist')}
              </Button>
            </>
          )}
          {canEditMaster && (
            <Button type="button" size="sm" onClick={openAddMaster}>
              <Plus className="h-4 w-4" />
              {t('equipment.addEquipment')}
            </Button>
          )}
        </div>
      </div>

      {statusQuery.isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-md border bg-muted/40" />
          ))}
        </div>
      ) : statusQuery.isError ? (
        <Card>
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>
              {statusQuery.error instanceof Error
                ? statusQuery.error.message
                : t('common.loadError')}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => void statusQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : (statusQuery.data ?? []).length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t('equipment.empty')}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">{t('common.name')}</th>
                  <th className="px-3 py-2.5 text-right">{t('common.total')}</th>
                  <th className="px-3 py-2.5 text-right">{t('equipment.outNow')}</th>
                  <th className="px-3 py-2.5 text-right">{t('equipment.lost')}</th>
                  <th className="px-3 py-2.5 text-right">{t('equipment.damaged')}</th>
                  <th className="px-3 py-2.5 text-right">{t('equipment.available')}</th>
                  {canEditMaster && <th className="px-3 py-2.5 text-right" />}
                </tr>
              </thead>
              <tbody className="divide-y">
                {(statusQuery.data ?? []).map((eq) => {
                  const hasIssue = eq.lost > 0 || eq.damaged > 0;
                  const master = equipById.get(eq.equipment_id);
                  return (
                    <tr
                      key={eq.equipment_id}
                      className={cn('hover:bg-muted/30', hasIssue && 'bg-amber-50/40')}
                    >
                      <td className="px-3 py-2">
                        <Link
                          to={`/equipment/${eq.equipment_id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {eq.name}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{eq.total_qty}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{eq.out_now}</td>
                      <td
                        className={cn(
                          'px-3 py-2 text-right tabular-nums',
                          eq.lost > 0 && 'font-semibold text-destructive',
                        )}
                      >
                        {eq.lost}
                      </td>
                      <td
                        className={cn(
                          'px-3 py-2 text-right tabular-nums',
                          eq.damaged > 0 && 'font-semibold text-amber-700',
                        )}
                      >
                        {eq.damaged}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {eq.available}
                      </td>
                      {canEditMaster && (
                        <td className="px-3 py-2 text-right">
                          {master && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditMaster(master)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {t('common.edit')}
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add/edit equipment dialog */}
      <FormDialog
        open={masterOpen}
        onOpenChange={setMasterOpen}
        title={editing ? t('equipment.editEquipment') : t('equipment.addEquipment')}
      >
        <form onSubmit={(e) => void handleSaveMaster(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.name')} *</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">{t('equipment.totalQty')} *</label>
            <Input
              type="number"
              min="0"
              step="1"
              value={totalQty}
              onChange={(e) => setTotalQty(e.target.value)}
              required
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            {t('common.active')}
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setMasterOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={createEquip.isPending || updateEquip.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Issue equipment dialog */}
      <FormDialog
        open={issueOpen}
        onOpenChange={setIssueOpen}
        title={t('equipment.issue')}
        className="md:max-w-xl"
      >
        <form onSubmit={(e) => void handleSaveIssue(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">{t('expenses.event')} *</label>
              <select
                value={issueEventId}
                onChange={(e) => setIssueEventId(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                required
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {formatDate(ev.event_date)} — {ev.title || `#${ev.bill_no}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('common.date')}</label>
              <Input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            {issueLines.map((ln, idx) => {
              const avail = availableById.get(ln.equipment_id) ?? 0;
              const qtyNum = Number.parseInt(ln.qty, 10);
              const overAvail = Number.isFinite(qtyNum) && qtyNum > avail;
              return (
                <div key={idx} className="space-y-1 rounded-md border p-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={ln.equipment_id}
                      onChange={(e) =>
                        setIssueLines((p) =>
                          p.map((r, i) => (i === idx ? { ...r, equipment_id: e.target.value } : r)),
                        )
                      }
                      className="h-9 flex-1 rounded-md border border-input bg-background px-2.5 text-sm"
                    >
                      {(statusQuery.data ?? []).map((eq) => (
                        <option key={eq.equipment_id} value={eq.equipment_id}>
                          {eq.name} ({t('equipment.available')}: {eq.available})
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={ln.qty}
                      onChange={(e) =>
                        setIssueLines((p) =>
                          p.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)),
                        )
                      }
                      className="h-9 w-24"
                      required
                    />
                    {issueLines.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setIssueLines((p) => p.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  {overAvail && (
                    <p className="flex items-center gap-1 text-xs text-amber-700">
                      <AlertTriangle className="h-3 w-3" />
                      {t('equipment.exceedsAvailable', { available: avail })}
                    </p>
                  )}
                </div>
              );
            })}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const first = statusQuery.data?.[0];
                if (first) setIssueLines((p) => [...p, { equipment_id: first.equipment_id, qty: '1' }]);
              }}
            >
              <Plus className="h-4 w-4" />
              {t('common.add')}
            </Button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.note')}</label>
            <Input value={issueNote} onChange={(e) => setIssueNote(e.target.value)} />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIssueOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={createMovements.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Return checklist dialog */}
      <FormDialog
        open={returnOpen}
        onOpenChange={setReturnOpen}
        title={t('equipment.returnChecklist')}
        className="md:max-w-2xl"
      >
        <form onSubmit={(e) => void handleSaveReturn(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">{t('expenses.event')}</label>
              <select
                value={returnEventId}
                onChange={(e) => setReturnEventId(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {formatDate(ev.event_date)} — {ev.title || `#${ev.bill_no}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('common.date')}</label>
              <Input
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                required
              />
            </div>
          </div>

          {eventOutQuery.isLoading ? (
            <div className="h-20 animate-pulse rounded bg-muted/40" />
          ) : returnRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('equipment.noneOutstanding')}</p>
          ) : (
            <div className="space-y-3">
              {returnRows.map((row, idx) => {
                const invalid = !validateReturnChecklistRow(
                  row.outstanding,
                  row.returned,
                  row.lost,
                  row.damaged,
                );
                return (
                  <div key={row.equipment_id} className="space-y-2 rounded-md border p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{row.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {t('equipment.outstanding')}: {row.outstanding}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-1 block text-xs text-muted-foreground">
                          {t('inventory.moveTypes.return')}
                        </label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={row.returned}
                          onChange={(e) => {
                            const v = Number.parseInt(e.target.value || '0', 10);
                            setReturnRows((p) =>
                              p.map((r, i) => (i === idx ? { ...r, returned: v } : r)),
                            );
                          }}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-muted-foreground">
                          {t('equipment.lost')}
                        </label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={row.lost}
                          onChange={(e) => {
                            const v = Number.parseInt(e.target.value || '0', 10);
                            setReturnRows((p) =>
                              p.map((r, i) => (i === idx ? { ...r, lost: v } : r)),
                            );
                          }}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-muted-foreground">
                          {t('equipment.damaged')}
                        </label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={row.damaged}
                          onChange={(e) => {
                            const v = Number.parseInt(e.target.value || '0', 10);
                            setReturnRows((p) =>
                              p.map((r, i) => (i === idx ? { ...r, damaged: v } : r)),
                            );
                          }}
                        />
                      </div>
                    </div>
                    <Input
                      placeholder={t('equipment.lossDamageNotePlaceholder')}
                      value={row.note}
                      onChange={(e) =>
                        setReturnRows((p) =>
                          p.map((r, i) => (i === idx ? { ...r, note: e.target.value } : r)),
                        )
                      }
                    />
                    {invalid && (
                      <p className="text-xs text-destructive">
                        {t('equipment.returnExceedsError', {
                          name: row.name,
                          max: row.outstanding,
                        })}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReturnOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={returnRows.length === 0 || createMovements.isPending}
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
