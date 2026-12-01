import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/utils';
import { BusinessSettingsTab } from './BusinessSettingsTab';
import { CategoriesTab } from './CategoriesTab';
import { PricingRulesTab } from './PricingRulesTab';
import { SystemTab } from './SystemTab';
import { UnitsTab } from './UnitsTab';
import { UsersTab } from './UsersTab';

type SettingsTabKey = 'business' | 'categories' | 'units' | 'pricingRules' | 'users' | 'system';

export function SettingsPage() {
  const { t } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const isOwner = role === 'owner';

  const tabs = useMemo(() => {
    const all: { key: SettingsTabKey; label: string; ownerOnly: boolean }[] = [
      { key: 'business', label: t('settings.tabs.business'), ownerOnly: true },
      { key: 'categories', label: t('settings.tabs.categories'), ownerOnly: true },
      { key: 'units', label: t('settings.tabs.units'), ownerOnly: true },
      { key: 'pricingRules', label: t('settings.tabs.pricingRules'), ownerOnly: false },
      { key: 'users', label: t('settings.tabs.users'), ownerOnly: true },
      { key: 'system', label: t('settings.tabs.system'), ownerOnly: true },
    ];
    return all.filter((tab) => !tab.ownerOnly || isOwner);
  }, [isOwner, t]);

  const [activeTab, setActiveTab] = useState<SettingsTabKey>(() =>
    isOwner ? 'business' : 'pricingRules',
  );

  const currentTab = tabs.some((tab) => tab.key === activeTab)
    ? activeTab
    : tabs[0]?.key ?? 'pricingRules';

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t('settings.title')}</h1>

      <div className="flex gap-1 overflow-x-auto border-b pb-px">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'shrink-0 border-b-2 px-3 py-2 text-sm font-medium transition-colors cursor-pointer',
              currentTab === tab.key
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {currentTab === 'business' && isOwner && <BusinessSettingsTab />}
      {currentTab === 'categories' && isOwner && <CategoriesTab />}
      {currentTab === 'units' && isOwner && <UnitsTab />}
      {currentTab === 'pricingRules' && <PricingRulesTab />}
      {currentTab === 'users' && isOwner && <UsersTab />}
      {currentTab === 'system' && isOwner && <SystemTab />}
    </div>
  );
}
