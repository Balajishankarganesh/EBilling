import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { InvoiceData } from '../types/invoice';
import {
  Period,
  PeriodKind,
  calendarPeriod,
  previousPeriod,
  shiftAnchor,
  summarisePeriod
} from '../utils/salesAnalytics';
import { paymentState } from '../utils/payments';
import { SalesChart, StatTile, TopProducts, rupees } from './DashboardParts';

const pad = (n: number) => String(n).padStart(2, '0');
// Value formats used by <input type="date"> and <input type="month">
const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromInput = (value: string): Date | null => {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
  if (!m || +m[1] < 2000) return null; // ignore a half-typed year
  return new Date(+m[1], +m[2] - 1, m[3] ? +m[3] : 1);
};

const longDate = (d: Date) => d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

function describe(kind: PeriodKind, { from, to }: Period): string {
  if (kind === 'date') return longDate(from);
  if (kind === 'month') return from.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  if (kind === 'year') return String(from.getFullYear());
  return `${longDate(from)} to ${longDate(to)}`;
}

const inputClass = 'px-3 py-1.5 border border-gray-300 rounded-xl text-xs font-bold bg-white focus:border-orange-500';
const arrowClass = 'p-1.5 rounded-xl border border-gray-200 bg-gray-100 hover:bg-gray-200 text-gray-700';

export const PeriodReport: React.FC<{
  kind: PeriodKind;
  invoices: InvoiceData[];
  onPeriodChange: (period: Period | null) => void; // used by the report export
}> = ({ kind, invoices, onPeriodChange }) => {
  const [anchor, setAnchor] = useState(() => new Date());
  const [customFrom, setCustomFrom] = useState(() => toDateInput(calendarPeriod('month', new Date()).from));
  const [customTo, setCustomTo] = useState(() => toDateInput(new Date()));

  const period = useMemo<Period | null>(() => {
    if (kind !== 'custom') return calendarPeriod(kind, anchor);
    const from = fromInput(customFrom);
    const to = fromInput(customTo);
    return from && to && from <= to ? { from, to } : null;
  }, [kind, anchor, customFrom, customTo]);

  useEffect(() => onPeriodChange(period), [period, onPeriodChange]);

  const report = useMemo(() => {
    if (!period) return null;
    return {
      current: summarisePeriod(invoices, period),
      previous: summarisePeriod(invoices, previousPeriod(kind, period))
    };
  }, [invoices, kind, period]);

  const pick = (value: string) => {
    const date = fromInput(value);
    if (date) setAnchor(date);
  };

  const unitName = kind === 'date' ? 'day' : kind;
  const years = useMemo(() => {
    const now = new Date().getFullYear();
    const found = invoices
      .map(i => Number(/\d{4}/.exec(i.invoiceDate || '')?.[0]))
      .filter(y => y >= 2000 && y <= now);
    const first = Math.min(now - 4, ...found);
    return Array.from({ length: now - first + 1 }, (_, i) => now - i);
  }, [invoices]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-2xl p-3 shadow-sm flex flex-wrap items-center gap-2">
        {kind === 'custom' ? (
          <>
            <label className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
              From
              <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} className={inputClass} />
            </label>
            <label className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
              To
              <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} className={inputClass} />
            </label>
          </>
        ) : (
          <>
            <button type="button" className={arrowClass} aria-label={`Previous ${unitName}`} onClick={() => setAnchor(a => shiftAnchor(kind, a, -1))}>
              <ChevronLeft className="w-4 h-4" />
            </button>
            {(kind === 'date' || kind === 'week') && (
              <input
                type="date"
                aria-label={kind === 'week' ? 'Any date in the week' : 'Date'}
                value={toDateInput(anchor)}
                onChange={e => pick(e.target.value)}
                className={inputClass}
              />
            )}
            {kind === 'month' && (
              <input
                type="month"
                aria-label="Month"
                value={toDateInput(anchor).slice(0, 7)}
                onChange={e => pick(e.target.value)}
                className={inputClass}
              />
            )}
            {kind === 'year' && (
              <select
                aria-label="Year"
                value={anchor.getFullYear()}
                onChange={e => setAnchor(new Date(Number(e.target.value), 0, 1))}
                className={inputClass}
              >
                {Array.from(new Set([anchor.getFullYear(), ...years])).sort((a, b) => b - a).map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            )}
            <button type="button" className={arrowClass} aria-label={`Next ${unitName}`} onClick={() => setAnchor(a => shiftAnchor(kind, a, 1))}>
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
        {period && (
          <span className="ml-auto text-sm font-bold text-gray-900" data-testid="period-name">{describe(kind, period)}</span>
        )}
      </div>

      {!report ? (
        <p className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-sm text-gray-500">
          Choose a "From" date that is on or before the "To" date.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label="Total sales"
              value={rupees(report.current.total)}
              note={`Previous ${kind === 'custom' ? 'period' : unitName}: ${rupees(report.previous.total)}`}
            />
            <StatTile
              label="Bills"
              value={String(report.current.invoices.length)}
              note={report.current.invoices.length
                ? `Average ${rupees(report.current.total / report.current.invoices.length)} per bill`
                : 'No bills'}
            />
            <StatTile label="Paid" value={rupees(report.current.paid)} note="Marked as paid" />
            <StatTile label="Unpaid" value={rupees(report.current.unpaid)} note="Payment pending" />
          </div>

          {report.current.invoices.length === 0 ? (
            <p className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
              No sales in this period.
            </p>
          ) : (
            <>
              {kind !== 'date' && (
                <SalesChart
                  title={`Sales by ${report.current.bucketUnit}`}
                  history={report.current.buckets}
                  unit={report.current.bucketUnit}
                />
              )}

              <TopProducts title="Top Products" products={report.current.topProducts} />

              <section className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
                <h3 className="font-bold text-sm text-gray-900 mb-3">Bills in this period</h3>
                <div className="max-h-80 overflow-auto">
                  <table className="w-full text-xs">
                    <thead className="text-gray-500 text-left">
                      <tr>
                        <th className="py-1.5 pr-3">Bill</th>
                        <th className="py-1.5 pr-3">Date</th>
                        <th className="py-1.5 pr-3">Customer</th>
                        <th className="py-1.5 pr-3">Type</th>
                        <th className="py-1.5 pr-3">Status</th>
                        <th className="py-1.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 tabular-nums">
                      {report.current.invoices.map(inv => (
                        <tr key={inv.invoiceNumber}>
                          <td className="py-2 pr-3 font-bold text-gray-900">#{inv.invoiceNumber}</td>
                          <td className="py-2 pr-3 whitespace-nowrap">{inv.invoiceDate}</td>
                          <td className="py-2 pr-3">{inv.customer.name || 'Walk-in Customer'}</td>
                          <td className="py-2 pr-3 capitalize">{inv.billingMode ?? 'wholesale'}</td>
                          <td className="py-2 pr-3"><span className="capitalize">{paymentState(inv)}</span></td>
                          <td className="py-2 text-right font-semibold text-gray-900">{rupees(inv.totals?.netAmount || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
};
