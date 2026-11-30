import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import type { Vendor } from '@/types/database';
import { useSoftDeleteVendor, useVendorsList } from './useVendors';
import { VendorFormDialog } from './VendorFormDialog';

export function VendorsPage() {
  const { t } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const canEdit = role === 'owner' || role === 'manager' || role === 'accountant';

  const { data = [], isLoading, isError, error, refetch } = useVendorsList();
  const softDeleteVendor = useSoftDeleteVendor();

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [deleting, setDeleting] = useState<Vendor | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.phone?.toLowerCase().includes(q) ?? false),
    );
  }, [data, search]);

  const openAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (vendor: Vendor) => {
    setEditing(vendor);
    setDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    try {
      await softDeleteVendor.mutateAsync(deleting.id);
      setDeleting(null);
    } catch {
      // Error toast handled by useCrudMutation
    }
  };

  const columns: DataTableColumn<Vendor>[] = [
    {
      key: 'name',
      header: t('common.name'),
      cell: (v) =>
        canEdit ? (
          <Link to={`/vendors/${v.id}`} className="font-medium text-primary hover:underline">
            {v.name}
          </Link>
        ) : (
          <span className="font-medium">{v.name}</span>
        ),
    },
    {
      key: 'phone',
      header: t('common.phone'),
      cell: (v) => v.phone || '—',
    },
    {
      key: 'notes',
      header: t('common.notes'),
      cell: (v) => (
        <span className="line-clamp-2 text-muted-foreground">{v.notes || '—'}</span>
      ),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: t('common.actions'),
            className: 'text-right',
            cell: (v: Vendor) => (
              <div className="inline-flex items-center gap-1">
                <Button type="button" variant="ghost" size="sm" onClick={() => openEdit(v)}>
                  <Pencil className="h-3.5 w-3.5" />
                  {t('common.edit')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeleting(v)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t('common.delete')}
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('vendors.title')}</h1>
        {canEdit && (
          <Button type="button" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            {t('vendors.addVendor')}
          </Button>
        )}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(v) => v.id}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('vendors.searchPlaceholder')}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
        emptyTitle={t('vendors.empty')}
      />

      {canEdit && (
        <>
          <VendorFormDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            vendor={editing}
          />
          <ConfirmDialog
            open={Boolean(deleting)}
            onOpenChange={(open) => {
              if (!open) setDeleting(null);
            }}
            title={t('vendors.deleteTitle')}
            description={t('vendors.deleteConfirm', { name: deleting?.name ?? '' })}
            confirmLabel={t('common.delete')}
            loading={softDeleteVendor.isPending}
            onConfirm={() => void handleConfirmDelete()}
          />
        </>
      )}
    </div>
  );
}
