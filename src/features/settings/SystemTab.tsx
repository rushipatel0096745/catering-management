import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Download, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { exportAllDataToExcel, type ExportProgress } from './exportAllData';
import { RESTORE_DOC_URL, SUPABASE_FREE_LIMITS } from './systemConstants';

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function UsageBar({
  label,
  usedBytes,
  limitBytes,
  subtitle,
}: {
  label: string;
  usedBytes: number;
  limitBytes: number;
  subtitle?: string;
}) {
  const { t } = useTranslation();
  const ratio = limitBytes > 0 ? usedBytes / limitBytes : 0;
  const pct = Math.min(100, Math.round(ratio * 100));
  const warn = ratio >= SUPABASE_FREE_LIMITS.warningRatio;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {formatBytes(usedBytes)} / {formatBytes(limitBytes)} ({pct}%)
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full transition-all', warn ? 'bg-amber-500' : 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
      {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      {warn && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {t('settings.system.nearLimitWarning')}
        </p>
      )}
    </div>
  );
}

export function SystemTab() {
  const { t } = useTranslation();
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const statsQuery = useQuery({
    queryKey: ['settings', 'systemStats'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('system_stats');
      if (error) throw error;
      return data?.[0] ?? { db_size_bytes: 0, storage_bytes: 0, storage_files: 0 };
    },
  });

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    setProgress(null);
    try {
      await exportAllDataToExcel(setProgress);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="text-base font-semibold">{t('settings.system.usageTitle')}</h2>
        {statsQuery.isLoading ? (
          <div className="h-20 animate-pulse rounded bg-muted/50" />
        ) : statsQuery.isError ? (
          <p className="text-sm text-destructive">{t('common.loadError')}</p>
        ) : (
          <div className="space-y-4">
            <UsageBar
              label={t('settings.system.databaseSize')}
              usedBytes={statsQuery.data?.db_size_bytes ?? 0}
              limitBytes={SUPABASE_FREE_LIMITS.dbBytes}
            />
            <UsageBar
              label={t('settings.system.storageSize')}
              usedBytes={statsQuery.data?.storage_bytes ?? 0}
              limitBytes={SUPABASE_FREE_LIMITS.storageBytes}
              subtitle={t('settings.system.storageFiles', {
                count: statsQuery.data?.storage_files ?? 0,
              })}
            />
          </div>
        )}
      </section>

      <section className="rounded-lg border bg-card p-4 space-y-2">
        <h2 className="text-base font-semibold">{t('settings.system.backupsTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('settings.system.backupsDescription')}</p>
        <a
          href={RESTORE_DOC_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          {t('settings.system.restoreGuideLink')}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </section>

      <section className="rounded-lg border bg-card p-4 space-y-3">
        <h2 className="text-base font-semibold">{t('settings.system.exportTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('settings.system.exportDescription')}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => void handleExport()} disabled={exporting}>
            <Download className="mr-2 h-4 w-4" />
            {exporting ? t('settings.system.exporting') : t('settings.system.exportButton')}
          </Button>
          {exporting && progress && (
            <span className="text-xs text-muted-foreground">
              {t('settings.system.exportProgress', {
                step: progress.step,
                total: progress.total,
                sheet: progress.sheet,
              })}
            </span>
          )}
        </div>
        {exportError && (
          <p className="text-sm text-destructive">
            {t('settings.system.exportError')}: {exportError}
          </p>
        )}
      </section>

      <section className="rounded-lg border bg-card p-4 flex flex-wrap gap-6 text-sm">
        <div>
          <span className="text-muted-foreground">{t('settings.system.appVersion')}: </span>
          <span className="font-mono font-medium">v{__APP_VERSION__}</span>
        </div>
        <div>
          <span className="text-muted-foreground">{t('settings.system.buildDate')}: </span>
          <span className="font-medium">{formatDate(__BUILD_DATE__)}</span>
        </div>
      </section>
    </div>
  );
}
