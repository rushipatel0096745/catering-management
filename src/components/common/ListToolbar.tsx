import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface FilterChipOption {
  value: string;
  label: string;
}

export function ListToolbar({
  search,
  onSearchChange,
  searchPlaceholder,
  chips,
  activeChip,
  onChipChange,
  sortOptions,
  sortValue,
  onSortChange,
  extra,
}: {
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  chips?: FilterChipOption[];
  activeChip?: string;
  onChipChange?: (value: string) => void;
  sortOptions?: FilterChipOption[];
  sortValue?: string;
  onSortChange?: (value: string) => void;
  extra?: ReactNode;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {onSearchChange && (
          <div className="relative flex-1 min-w-48">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="pl-9"
            />
          </div>
        )}
        {sortOptions && onSortChange && (
          <select
            value={sortValue}
            onChange={(e) => onSortChange(e.target.value)}
            className="h-11 rounded-md border border-input bg-background px-3 text-sm md:h-10"
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
        {extra}
      </div>

      {chips && chips.length > 0 && onChipChange && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {chips.map((chip) => {
            const active = activeChip === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => onChipChange(chip.value)}
                className={cn(
                  'shrink-0 min-h-10 rounded-full border px-3.5 text-xs font-medium transition-colors cursor-pointer md:min-h-8',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
