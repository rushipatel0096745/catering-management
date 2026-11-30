import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { RouterProvider } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { Toaster } from '@/components/common/Toaster';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { queryClient } from '@/lib/queryClient';
import { router } from './router';

export function App() {
  const { t } = useTranslation();
  const initAuth = useAuth((s) => s.initAuth);
  const [updateSw, setUpdateSw] = useState<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth();
    return unsubscribe;
  }, [initAuth]);

  useEffect(() => {
    const update = registerSW({
      onNeedRefresh() {
        setUpdateSw(() => update);
      },
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
      {updateSw && (
        <div
          role="status"
          className="fixed right-4 bottom-20 z-50 flex items-center gap-3 rounded-lg border bg-background px-4 py-2.5 shadow-lg md:bottom-4"
        >
          <span className="text-sm font-medium">{t('pwa.updateAvailable')}</span>
          <Button type="button" size="sm" onClick={() => void updateSw(true)}>
            {t('pwa.reload')}
          </Button>
        </div>
      )}
    </QueryClientProvider>
  );
}

export default App;
