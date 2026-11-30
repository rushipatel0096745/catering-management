import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Camera, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Combobox } from '@/components/common/Combobox';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { buildReceiptPath, compressReceiptImage } from '@/features/expenses/receiptUtils';
import { useExpenseEventsPicker } from '@/features/expenses/useExpenses';
import { useCategoriesList } from '@/features/settings/useSettings';
import { useVendorsList } from '@/features/vendors/useVendors';
import { displayName, formatDate } from '@/lib/format';
import { EXPENSE_PAY_MODE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { supabase } from '@/lib/supabase';
import { useToastStore } from '@/stores/toast';
import type { ExpensePayMode } from '@/types/database';
import {
  pricePerBaseUnitPaise,
  sumPurchaseTotalPaise,
  toBaseQuantity,
} from './inventoryUtils';
import { useItemConversions, useItemsList, useSavePurchase } from './useInventory';

interface PurchaseLineDraft {
  item_id: string;
  unit: string;
  qty: string;
  line_total_paise: number | null;
}

export function PurchasePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = (location.state as {
    eventId?: string;
    lines?: { item_id: string; qty: number }[];
  } | null) ?? null;
  const profile = useAuth((s) => s.profile);
  const role = profile?.role;
  const isSupervisor = role === 'supervisor';
  const toastError = useToastStore((s) => s.error);

  const { data: items = [] } = useItemsList();
  const { data: conversions = [] } = useItemConversions();
  const { data: vendors = [] } = useVendorsList();
  const { data: categories = [] } = useCategoriesList();
  const { data: events = [] } = useExpenseEventsPicker(isSupervisor);
  const savePurchase = useSavePurchase();

  const activeItems = useMemo(() => items.filter((i) => i.active), [items]);
  const itemById = useMemo(() => new Map(activeItems.map((i) => [i.id, i])), [activeItems]);

  const [vendorId, setVendorId] = useState('');
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [mode, setMode] = useState<ExpensePayMode>('cash');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [issueToEvent, setIssueToEvent] = useState(Boolean(prefill?.eventId));
  const [eventId, setEventId] = useState(prefill?.eventId ?? '');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [lines, setLines] = useState<PurchaseLineDraft[]>([]);
  const [saving, setSaving] = useState(false);

  // Initialize first line & default category (or prefill from Order shopping list)
  useEffect(() => {
    if (lines.length === 0 && activeItems.length > 0) {
      if (prefill?.lines && prefill.lines.length > 0) {
        setLines(
          prefill.lines.map((pl) => ({
            item_id: pl.item_id,
            unit: itemById.get(pl.item_id)?.unit ?? '',
            qty: String(pl.qty),
            line_total_paise: null,
          })),
        );
      } else {
        const first = activeItems[0];
        setLines([{ item_id: first.id, unit: first.unit, qty: '1', line_total_paise: null }]);
      }
    }
  }, [activeItems, itemById, lines.length, prefill]);

  useEffect(() => {
    if (categoryId || categories.length === 0) return;
    const firstItem = lines[0] ? itemById.get(lines[0].item_id) : undefined;
    const targetName = firstItem?.kind === 'perishable' ? 'vegetables' : 'groceries';
    const match = categories.find((c) => c.name.toLowerCase().includes(targetName));
    setCategoryId((match ?? categories[0]).id);
  }, [categories, categoryId, itemById, lines]);

  const getAllowedUnits = (itemId: string) => {
    const item = itemById.get(itemId);
    if (!item) return [];
    const extra = conversions
      .filter((c) => c.item_id === itemId && c.unit !== item.unit)
      .map((c) => ({ unit: c.unit, factor: Number(c.factor) }));
    return [{ unit: item.unit, factor: 1 }, ...extra];
  };

  const getFactor = (itemId: string, unit: string) => {
    const found = getAllowedUnits(itemId).find((u) => u.unit === unit);
    return found?.factor ?? 1;
  };

  const computedLines = useMemo(
    () =>
      lines.map((ln) => {
        const item = itemById.get(ln.item_id);
        const factor = getFactor(ln.item_id, ln.unit);
        const rawQty = Number(ln.qty);
        const baseQty = toBaseQuantity(rawQty, factor);
        const total = ln.line_total_paise ?? 0;
        const unitCost = pricePerBaseUnitPaise(total, baseQty);
        return { ln, item, baseQty, total, unitCost };
      }),
    [lines, itemById, conversions],
  );

  const grandTotal = useMemo(
    () => sumPurchaseTotalPaise(computedLines.map((c) => ({ line_total_paise: c.total }))),
    [computedLines],
  );

  const handleItemChange = (idx: number, nextItemId: string) => {
    const item = itemById.get(nextItemId);
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx ? { ...l, item_id: nextItemId, unit: item?.unit ?? '' } : l,
      ),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'credit' && !vendorId) {
      toastError(t('inventory.creditNeedsVendor'));
      return;
    }
    if (issueToEvent && !eventId) {
      toastError(t('inventory.chooseEventToIssue'));
      return;
    }
    const validLines = computedLines.filter((c) => c.baseQty > 0 && c.total > 0);
    if (validLines.length === 0) {
      toastError(t('inventory.addAtLeastOneLine'));
      return;
    }

    setSaving(true);
    try {
      let receiptPath: string | null = null;
      if (receiptFile) {
        const blob = await compressReceiptImage(receiptFile);
        const path = buildReceiptPath(profile?.id ?? 'anon', paidOn);
        const { error: upErr } = await supabase.storage
          .from('receipts')
          .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (upErr) throw upErr;
        receiptPath = path;
      }

      await savePurchase.mutateAsync({
        vendor_id: vendorId || null,
        paid_on: paidOn,
        mode,
        category_id: categoryId || null,
        description: description.trim() || null,
        receipt_path: receiptPath,
        event_id: issueToEvent && eventId ? eventId : null,
        issue_to_event: Boolean(issueToEvent && eventId),
        lines: validLines.map((c) => ({
          item_id: c.ln.item_id,
          qty: c.baseQty,
          line_total_paise: c.total,
        })),
      });

      navigate('/inventory');
    } catch {
      // Error toast handled by useCrudMutation
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon">
          <Link to="/inventory" aria-label={t('common.back')}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">{t('inventory.buyStock')}</h1>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('inventory.purchaseDetails')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t('expenses.vendor')}
                {mode === 'credit' ? ' *' : ''}
              </label>
              <Combobox
                aria-label={t('expenses.vendor')}
                placeholder={t('common.none')}
                options={vendors.map((v) => ({
                  value: v.id,
                  label: v.name,
                  sublabel: v.phone ?? undefined,
                }))}
                value={vendorId}
                onChange={setVendorId}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">{t('common.date')}</label>
              <Input
                type="date"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">{t('expenses.mode')}</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as ExpensePayMode)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {(['cash', 'online', 'cheque', 'credit'] as const).map((m) => (
                  <option key={m} value={m}>
                    {t(EXPENSE_PAY_MODE_KEY[m])}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">{t('expenses.category')}</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium">{t('expenses.description')}</label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('expenses.descriptionPlaceholder')}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium">{t('expenses.receipt')}</label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/40">
                <Camera className="h-4 w-4" />
                <span>{receiptFile ? receiptFile.name : t('expenses.attachReceipt')}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Purchase lines */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">{t('inventory.itemsTitle')}</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const first = activeItems[0];
                if (!first) return;
                setLines((p) => [
                  ...p,
                  { item_id: first.id, unit: first.unit, qty: '1', line_total_paise: null },
                ]);
              }}
            >
              <Plus className="h-4 w-4" />
              {t('common.add')}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {computedLines.map(({ ln, item, baseQty, unitCost }, idx) => {
              const allowed = getAllowedUnits(ln.item_id);
              return (
                <div key={idx} className="space-y-2 rounded-md border p-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-xs text-muted-foreground">
                        {t('inventory.item')}
                      </label>
                      <Combobox
                        aria-label={t('inventory.item')}
                        clearable={false}
                        options={activeItems.map((it) => ({
                          value: it.id,
                          label: `${displayName(it, i18n.language)} (${it.unit})`,
                          searchText: [it.name_en, it.name_gu, it.name_hi].filter(Boolean).join(' '),
                        }))}
                        value={ln.item_id}
                        onChange={(val) => handleItemChange(idx, val)}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs text-muted-foreground">
                        {t('inventory.unit')}
                      </label>
                      <select
                        value={ln.unit}
                        onChange={(e) =>
                          setLines((p) =>
                            p.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r)),
                          )
                        }
                        className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                      >
                        {allowed.map((u) => (
                          <option key={u.unit} value={u.unit}>
                            {u.unit}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs text-muted-foreground">
                        {t('orders.qty')}
                      </label>
                      <Input
                        type="number"
                        step="any"
                        min="0.001"
                        value={ln.qty}
                        onChange={(e) =>
                          setLines((p) =>
                            p.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)),
                          )
                        }
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs text-muted-foreground">
                        {t('common.amount')}
                      </label>
                      <MoneyInput
                        value={ln.line_total_paise}
                        onChange={(val) =>
                          setLines((p) =>
                            p.map((r, i) => (i === idx ? { ...r, line_total_paise: val } : r)),
                          )
                        }
                      />
                    </div>

                    <div className="flex justify-end sm:col-span-1">
                      {lines.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => setLines((p) => p.filter((_, i) => i !== idx))}
                          aria-label={t('common.delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {item && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      = {baseQty} {item.unit} · {formatINR(unitCost)} / {item.unit}
                    </p>
                  )}
                </div>
              );
            })}

            {/* Optional immediate issue to event */}
            <div className="space-y-2 border-t pt-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-center">
                <div>
                  <label className="mb-1 block text-xs text-muted-foreground">
                    {t('inventory.issueEventOptional')}
                  </label>
                  <Combobox
                    aria-label={t('inventory.issueEventOptional')}
                    placeholder={t('common.none')}
                    options={events.map((ev) => ({
                      value: ev.id,
                      label: `${formatDate(ev.event_date)} — ${ev.title || `#${ev.bill_no}`}`,
                    }))}
                    value={eventId}
                    onChange={(val) => {
                      setEventId(val);
                      if (!val) setIssueToEvent(false);
                    }}
                  />
                </div>

                {eventId && (
                  <label className="flex cursor-pointer items-center gap-2 pt-4 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={issueToEvent}
                      onChange={(e) => setIssueToEvent(e.target.checked)}
                    />
                    {t('inventory.issueToEventNow')}
                  </label>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t pt-3">
              <span className="text-sm font-medium">{t('common.total')}</span>
              <span className="text-xl font-bold tabular-nums">{formatINR(grandTotal)}</span>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => navigate('/inventory')}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={saving || savePurchase.isPending}>
            {saving || savePurchase.isPending ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      </form>
    </div>
  );
}
