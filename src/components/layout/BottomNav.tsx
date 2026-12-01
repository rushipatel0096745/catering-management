import { useState } from 'react';
import { MoreHorizontal, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/utils';
import { getNavItemsForRole } from './navConfig';

export function BottomNav() {
  const { t } = useTranslation();
  const profile = useAuth((s) => s.profile);
  const [moreOpen, setMoreOpen] = useState(false);

  const allowedItems = getNavItemsForRole(profile?.role);
  const primaryItems = allowedItems.filter((item) => item.mobilePrimary).slice(0, 4);
  const overflowItems = allowedItems.filter((item) => !primaryItems.includes(item));

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {moreOpen && (
        <div className="fixed inset-x-0 bottom-16 z-50 rounded-t-2xl border-t bg-background p-4 shadow-lg md:hidden">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold">{t('common.menu')}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setMoreOpen(false)}
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {overflowItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center gap-1.5 rounded-lg border p-3 text-center text-xs font-medium transition-colors',
                      isActive
                        ? 'border-primary bg-accent text-accent-foreground'
                        : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
                    )
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="line-clamp-2">{t(item.labelKey)}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden">
        <div className="flex h-16 items-stretch justify-around px-1">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors',
                    isActive ? 'text-primary' : 'text-muted-foreground',
                  )
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="truncate max-w-full">{t(item.labelKey)}</span>
              </NavLink>
            );
          })}

          {overflowItems.length > 0 && (
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors cursor-pointer',
                moreOpen ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              <MoreHorizontal className="h-5 w-5 shrink-0" />
              <span className="truncate">{t('common.more')}</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
