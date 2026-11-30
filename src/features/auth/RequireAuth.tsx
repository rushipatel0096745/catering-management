import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { UtensilsCrossed } from 'lucide-react';
import { useAuth } from './useAuth';

export function AuthSplash() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background p-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
        <UtensilsCrossed className="h-7 w-7 animate-pulse" />
      </div>
      <p className="mt-4 text-sm font-medium text-muted-foreground">{t('common.loading')}</p>
    </div>
  );
}

export function RequireAuth() {
  const status = useAuth((s) => s.status);
  const location = useLocation();

  if (status === 'loading') {
    return <AuthSplash />;
  }

  if (status === 'signedOut') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
