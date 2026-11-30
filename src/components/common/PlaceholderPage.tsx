import { useTranslation } from 'react-i18next';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface PlaceholderPageProps {
  titleKey: string;
}

export function PlaceholderPage({ titleKey }: PlaceholderPageProps) {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{t(titleKey)}</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t(titleKey)}</CardTitle>
          <CardDescription>{t('common.comingSoon')}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
