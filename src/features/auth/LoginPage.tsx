import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, UtensilsCrossed } from 'lucide-react';
import { z } from 'zod';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AuthSplash } from './RequireAuth';
import { useAuth } from './useAuth';

type LoginFormValues = {
  email: string;
  password: string;
};

export function LoginPage() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const profile = useAuth((s) => s.profile);
  const authMessageKey = useAuth((s) => s.authMessageKey);
  const signIn = useAuth((s) => s.signIn);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        email: z.string().trim().email(t('auth.emailInvalid')),
        password: z.string().min(6, t('auth.passwordMin')),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  if (status === 'loading') {
    return <AuthSplash />;
  }

  if (status === 'signedIn') {
    const home = profile?.role === 'supervisor' ? '/attendance' : '/';
    return <Navigate to={home} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    const result = await signIn(values.email, values.password);
    if (result.errorKey) {
      setSubmitError(t(result.errorKey));
    } else if (result.errorMessage) {
      setSubmitError(result.errorMessage);
    }
  };

  const bannerError = submitError ?? (authMessageKey ? t(authMessageKey) : null);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-muted/30 p-4">
      <div className="mb-4 flex w-full max-w-sm justify-end">
        <LanguageSwitcher />
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <UtensilsCrossed className="h-6 w-6" />
          </div>
          <CardTitle>{t('app.title')}</CardTitle>
          <CardDescription>{t('auth.subtitle')}</CardDescription>
        </CardHeader>

        <CardContent>
          {!isSupabaseConfigured && (
            <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              {t('auth.supabaseMissing')}
            </div>
          )}

          {bannerError && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {bannerError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">{t('auth.email')}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                disabled={isSubmitting}
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">{t('auth.password')}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                disabled={isSubmitting}
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('auth.signingIn')}
                </>
              ) : (
                t('auth.signIn')
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
