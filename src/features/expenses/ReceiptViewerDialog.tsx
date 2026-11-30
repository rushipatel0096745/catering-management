import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/hooks/useCrudMutation';
import { createReceiptSignedUrl } from './receiptStorage';

interface ReceiptViewerDialogProps {
  receiptPath: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReceiptViewerDialog({
  receiptPath,
  open,
  onOpenChange,
}: ReceiptViewerDialogProps) {
  const { t } = useTranslation();
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open || !receiptPath) {
      setUrl(null);
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    createReceiptSignedUrl(receiptPath, 300)
      .then((signed) => {
        if (!cancelled) {
          setUrl(signed);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(getErrorMessage(err, t('expenses.receiptLoadError')));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, receiptPath, attempt, t]);

  if (!open || !receiptPath) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('expenses.receiptViewer')}
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/15">
        <span className="text-sm font-medium">{t('expenses.receiptViewer')}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onOpenChange(false)}
          aria-label={t('common.close')}
          className="h-11 w-11 text-white hover:bg-white/15 hover:text-white"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      <div className="flex flex-1 items-center justify-center overflow-auto p-4">
        {loading && (
          <p className="text-sm text-white/80">{t('common.loading')}</p>
        )}

        {!loading && errorMsg && (
          <div className="text-center space-y-3">
            <p className="text-sm text-red-300">{errorMsg}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAttempt((a) => a + 1)}
              className="min-h-[44px] border-white/30 bg-transparent text-white hover:bg-white/10"
            >
              <RefreshCw className="h-4 w-4" />
              {t('common.retry')}
            </Button>
          </div>
        )}

        {!loading && !errorMsg && url && (
          <img
            src={url}
            alt={t('expenses.receiptViewer')}
            className="max-h-full max-w-full rounded object-contain"
          />
        )}
      </div>
    </div>
  );
}
