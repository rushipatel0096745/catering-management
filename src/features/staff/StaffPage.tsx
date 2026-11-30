import { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { STAFF_PAY_TYPE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { Staff, StaffPublic } from '@/types/database';
import { StaffFormDialog } from './StaffFormDialog';
import { useStaffList } from './useStaff';
import { useStaffBalances } from './useStaffLedger';

function isFullStaff(row: Staff | StaffPublic): row is Staff {
  return 'default_rate_paise' in row;
}

export function StaffPage() {
  const { t } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';
  const canEdit = role === 'owner' || role === 'manager';

  const { data = [], isLoading, isError, error, refetch } = useStaffList(isSupervisor);
  const { data: balances = [] } = useStaffBalances(!isSupervisor);
  const balanceByStaff = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of balances) {
      map.set(b.staff_id, b.net_due_paise);
    }
    return map;
  }, [balances]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showInactive, setShowInactive] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);

  const staffTypes = useMemo(() => {
    const set = new Set<string>();
    for (const item of data) {
      if (item.staff_type) set.add(item.staff_type);
    }
    return Array.from(set).sort();
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((member) => {
      if (!showInactive && !member.active) return false;
      if (typeFilter !== 'all' && member.staff_type !== typeFilter) return false;
      if (!q) return true;
      return (
        member.name.toLowerCase().includes(q) ||
        (member.staff_type?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data, search, typeFilter, showInactive]);

  const openAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (member: Staff) => {
    setEditing(member);
    setDialogOpen(true);
  };

  const columns: DataTableColumn<Staff | StaffPublic>[] = [
    {
      key: 'name',
      header: t('common.name'),
      cell: (member) => (
        <div>
          {!isSupervisor ? (
            <Link to={`/staff/${member.id}`} className="font-medium hover:underline">
              {member.name}
            </Link>
          ) : (
            <p className="font-medium">{member.name}</p>
          )}
          {isFullStaff(member) && member.phone && (
            <p className="text-xs text-muted-foreground">{member.phone}</p>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      header: t('staff.staffType'),
      cell: (member) => member.staff_type || '—',
    },
    ...(!isSupervisor
      ? [
          {
            key: 'pay',
            header: t('staff.defaultRate'),
            className: 'text-right tabular-nums',
            cell: (member: Staff | StaffPublic) => {
              if (!isFullStaff(member)) return '—';
              const payLabel = member.default_pay_type
                ? t(STAFF_PAY_TYPE_KEY[member.default_pay_type] ?? member.default_pay_type, {
                    defaultValue: member.default_pay_type,
                  })
                : null;
              return (
                <div>
                  <span>{formatINR(member.default_rate_paise)}</span>
                  {payLabel && (
                    <p className="text-xs text-muted-foreground">{payLabel}</p>
                  )}
                </div>
              );
            },
          },
          {
            key: 'netDue',
            header: t('staff.netDue'),
            className: 'text-right tabular-nums',
            cell: (member: Staff | StaffPublic) => {
              const net = balanceByStaff.get(member.id) ?? 0;
              return (
                <span
                  className={cn(
                    'font-semibold',
                    net > 0 ? 'text-amber-700' : net < 0 ? 'text-destructive' : '',
                  )}
                >
                  {formatINR(net)}
                </span>
              );
            },
          },
        ]
      : []),
    {
      key: 'status',
      header: t('common.status'),
      cell: (member) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            member.active
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {member.active ? t('common.active') : t('common.inactive')}
        </span>
      ),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: t('common.actions'),
            className: 'text-right',
            cell: (member: Staff | StaffPublic) =>
              isFullStaff(member) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => openEdit(member)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {t('common.edit')}
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('staff.title')}</h1>
          {isSupervisor && (
            <p className="text-xs text-muted-foreground">{t('staff.supervisorNotice')}</p>
          )}
        </div>
        {canEdit && (
          <Button type="button" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            {t('staff.addStaff')}
          </Button>
        )}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(m) => m.id}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('staff.searchPlaceholder')}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
        emptyTitle={t('staff.empty')}
        toolbar={
          <>
            <select
              aria-label={t('staff.staffType')}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
            >
              <option value="all">{t('staff.allTypes')}</option>
              {staffTypes.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
              />
              {t('common.showInactive')}
            </label>
          </>
        }
      />

      {canEdit && (
        <StaffFormDialog open={dialogOpen} onOpenChange={setDialogOpen} staff={editing} />
      )}
    </div>
  );
}
