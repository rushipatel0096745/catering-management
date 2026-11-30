import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AppRole } from '@/types/database';
import { useAuth } from './useAuth';

interface RequireRoleProps {
  roles: AppRole[];
  children: ReactNode;
}

export function RequireRole({ roles, children }: RequireRoleProps) {
  const { t } = useTranslation();
  const profile = useAuth((s) => s.profile);

  if (!profile || !roles.includes(profile.role)) {
    const fallbackPath = profile?.role === 'supervisor' ? '/attendance' : '/';

    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-semibold">{t('auth.notAllowedTitle')}</h1>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          {t('auth.notAllowedDescription')}
        </p>
        <Button asChild className="mt-6">
          <Link to={fallbackPath}>{t('auth.goHome')}</Link>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
