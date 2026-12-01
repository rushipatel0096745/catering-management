import { useEffect, useState } from 'react';
import { LogOut, Search, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router-dom';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { ROLE_KEY } from '@/lib/i18nKeys';
import { BottomNav } from './BottomNav';
import { BreadcrumbBar } from './BreadcrumbBar';
import { GlobalSearchDialog } from './GlobalSearchDialog';
import { OfflineBanner } from './OfflineBanner';
import { Sidebar } from './Sidebar';

export function AppShell() {
  const { t } = useTranslation();
  const profile = useAuth((s) => s.profile);
  const signOut = useAuth((s) => s.signOut);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (!isInput && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex min-h-dvh bg-muted/20">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground md:hidden">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight">
                {profile?.full_name}
              </p>
              {profile?.role && (
                <p className="truncate text-xs text-muted-foreground">
                  {t(ROLE_KEY[profile.role])}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 gap-1.5 px-2.5 md:min-h-9"
              onClick={() => setSearchOpen(true)}
              aria-label={t('search.open')}
            >
              <Search className="h-4 w-4" />
              <span className="hidden lg:inline text-xs text-muted-foreground">
                {t('search.shortcut')}
              </span>
            </Button>
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 gap-1.5 px-3 md:min-h-9"
              onClick={() => void signOut()}
              aria-label={t('common.signOut')}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{t('common.signOut')}</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:p-6 md:pb-6">
          <BreadcrumbBar />
          <Outlet />
        </main>
      </div>

      <BottomNav />
      <GlobalSearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
