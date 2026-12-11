import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, Download, FileText, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { InvoiceData } from '../types/invoice';
import { Product } from '../types/product';
import { getAllInvoices } from '../db/index';
import {
  FORECAST_DAYS,
  Period,
  PeriodKind,
  SalesSummary,
  summarisePeriod,
  summariseSales
} from '../utils/salesAnalytics';
import { exportSalesExcel, exportSalesPdf } from '../utils/salesReport';
import { Badge, CategoryBreakdown, SalesChart, StatTile, TopProducts, rupees } from './DashboardParts';
import { Menu } from './HistoryParts';
import { PeriodReport } from './PeriodReport';

type ModeFilter = 'all' | 'wholesale' | 'retail';

const VIEWS: ['overview' | PeriodKind, string][] = [
  ['overview', 'Overview'],
  ['date', 'Date'],
  ['week', 'Week'],
  ['month', 'Month'],
  ['year', 'Year'],
  ['custom', 'Custom Range']
];

const METHOD_NOTES: Record<SalesSummary['method'], (days: number) => string> = {
  none: () => 'No sales yet, so there is nothing to predict from.',
  early: days =>
    `Very rough estimate: only ${days} ${days === 1 ? 'day' : 'days'} of sales so far. It repeats the daily average.`,
  average: days => `Rough estimate: the daily average of the last ${days} completed days.`,
  trend: days => `Based on the rise or fall in daily sales over the last ${days} completed days.`
};

const PREDICTION_BASIS: Record<SalesSummary['method'], string> = {
  none: 'No sales yet',
  early: 'Based on current daily average',
  average: 'Based on recent daily average',
  trend: 'Based on the recent sales trend'
};

const daysAgo = (n: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
};

// "+18% vs yesterday"; no percentage when there is nothing to compare with
function change(current: number, previous: number, against: string, emptyText: string): Badge {
  if (previous <= 0) return { text: emptyText, tone: 'gray' };
  const percent = Math.round(((current - previous) / previous) * 100);
  const up = percent >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return {
    text: `${up ? '+' : ''}${percent}% vs ${against}`,
    tone: up ? 'green' : 'red',
    icon: <Icon className="w-3 h-3" />
  };
}

const billCount = (n: number) => `${n} ${n === 1 ? 'bill' : 'bills'}`;
const segment = 'flex flex-wrap bg-gray-100 p-0.5 rounded-lg border border-gray-200';
const headerButton = 'flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-semibold text-gray-800 hover:bg-gray-50';

interface DashboardScreenProps {
  shopName: string;
  products: Product[];
  onNewInvoice: () => void;
  onViewProducts: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  shopName, products, onNewInvoice, onViewProducts
}) => {
  const [invoices, setInvoices] = useState<InvoiceData[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<ModeFilter>('all');
  const [view, setView] = useState<'overview' | PeriodKind>('overview');
  const [chosenPeriod, setChosenPeriod] = useState<Period | null>(null);
  const onPeriodChange = useCallback((period: Period | null) => setChosenPeriod(period), []);

  useEffect(() => {
    getAllInvoices().then(setInvoices).catch(err => {
      console.error('Failed to load sales:', err);
      setFailed(true);
    });
  }, []);

  const filtered = useMemo(
    () => (invoices ?? []).filter(i => mode === 'all' || (i.billingMode ?? 'wholesale') === mode),
    [invoices, mode]
  );
  const summary = useMemo(() => summariseSales(filtered), [filtered]);

  // Figures behind the overview cards and category shares
  const overview = useMemo(() => {
    const between = (from: number, to: number) =>
      summarisePeriod(filtered, { from: daysAgo(from), to: daysAgo(to) });
    const last30 = between(29, 0);
    const categoryOf = new Map(products.map(p => [p.id, p.category]));
    const categories = new Map<string, number>();
    for (const inv of last30.invoices) {
      for (const item of inv.items) {
        const name = categoryOf.get(item.id) || 'Uncategorised';
        categories.set(name, (categories.get(name) ?? 0) + item.amount);
      }
    }
    return {
      last30,
      categories: Array.from(categories, ([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount),
      week: between(6, 0),
      yesterday: between(1, 1).total,
      previousWeek: between(13, 7).total,
      previousMonth: between(59, 30).total
    };
  }, [filtered, products]);

  if (failed) return <p className="p-6 text-center text-sm text-red-700">Could not load the sales records.</p>;
  if (!invoices) return <p className="p-6 text-center text-sm text-gray-500">Loading sales...</p>;

  const hasSales = summary.method !== 'none';

  // Exports what is on screen: the chosen period, or the last 30 days on the overview
  const exportReport = async (format: 'pdf' | 'excel') => {
    const period = view === 'overview' ? { from: daysAgo(29), to: daysAgo(0) } : chosenPeriod;
    if (!period) {
      alert('Choose a valid period first.');
      return;
    }
    const label = (d: Date) => d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const kind = mode === 'all' ? 'All' : mode === 'retail' ? 'Retail' : 'Wholesale';
    const report = {
      shopName,
      title: `${kind} sales: ${label(period.from)} to ${label(period.to)}`,
      summary: summarisePeriod(filtered, period)
    };
    try {
      if (format === 'pdf') exportSalesPdf(report);
      else await exportSalesExcel(report);
    } catch (err) {
      console.error('Failed to export the sales report:', err);
      alert('Could not create the report.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-4 py-3 sm:py-5 pb-20 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-orange-600" />
            <span>Sales Dashboard</span>
          </h2>
          <p className="text-xs text-gray-500">Sales totals, forecasting and product demand</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className={segment}>
            {(['all', 'wholesale', 'retail'] as const).map(m => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize ${
                  mode === m ? 'bg-orange-600 text-white' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {m === 'all' ? 'All Sales' : m}
              </button>
            ))}
          </div>
          <div className={segment}>
            {VIEWS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => setView(key)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                  view === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Menu
            label="Export PDF or Excel"
            buttonClass={headerButton}
            button={<><Download className="w-3.5 h-3.5" /> Export PDF/Excel</>}
            items={[
              { label: 'PDF report', icon: <FileText className="w-3.5 h-3.5" />, onSelect: () => exportReport('pdf') },
              { label: 'Excel report', icon: <Download className="w-3.5 h-3.5" />, onSelect: () => exportReport('excel') }
            ]}
          />
          <button type="button" onClick={onNewInvoice} className={headerButton}>
            <Plus className="w-3.5 h-3.5" /> Generate Invoice
          </button>
        </div>
      </div>

      {view !== 'overview' ? (
        <PeriodReport key={view} kind={view} invoices={filtered} onPeriodChange={onPeriodChange} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              highlight
              label="Today's Sales"
              value={rupees(summary.today.amount)}
              note={`${billCount(summary.today.bills)} generated`}
              badge={change(summary.today.amount, overview.yesterday, 'yesterday', 'None yesterday')}
              trend={overview.week.buckets.map(d => d.amount)}
            />
            <StatTile
              label="Last 7 Days"
              value={rupees(summary.last7)}
              note={`Including today • ${billCount(overview.week.invoices.length)}`}
              badge={change(summary.last7, overview.previousWeek, 'last week', 'No earlier week')}
              trend={overview.last30.buckets.slice(-14).map(d => d.amount)}
            />
            <StatTile
              label="Last 30 Days"
              value={rupees(summary.last30)}
              note={`${billCount(summary.bills30)} recorded`}
              badge={change(summary.last30, overview.previousMonth, 'prior 30 days', 'No earlier data')}
            />
            <StatTile
              label={`Next ${FORECAST_DAYS} Days (est.)`}
              value={hasSales ? rupees(summary.forecastTotal) : '—'}
              note={PREDICTION_BASIS[summary.method]}
              badge={hasSales ? {
                text: `~${rupees(summary.forecastTotal / FORECAST_DAYS)}/day`,
                tone: 'orange',
                icon: <Clock className="w-3 h-3" />
              } : undefined}
            />
          </div>

          {!hasSales ? (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-sm text-gray-500">
              Generate bills from the Billing screen to see sales and predictions here.
            </div>
          ) : (
            <>
              <SalesChart
                title="Daily Sales & Prediction"
                subtitle={`${METHOD_NOTES[summary.method](summary.basisDays)} Festival rushes like Deepavali are not predicted.`}
                history={summary.history}
                forecast={summary.forecast}
              />
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
                <TopProducts
                  title="Top Products (Last 30 Days)"
                  products={summary.topProducts}
                  showExpected
                  action={{ label: `View All ${products.length} Products`, onClick: onViewProducts }}
                />
                <CategoryBreakdown categories={overview.categories} topProduct={summary.topProducts[0]} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
