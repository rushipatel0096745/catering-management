import { useState } from 'react';
import {
  BookOpen,
  Boxes,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Plus,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/utils';
import { getGroupedNavItems } from './navConfig';
import { QuickAddSheet } from './QuickAddSheet';

export function BottomNav() {
  const { t } = useTranslation();
  const profile = useAuth((s) => s.profile);
  const signOut = useAuth((s) => s.signOut);
  const [moreOpen, setMoreOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const isSupervisor = profile?.role === 'supervisor';
  const groups = getGroupedNavItems(profile?.role);

  const leftItems = isSupervisor
    ? [
        { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard },
        { to: '/attendance', labelKey: 'nav.attendance', icon: ClipboardCheck },
      ]
    : [
        { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard },
        { to: '/orders', labelKey: 'nav.orders', icon: ClipboardList },
      ];

  const rightItem = isSupervisor
    ? { to: '/inventory', labelKey: 'nav.inventory', icon: Boxes }
    : { to: '/cashbook', labelKey: 'nav.money', icon: BookOpen };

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
        <div className="fixed inset-x-0 bottom-16 z-50 max-h-[75dvh] overflow-y-auto rounded-t-2xl border-t bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg md:hidden space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{t('common.menu')}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMoreOpen(false)}
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {groups.map((group) => (
            <div key={group.key} className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t(group.labelKey)}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMoreOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-lg border p-2.5 text-center text-xs font-medium transition-colors',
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
          ))}

          <div className="flex items-center justify-between gap-2 border-t pt-3">
            <LanguageSwitcher />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setMoreOpen(false);
                void signOut();
              }}
            >
              <LogOut className="h-4 w-4" />
              <span>{t('common.signOut')}</span>
            </Button>
          </div>
        </div>
      )}

      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden">
        <div className="flex h-16 items-stretch justify-around px-1">
          {leftItems.map((item) => {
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

          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setQuickAddOpen(true);
            }}
            aria-label={t('quickAdd.title')}
            className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold text-primary cursor-pointer"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
              <Plus className="h-5 w-5" />
            </span>
          </button>

          <NavLink
            to={rightItem.to}
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )
            }
          >
            <rightItem.icon className="h-5 w-5 shrink-0" />
            <span className="truncate max-w-full">{t(rightItem.labelKey)}</span>
          </NavLink>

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
        </div>
      </nav>
    </>
  );
}
