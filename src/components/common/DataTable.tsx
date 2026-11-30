import type { ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  hideOnMobileCard?: boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  renderMobileCard?: (row: T) => ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  search,
  onSearchChange,
  searchPlaceholder,
  toolbar,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
  emptyTitle,
  emptyDescription,
  renderMobileCard,
}: DataTableProps<T>) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      {(onSearchChange || toolbar) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {onSearchChange && (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder ?? t('common.search')}
                className="pl-9"
              />
            </div>
          )}
          {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-14 animate-pulse rounded-lg border bg-muted/40" />
          ))}
        </div>
      ) : isError ? (
        <Card className="flex flex-col items-center justify-center p-6 text-center">
          <AlertTriangle className="h-8 w-8 text-destructive" />
          <p className="mt-2 text-sm font-medium">
            {errorMessage ?? t('common.loadError')}
          </p>
          {onRetry && (
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.retry')}
            </Button>
          )}
        </Card>
      ) : data.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-8 text-center">
          <p className="text-sm font-medium">{emptyTitle ?? t('common.noResults')}</p>
          {emptyDescription && (
            <p className="mt-1 text-xs text-muted-foreground">{emptyDescription}</p>
          )}
        </Card>
      ) : (
        <>
          {/* Mobile stacked cards */}
          <div className="space-y-2 md:hidden">
            {data.map((row) =>
              renderMobileCard ? (
                <div key={getRowId(row)}>{renderMobileCard(row)}</div>
              ) : (
                <Card key={getRowId(row)} className="space-y-1.5 p-3.5">
                  {columns
                    .filter((col) => !col.hideOnMobileCard)
                    .map((col) => (
                      <div key={col.key} className="flex items-start justify-between gap-3 text-sm">
                        <span className="shrink-0 text-xs text-muted-foreground">{col.header}</span>
                        <div className="text-right font-medium">{col.cell(row)}</div>
                      </div>
                    ))}
                </Card>
              ),
            )}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-lg border bg-card md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={cn('px-4 py-3 text-xs font-semibold text-muted-foreground', col.className)}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.map((row) => (
                  <tr key={getRowId(row)} className="hover:bg-muted/20">
                    {columns.map((col) => (
                      <td key={col.key} className={cn('px-4 py-3 align-middle', col.className)}>
                        {col.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
