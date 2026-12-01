import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { displayName } from '@/lib/format';
import { supabase } from '@/lib/supabase';

interface SearchResultItem {
  id: string;
  label: string;
  sub?: string;
  to: string;
}

interface SearchGroup {
  key: string;
  title: string;
  items: SearchResultItem[];
}

export function GlobalSearchDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';

  const [raw, setRaw] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setQuery(raw.trim()), 250);
    return () => clearTimeout(id);
  }, [raw]);

  useEffect(() => {
    if (!open) setRaw('');
  }, [open]);

  const searchQuery = useQuery({
    queryKey: ['globalSearch', role, query],
    enabled: open && query.length >= 2,
    queryFn: async (): Promise<SearchGroup[]> => {
      const q = `%${query}%`;
      const groups: SearchGroup[] = [];

      if (isSupervisor) {
        const [evRes, vRes, stRes] = await Promise.all([
          supabase.from('supervisor_events').select('id, title, venue, event_date').or(`title.ilike.${q},venue.ilike.${q}`).limit(5),
          supabase.from('vendors').select('id, name, phone').is('deleted_at', null).ilike('name', q).limit(5),
          supabase.from('staff_public').select('id, name').ilike('name', q).limit(5),
        ]);
        if (evRes.data?.length) {
          groups.push({
            key: 'orders',
            title: t('nav.orders'),
            items: evRes.data.map((e) => ({
              id: e.id,
              label: e.title || t('orders.untitled'),
              sub: e.venue ?? e.event_date,
              to: `/orders/${e.id}`,
            })),
          });
        }
        if (vRes.data?.length) {
          groups.push({
            key: 'vendors',
            title: t('nav.vendors'),
            items: vRes.data.map((v) => ({ id: v.id, label: v.name, sub: v.phone ?? undefined, to: '/vendors' })),
          });
        }
        if (stRes.data?.length) {
          groups.push({
            key: 'staff',
            title: t('nav.staff'),
            items: stRes.data.map((s) => ({ id: s.id, label: s.name, to: '/staff' })),
          });
        }
        return groups;
      }

      const billNum = /^\d+$/.test(query) ? Number(query) : null;
      const evQuery = supabase
        .from('event_financials')
        .select('event_id, bill_no, title, event_date')
        .or(billNum !== null ? `title.ilike.${q},bill_no.eq.${billNum}` : `title.ilike.${q}`)
        .limit(5);

      const [evRes, cliRes, dishRes, vRes, stRes] = await Promise.all([
        evQuery,
        supabase.from('clients').select('id, name, phone').or(`name.ilike.${q},phone.ilike.${q}`).limit(5),
        supabase.from('dishes').select('id, name_en, name_gu, name_hi').or(`name_en.ilike.${q},name_gu.ilike.${q},name_hi.ilike.${q}`).limit(5),
        supabase.from('vendors').select('id, name, phone').is('deleted_at', null).ilike('name', q).limit(5),
        supabase.from('staff').select('id, name, phone').ilike('name', q).limit(5),
      ]);

      if (evRes.data?.length) {
        groups.push({
          key: 'orders',
          title: t('nav.orders'),
          items: evRes.data.map((e) => ({
            id: e.event_id,
            label: `#${e.bill_no} · ${e.title || t('orders.untitled')}`,
            sub: e.event_date,
            to: `/orders/${e.event_id}`,
          })),
        });
      }
      if (cliRes.data?.length) {
        groups.push({
          key: 'clients',
          title: t('search.clients'),
          items: cliRes.data.map((c) => ({
            id: c.id,
            label: c.name,
            sub: c.phone ?? undefined,
            to: `/orders?q=${encodeURIComponent(c.name)}`,
          })),
        });
      }
      if (dishRes.data?.length) {
        groups.push({
          key: 'dishes',
          title: t('nav.dishes'),
          items: dishRes.data.map((d) => ({
            id: d.id,
            label: displayName(d, i18n.language),
            to: `/dishes/${d.id}`,
          })),
        });
      }
      if (vRes.data?.length) {
        groups.push({
          key: 'vendors',
          title: t('nav.vendors'),
          items: vRes.data.map((v) => ({
            id: v.id,
            label: v.name,
            sub: v.phone ?? undefined,
            to: `/vendors/${v.id}`,
          })),
        });
      }
      if (stRes.data?.length) {
        groups.push({
          key: 'staff',
          title: t('nav.staff'),
          items: stRes.data.map((s) => ({
            id: s.id,
            label: s.name,
            sub: s.phone ?? undefined,
            to: `/staff/${s.id}`,
          })),
        });
      }
      return groups;
    },
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border bg-background p-4 shadow-xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              autoFocus
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={t('search.placeholder')}
              className="pl-9"
            />
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label={t('common.close')}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="max-h-80 space-y-3 overflow-y-auto">
          {query.length < 2 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">{t('search.hint')}</p>
          ) : searchQuery.isLoading ? (
            <p className="py-4 text-center text-xs text-muted-foreground">{t('common.loading')}</p>
          ) : (searchQuery.data?.length ?? 0) === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">{t('common.noResults')}</p>
          ) : (
            searchQuery.data!.map((group) => (
              <div key={group.key} className="space-y-1">
                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </p>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(item.to);
                    }}
                    className="flex w-full min-h-11 items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted cursor-pointer"
                  >
                    <span className="font-medium truncate">{item.label}</span>
                    {item.sub && <span className="text-xs text-muted-foreground shrink-0">{item.sub}</span>}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
