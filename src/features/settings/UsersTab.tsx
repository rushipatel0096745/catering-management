import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { ROLE_KEY } from '@/lib/i18nKeys';
import { cn } from '@/lib/utils';
import type { AppRole, Profile } from '@/types/database';
import { useUpdateUserProfile, useUsersList } from './useSettings';

const ROLES: AppRole[] = ['owner', 'manager', 'accountant', 'supervisor'];

export function UsersTab() {
  const { t } = useTranslation();
  const currentUserId = useAuth((s) => s.profile?.id);
  const { data = [], isLoading, isError, error, refetch } = useUsersList();
  const updateProfile = useUpdateUserProfile();

  const columns: DataTableColumn<Profile>[] = [
    {
      key: 'name',
      header: t('common.name'),
      cell: (u) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{u.full_name}</span>
          {u.id === currentUserId && (
            <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
              {t('settings.users.you')}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'role',
      header: t('settings.users.role'),
      cell: (u) => {
        const isSelf = u.id === currentUserId;
        return (
          <select
            aria-label={t('settings.users.role')}
            value={u.role}
            disabled={isSelf || updateProfile.isPending}
            title={isSelf ? t('settings.users.selfGuard') : undefined}
            onChange={(e) =>
              void updateProfile.mutate({
                id: u.id,
                role: e.target.value as AppRole,
              })
            }
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(ROLE_KEY[r])}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      key: 'status',
      header: t('common.status'),
      cell: (u) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground',
          )}
        >
          {u.active ? t('common.active') : t('common.inactive')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      className: 'text-right',
      cell: (u) => {
        const isSelf = u.id === currentUserId;
        return (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSelf || updateProfile.isPending}
            title={isSelf ? t('settings.users.selfGuard') : undefined}
            onClick={() =>
              void updateProfile.mutate({ id: u.id, active: !u.active })
            }
          >
            {u.active ? t('common.inactive') : t('common.active')}
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3.5 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>{t('settings.users.dashboardNote')}</p>
      </div>

      <DataTable
        data={data}
        columns={columns}
        getRowId={(u) => u.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
      />
    </div>
  );
}
