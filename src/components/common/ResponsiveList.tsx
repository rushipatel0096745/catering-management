import type { ReactNode } from 'react';
import { DataTable, type DataTableColumn } from './DataTable';

export function ResponsiveList<T>({
  data,
  columns,
  getRowId,
  renderCard,
  emptyState,
}: {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  renderCard: (row: T) => ReactNode;
  emptyState?: ReactNode;
}) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <>
      <div className="space-y-2 md:hidden">
        {data.map((row) => (
          <div key={getRowId(row)}>{renderCard(row)}</div>
        ))}
      </div>
      <div className="hidden md:block">
        <DataTable data={data} columns={columns} getRowId={getRowId} />
      </div>
    </>
  );
}
