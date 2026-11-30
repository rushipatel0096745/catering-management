import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface ComboboxOption {
  value: string;
  label: string;
  searchText?: string;
  sublabel?: string;
}

interface ComboboxProps {
  id?: string;
  options: ComboboxOption[];
  value: string | null | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  allowCustom?: boolean;
  clearable?: boolean;
  loading?: boolean;
  disabled?: boolean;
  error?: boolean;
  className?: string;
  'aria-label'?: string;
}

export function Combobox({
  id,
  options,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyText,
  allowCustom = false,
  clearable = true,
  loading = false,
  disabled = false,
  error = false,
  className,
  'aria-label': ariaLabel,
}: ComboboxProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value],
  );

  const displayLabel = selectedOption?.label ?? (allowCustom && value ? value : '');
  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(
    () =>
      trimmedQuery.length > 0 &&
      options.some((o) => o.label.toLowerCase() === trimmedQuery.toLowerCase()),
    [options, trimmedQuery],
  );

  const handleSelect = (nextVal: string) => {
    onChange(nextVal);
    setOpen(false);
    setQuery('');
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery('');
      }}
    >
      <div className={cn('relative flex items-center', className)}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-label={ariaLabel}
            disabled={disabled}
            className={cn(
              'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
              error && 'border-destructive focus-visible:ring-destructive',
              clearable && value && !disabled && 'pr-14',
            )}
          >
            <span className={cn('truncate', !displayLabel && 'text-muted-foreground')}>
              {displayLabel || placeholder || t('common.search')}
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>

        {clearable && value && !disabled && (
          <button
            type="button"
            aria-label={t('common.clear')}
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="absolute right-8 flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <PopoverContent>
        <Command shouldFilter={true}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={searchPlaceholder ?? t('common.search')}
          />
          <CommandList>
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('common.loading')}
              </div>
            ) : (
              <>
                <CommandEmpty>{emptyText ?? t('common.empty')}</CommandEmpty>
                <CommandGroup>
                  {options.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <CommandItem
                        key={opt.value}
                        value={opt.searchText ? `${opt.label} ${opt.searchText}` : opt.label}
                        onSelect={() => handleSelect(opt.value)}
                      >
                        <Check
                          className={cn(
                            'mr-2 h-4 w-4 shrink-0',
                            isSelected ? 'opacity-100 text-primary' : 'opacity-0',
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate">{opt.label}</p>
                          {opt.sublabel && (
                            <p className="truncate text-xs text-muted-foreground">
                              {opt.sublabel}
                            </p>
                          )}
                        </div>
                      </CommandItem>
                    );
                  })}
                  {allowCustom && trimmedQuery.length > 0 && !hasExactMatch && (
                    <CommandItem
                      value={`__custom__ ${trimmedQuery}`}
                      onSelect={() => handleSelect(trimmedQuery)}
                    >
                      <Check className="mr-2 h-4 w-4 shrink-0 opacity-0" />
                      <span className="font-medium text-primary">
                        {t('common.useCustom', { value: trimmedQuery })}
                      </span>
                    </CommandItem>
                  )}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
