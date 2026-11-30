import { useState } from 'react';
import { pdf } from '@react-pdf/renderer';
import { Download, Loader2, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { BILL_LAYOUT_KEY, BILL_TYPE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import {
  BillPdf,
  type BillDocType,
  type BillLang,
  type BillLayout,
} from '@/pdf/BillPdf';
import { useToastStore } from '@/stores/toast';
import type {
  BusinessSettings,
  Client,
  EventExtra,
  EventRow,
} from '@/types/database';
import type { OrderLineDetail } from './useOrders';

interface BillTabProps {
  business: BusinessSettings;
  event: EventRow;
  client: Client | null;
  lines: OrderLineDetail[];
  extras: EventExtra[];
  menuTotalPaise: number;
  extrasTotalPaise: number;
  billTotalPaise: number;
  receivedPaise: number;
  duePaise: number;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[<>:"/\\|?*]+/g, '').trim() || 'Client';
}

export function BillTab({
  business,
  event,
  client,
  lines,
  extras,
  menuTotalPaise,
  extrasTotalPaise,
  billTotalPaise,
  receivedPaise,
  duePaise,
}: BillTabProps) {
  const { t } = useTranslation();
  const toastError = useToastStore((s) => s.error);

  const [docType, setDocType] = useState<BillDocType>('bill');
  const [lang, setLang] = useState<BillLang>('en');
  const [layout, setLayout] = useState<BillLayout>('itemised');
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);

  const billNumber = `${business.bill_prefix}${event.bill_no}`;
  const clientLabel = client?.name ?? event.title ?? 'Client';
  const fileName = `${billNumber}-${sanitizeFileName(clientLabel)}.pdf`;

  const buildBlob = async () => {
    const doc = (
      <BillPdf
        docType={docType}
        lang={lang}
        layout={layout}
        business={business}
        event={event}
        client={client}
        lines={lines}
        extras={extras}
        menuTotalPaise={menuTotalPaise}
        extrasTotalPaise={extrasTotalPaise}
        billTotalPaise={billTotalPaise}
        receivedPaise={receivedPaise}
        duePaise={duePaise}
      />
    );
    return pdf(doc).toBlob();
  };

  const triggerDownload = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownload = async () => {
    try {
      setBusy('download');
      const blob = await buildBlob();
      triggerDownload(blob);
    } catch (err) {
      toastError(err instanceof Error ? err.message : t('common.saveError'));
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    try {
      setBusy('share');
      const blob = await buildBlob();
      const file = new File([blob], fileName, { type: 'application/pdf' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${billNumber} - ${clientLabel}`,
        });
        return;
      }

      // Desktop fallback: download PDF + open wa.me link
      triggerDownload(blob);
      const linesMsg = [
        `${business.business_name}`,
        `${docType === 'quotation' ? 'Quotation' : 'Bill'} ${billNumber}`,
        `Client: ${clientLabel}`,
        `Total: ${formatINR(billTotalPaise)}`,
        ...(docType === 'bill' ? [`Balance Due: ${formatINR(duePaise)}`] : []),
      ].join('\n');

      const phoneDigits = (client?.phone ?? '').replace(/\D/g, '');
      const waTarget = phoneDigits.length >= 10 ? `https://wa.me/${phoneDigits}` : 'https://wa.me/';
      window.open(`${waTarget}?text=${encodeURIComponent(linesMsg)}`, '_blank', 'noopener,noreferrer');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      toastError(err instanceof Error ? err.message : t('common.saveError'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                {t('bill.docType')}
              </label>
              <div className="flex rounded-md border p-0.5">
                {(['bill', 'quotation'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setDocType(type)}
                    className={`flex-1 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      docType === type ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {t(BILL_TYPE_KEY[type])}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                {t('bill.language')}
              </label>
              <div className="flex rounded-md border p-0.5">
                {(['en', 'gu'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={`flex-1 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      lang === l ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {l === 'en' ? 'English' : 'ગુજરાતી'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                {t('bill.layout')}
              </label>
              <div className="flex rounded-md border p-0.5">
                {(['itemised', 'summary'] as const).map((lay) => (
                  <button
                    key={lay}
                    type="button"
                    onClick={() => setLayout(lay)}
                    className={`flex-1 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      layout === lay ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {t(BILL_LAYOUT_KEY[lay])}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy !== null}
              onClick={() => void handleDownload()}
            >
              {busy === 'download' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {t('bill.downloadPdf')}
            </Button>
            <Button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleShare()}
            >
              {busy === 'share' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Share2 className="h-4 w-4" />
              )}
              {t('bill.share')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* On-screen preview */}
      <Card className="mx-auto max-w-2xl bg-white">
        <CardContent className="space-y-4 p-6 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-primary pb-3">
            <div>
              <h2 className="text-lg font-bold text-primary">{business.business_name}</h2>
              {business.address && (
                <p className="text-xs text-muted-foreground">{business.address}</p>
              )}
              {business.phone && (
                <p className="text-xs text-muted-foreground">{business.phone}</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-base font-bold uppercase">
                {docType === 'quotation'
                  ? lang === 'gu'
                    ? 'ક્વોટેશન'
                    : 'QUOTATION'
                  : lang === 'gu'
                    ? 'બિલ'
                    : 'BILL'}
              </p>
              <p className="font-mono text-xs">{billNumber}</p>
              <p className="text-xs text-muted-foreground">
                {formatDate(event.event_date)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-1 rounded border bg-muted/20 p-3 text-xs sm:grid-cols-2">
            <p>
              <strong>{lang === 'gu' ? 'ગ્રાહક' : 'Client'}:</strong>{' '}
              {client?.name ?? '—'} {client?.phone ? `(${client.phone})` : ''}
            </p>
            <p>
              <strong>{lang === 'gu' ? 'સ્થળ' : 'Venue'}:</strong> {event.venue || '—'}
            </p>
          </div>

          <div className="divide-y border-y">
            {layout === 'itemised' ? (
              lines.map((line) => {
                const name =
                  lang === 'gu'
                    ? line.dish_gu || line.dish_en || line.dish_name || '—'
                    : line.dish_en || line.dish_name || '—';
                const isLump =
                  line.pricing_mode === 'uchak_per_event' ||
                  line.pricing_mode === 'lump_sum';
                const includedText =
                  line.pricing_mode === 'per_plate' && line.includes.length > 0
                    ? line.includes
                        .map((inc) =>
                          lang === 'gu'
                            ? inc.dish_gu || inc.dish_en || inc.dish_name || '—'
                            : inc.dish_en || inc.dish_name || '—',
                        )
                        .join(', ')
                    : null;
                return (
                  <div key={line.id} className="flex items-start justify-between gap-3 py-2">
                    <div>
                      <p className="font-medium">{name}</p>
                      {includedText && (
                        <p className="text-xs text-muted-foreground">{includedText}</p>
                      )}
                      {!isLump && (
                        <p className="text-xs text-muted-foreground">
                          {line.quantity} × {formatINR(line.rate_paise)}
                        </p>
                      )}
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatINR(line.line_total_paise)}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="flex items-center justify-between py-2">
                <span className="font-medium">
                  {lang === 'gu' ? 'કેટરિંગ મેનુ' : 'Catering Menu Package'}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatINR(menuTotalPaise)}
                </span>
              </div>
            )}

            {extras.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between py-2">
                <span>{ex.label}</span>
                <span className="tabular-nums">{formatINR(ex.amount_paise)}</span>
              </div>
            ))}
          </div>

          <div className="ml-auto max-w-xs space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {lang === 'gu' ? 'મેનુ કુલ' : 'Menu Total'}
              </span>
              <span className="tabular-nums">{formatINR(menuTotalPaise)}</span>
            </div>
            {extrasTotalPaise > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {lang === 'gu' ? 'વધારાના ખર્ચ' : 'Extras'}
                </span>
                <span className="tabular-nums">{formatINR(extrasTotalPaise)}</span>
              </div>
            )}
            {event.discount_paise > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {lang === 'gu' ? 'ડિસ્કાઉન્ટ' : 'Discount'}
                </span>
                <span className="tabular-nums">-{formatINR(event.discount_paise)}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-1.5 text-sm font-bold">
              <span>{lang === 'gu' ? 'કુલ રકમ' : 'Total'}</span>
              <span className="tabular-nums text-primary">{formatINR(billTotalPaise)}</span>
            </div>
            {docType === 'bill' && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {lang === 'gu' ? 'મળેલ રકમ' : 'Received'}
                  </span>
                  <span className="tabular-nums">{formatINR(receivedPaise)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>{lang === 'gu' ? 'બાકી રકમ' : 'Balance Due'}</span>
                  <span className="tabular-nums">{formatINR(duePaise)}</span>
                </div>
              </>
            )}
          </div>

          {business.bill_footer && (
            <p className="border-t pt-3 text-center text-xs text-muted-foreground">
              {business.bill_footer}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
