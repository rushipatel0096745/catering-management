import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';

const SEGMENT_LABEL_KEY: Record<string, string> = {
  orders: 'nav.orders',
  calendar: 'nav.calendar',
  dishes: 'nav.dishes',
  expenses: 'nav.expenses',
  staff: 'nav.staff',
  attendance: 'nav.attendance',
  inventory: 'nav.inventory',
  items: 'inventory.itemsTitle',
  purchase: 'inventory.stockPurchaseBadge',
  movements: 'nav.stockMovements',
  equipment: 'nav.equipment',
  vendors: 'nav.vendors',
  cashbook: 'nav.cashbook',
  reports: 'nav.reports',
  settings: 'nav.settings',
  audit: 'nav.audit',
  new: 'common.add',
  edit: 'common.edit',
};

export function BreadcrumbBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length <= 1) return null;

  const crumbs = segments.map((seg, idx) => {
    const to = '/' + segments.slice(0, idx + 1).join('/');
    const key = SEGMENT_LABEL_KEY[seg];
    const label = key ? t(key) : seg.length > 12 ? `${seg.slice(0, 8)}…` : seg;
    return { to, label, isLast: idx === segments.length - 1 };
  });

  return (
    <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground no-print">
      <button
        type="button"
        onClick={() => navigate(-1)}
        aria-label={t('common.back')}
        className="flex h-9 w-9 items-center justify-center rounded-md border bg-background text-foreground hover:bg-muted md:hidden cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
      </button>

      <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1">
        <Link to="/" className="hover:text-foreground">
          {t('nav.dashboard')}
        </Link>
        {crumbs.map((c) => (
          <span key={c.to} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5" />
            {c.isLast ? (
              <span className="font-medium text-foreground">{c.label}</span>
            ) : (
              <Link to={c.to} className="hover:text-foreground">
                {c.label}
              </Link>
            )}
          </span>
        ))}
      </nav>
    </div>
  );
}
