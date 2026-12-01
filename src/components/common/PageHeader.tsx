import { useState, type ReactNode } from 'react';
import { ArrowLeft, MoreVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export interface PageOverflowItem {
  label: string;
  onClick: () => void;
  destructive?: boolean;
}

export function PageHeader({
  title,
  subtitle,
  backTo,
  actions,
  overflowItems,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  backTo?: string;
  actions?: ReactNode;
  overflowItems?: PageOverflowItem[];
}) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        {backTo && (
          <Button asChild variant="ghost" size="icon" className="shrink-0 md:hidden" aria-label={t('common.back')}>
            <Link to={backTo}>
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
      </div>

      {(actions || (overflowItems && overflowItems.length > 0)) && (
        <div className="relative flex flex-wrap items-center gap-2">
          {actions}
          {overflowItems && overflowItems.length > 0 && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={t('common.more')}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
              {menuOpen && (
                <div
                  className="absolute right-0 top-12 z-40 min-w-44 rounded-md border bg-popover p-1 shadow-md"
                  onMouseLeave={() => setMenuOpen(false)}
                >
                  {overflowItems.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        item.onClick();
                      }}
                      className={
                        item.destructive
                          ? 'flex w-full min-h-10 items-center rounded px-3 py-1.5 text-left text-sm text-destructive hover:bg-muted cursor-pointer'
                          : 'flex w-full min-h-10 items-center rounded px-3 py-1.5 text-left text-sm hover:bg-muted cursor-pointer'
                      }
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
