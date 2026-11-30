import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
} from '@react-pdf/renderer';
import { formatDate, formatTime } from '@/lib/format';
import { formatINR } from '@/lib/money';
import type { OrderLineDetail } from '@/features/orders/useOrders';
import type {
  BusinessSettings,
  Client,
  EventExtra,
  EventRow,
} from '@/types/database';

Font.register({
  family: 'NotoSansGujarati',
  fonts: [
    { src: '/fonts/NotoSansGujarati-Regular.ttf', fontWeight: 'normal' },
    { src: '/fonts/NotoSansGujarati-Bold.ttf', fontWeight: 'bold' },
  ],
});

export type BillDocType = 'bill' | 'quotation';
export type BillLang = 'en' | 'gu';
export type BillLayout = 'itemised' | 'summary';

export interface BillPdfProps {
  docType: BillDocType;
  lang: BillLang;
  layout: BillLayout;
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

const LABELS = {
  en: {
    bill: 'BILL',
    quotation: 'QUOTATION',
    billNo: 'Bill No',
    quotationNo: 'Quotation No',
    date: 'Date',
    client: 'Client',
    phone: 'Phone',
    event: 'Event',
    eventDate: 'Event Date',
    venue: 'Venue',
    guests: 'Guests',
    item: 'Item / Dish',
    qty: 'Qty',
    rate: 'Rate',
    amount: 'Amount',
    labour: 'Labour',
    menuTotal: 'Menu Total',
    extras: 'Extras',
    discount: 'Discount',
    total: 'Total',
    received: 'Received',
    due: 'Balance Due',
    summaryMenu: 'Catering Menu Package',
  },
  gu: {
    bill: 'બિલ',
    quotation: 'ક્વોટેશન',
    billNo: 'બિલ નં.',
    quotationNo: 'ક્વોટેશન નં.',
    date: 'તારીખ',
    client: 'ગ્રાહક',
    phone: 'ફોન',
    event: 'પ્રસંગ',
    eventDate: 'પ્રસંગ તારીખ',
    venue: 'સ્થળ',
    guests: 'મહેમાનો',
    item: 'વાનગી / વિગત',
    qty: 'જથ્થો',
    rate: 'દર',
    amount: 'રકમ',
    labour: 'મજૂરી',
    menuTotal: 'મેનુ કુલ',
    extras: 'વધારાના ખર્ચ',
    discount: 'ડિસ્કાઉન્ટ',
    total: 'કુલ રકમ',
    received: 'મળેલ રકમ',
    due: 'બાકી રકમ',
    summaryMenu: 'કેટરિંગ મેનુ',
  },
} as const;

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingBottom: 42,
    paddingHorizontal: 34,
    fontFamily: 'NotoSansGujarati',
    fontSize: 10,
    color: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1.5,
    borderBottomColor: '#b45309',
    paddingBottom: 10,
    marginBottom: 12,
  },
  bizName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#b45309',
  },
  bizMeta: {
    fontSize: 9,
    color: '#475569',
    marginTop: 2,
  },
  docBadgeWrap: {
    alignItems: 'flex-end',
  },
  docTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  docMeta: {
    fontSize: 9,
    color: '#334155',
    marginTop: 2,
  },
  infoGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 4,
    padding: 8,
    marginBottom: 12,
  },
  infoCol: {
    width: '48%',
  },
  infoLine: {
    fontSize: 9,
    marginBottom: 2,
  },
  infoLabel: {
    fontWeight: 'bold',
    color: '#475569',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#fef3c7',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#d97706',
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontWeight: 'bold',
    fontSize: 9,
  },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#e2e8f0',
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontSize: 9.5,
  },
  colItem: { width: '50%', paddingRight: 6 },
  colQty: { width: '14%', textAlign: 'right' },
  colRate: { width: '18%', textAlign: 'right' },
  colAmt: { width: '18%', textAlign: 'right', fontWeight: 'bold' },
  subText: { fontSize: 8, color: '#64748b' },
  totalsBox: {
    marginTop: 12,
    alignSelf: 'flex-end',
    width: '48%',
    borderTopWidth: 1,
    borderTopColor: '#cbd5e1',
    paddingTop: 6,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2.5,
    fontSize: 9.5,
  },
  grandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#0f172a',
    marginTop: 4,
    paddingTop: 5,
    fontSize: 11,
    fontWeight: 'bold',
  },
  footer: {
    position: 'absolute',
    bottom: 18,
    left: 34,
    right: 34,
    borderTopWidth: 0.5,
    borderTopColor: '#cbd5e1',
    paddingTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8,
    color: '#64748b',
  },
});

export function BillPdf({
  docType,
  lang,
  layout,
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
}: BillPdfProps) {
  const L = LABELS[lang];
  const billNumber = `${business.bill_prefix}${event.bill_no}`;
  const todayStr = formatDate(new Date().toISOString().slice(0, 10));
  const guests = event.final_guests ?? event.est_guests;

  return (
    <Document title={`${billNumber} - ${client?.name ?? event.title ?? ''}`}>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.bizName}>{business.business_name}</Text>
            {business.address ? <Text style={styles.bizMeta}>{business.address}</Text> : null}
            {business.phone ? (
              <Text style={styles.bizMeta}>
                {L.phone}: {business.phone}
              </Text>
            ) : null}
          </View>
          <View style={styles.docBadgeWrap}>
            <Text style={styles.docTitle}>
              {docType === 'quotation' ? L.quotation : L.bill}
            </Text>
            <Text style={styles.docMeta}>
              {docType === 'quotation' ? L.quotationNo : L.billNo}: {billNumber}
            </Text>
            <Text style={styles.docMeta}>
              {L.date}: {todayStr}
            </Text>
          </View>
        </View>

        {/* Client & Event Info */}
        <View style={styles.infoGrid}>
          <View style={styles.infoCol}>
            <Text style={styles.infoLine}>
              <Text style={styles.infoLabel}>{L.client}: </Text>
              {client?.name ?? '—'}
            </Text>
            {client?.phone ? (
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>{L.phone}: </Text>
                {client.phone}
              </Text>
            ) : null}
            {event.title ? (
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>{L.event}: </Text>
                {event.title}
                {event.event_type ? ` (${event.event_type})` : ''}
              </Text>
            ) : null}
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.infoLine}>
              <Text style={styles.infoLabel}>{L.eventDate}: </Text>
              {formatDate(event.event_date)}
              {event.event_time ? ` ${formatTime(event.event_time)}` : ''}
            </Text>
            {event.venue ? (
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>{L.venue}: </Text>
                {event.venue}
              </Text>
            ) : null}
            {guests !== null ? (
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>{L.guests}: </Text>
                {guests}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Table Header */}
        <View style={styles.tableHeader} fixed>
          <Text style={styles.colItem}>{L.item}</Text>
          <Text style={styles.colQty}>{layout === 'itemised' ? L.qty : ''}</Text>
          <Text style={styles.colRate}>{layout === 'itemised' ? L.rate : ''}</Text>
          <Text style={styles.colAmt}>{L.amount}</Text>
        </View>

        {/* Rows */}
        {layout === 'itemised' ? (
          lines.map((line) => {
            const name =
              lang === 'gu'
                ? line.dish_gu || line.dish_en || line.dish_name || '—'
                : line.dish_en || line.dish_name || '—';
            const isLump =
              line.pricing_mode === 'uchak_per_event' || line.pricing_mode === 'lump_sum';
            const isUchak =
              line.pricing_mode === 'uchak_per_dish' ||
              line.pricing_mode === 'uchak_per_batch';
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
              <View key={line.id} style={styles.row} wrap={false}>
                <View style={styles.colItem}>
                  <Text>{name}</Text>
                  {includedText ? <Text style={styles.subText}>{includedText}</Text> : null}
                  {isUchak ? <Text style={styles.subText}>{L.labour}</Text> : null}
                </View>
                <Text style={styles.colQty}>{isLump ? '' : String(line.quantity)}</Text>
                <Text style={styles.colRate}>
                  {isLump ? '' : formatINR(line.rate_paise, '')}
                </Text>
                <Text style={styles.colAmt}>{formatINR(line.line_total_paise)}</Text>
              </View>
            );
          })
        ) : (
          <View style={styles.row} wrap={false}>
            <Text style={styles.colItem}>{L.summaryMenu}</Text>
            <Text style={styles.colQty} />
            <Text style={styles.colRate} />
            <Text style={styles.colAmt}>{formatINR(menuTotalPaise)}</Text>
          </View>
        )}

        {/* Extras */}
        {extras.map((ex) => (
          <View key={ex.id} style={styles.row} wrap={false}>
            <Text style={styles.colItem}>
              {ex.label} ({L.extras})
            </Text>
            <Text style={styles.colQty} />
            <Text style={styles.colRate} />
            <Text style={styles.colAmt}>{formatINR(ex.amount_paise)}</Text>
          </View>
        ))}

        {/* Totals */}
        <View style={styles.totalsBox} wrap={false}>
          <View style={styles.totalRow}>
            <Text>{L.menuTotal}</Text>
            <Text>{formatINR(menuTotalPaise)}</Text>
          </View>
          {extrasTotalPaise > 0 ? (
            <View style={styles.totalRow}>
              <Text>{L.extras}</Text>
              <Text>{formatINR(extrasTotalPaise)}</Text>
            </View>
          ) : null}
          {event.discount_paise > 0 ? (
            <View style={styles.totalRow}>
              <Text>{L.discount}</Text>
              <Text>-{formatINR(event.discount_paise)}</Text>
            </View>
          ) : null}
          <View style={styles.grandRow}>
            <Text>{L.total}</Text>
            <Text>{formatINR(billTotalPaise)}</Text>
          </View>

          {docType === 'bill' ? (
            <>
              <View style={[styles.totalRow, { marginTop: 4 }]}>
                <Text>{L.received}</Text>
                <Text>{formatINR(receivedPaise)}</Text>
              </View>
              <View style={[styles.totalRow, { fontWeight: 'bold' }]}>
                <Text>{L.due}</Text>
                <Text>{formatINR(duePaise)}</Text>
              </View>
            </>
          ) : null}
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text>{business.bill_footer ?? ''}</Text>
          <Text
            render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}
