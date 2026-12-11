import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, List, TrendingUp } from 'lucide-react';
import { DaySales, FORECAST_DAYS, ProductSales } from '../utils/salesAnalytics';

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const shortDate = (d: Date) => d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

const card = 'bg-white border border-gray-200 rounded-xl shadow-sm';

const BADGE_TONES = {
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  orange: 'bg-orange-50 text-orange-800 border-orange-300 border-dashed',
  gray: 'bg-gray-50 text-gray-600 border-gray-200'
};

export interface Badge {
  text: string;
  tone: keyof typeof BADGE_TONES;
  icon?: React.ReactNode;
}

/** A small trend line; the figures it summarises are shown as text beside it */
const Sparkline: React.FC<{ values: number[] }> = ({ values }) => {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 76 + 2},${26 - (v / max) * 22}`)
    .join(' ');
  return (
    <svg viewBox="0 0 80 28" className="w-20 h-7 flex-shrink-0" aria-hidden="true">
      <polyline points={points} fill="none" stroke="#ea580c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const StatTile: React.FC<{
  label: string;
  value: string;
  note: string;
  badge?: Badge;
  trend?: number[];
  highlight?: boolean;
}> = ({ label, value, note, badge, trend, highlight }) => (
  <div
    data-testid="stat-tile"
    className={`${card} p-3.5 ${highlight ? 'border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white' : ''}`}
  >
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <span className="text-sm font-medium text-gray-800">{label}</span>
      {badge && (
        <span className={`flex items-center gap-1 text-[11px] font-semibold border rounded-md px-1.5 py-0.5 ${BADGE_TONES[badge.tone]}`}>
          {badge.icon}
          {badge.text}
        </span>
      )}
    </div>
    <div className="mt-1 text-xl sm:text-2xl font-bold text-gray-900">{value}</div>
    <div className="mt-0.5 flex items-end justify-between gap-2">
      <span className="text-xs text-gray-500">{note}</span>
      {trend && <Sparkline values={trend} />}
    </div>
  </div>
);

// Rounds the axis maximum up to 1, 2, 2.5, 5 or 10 times a power of ten
const niceMax = (value: number) => {
  if (value <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].map(m => m * power).find(m => m >= value)!;
};

export const SalesChart: React.FC<{
  title: string;
  subtitle?: string;
  history: DaySales[];
  forecast?: DaySales[];
  unit?: 'day' | 'month';
}> = ({ title, subtitle, history, forecast = [], unit = 'day' }) => {
  const label = (d: Date) =>
    unit === 'day' ? shortDate(d) : d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  const fullLabel = (d: Date) =>
    d.toLocaleDateString('en-IN', unit === 'day'
      ? { day: '2-digit', month: 'short', year: 'numeric' }
      : { month: 'long', year: 'numeric' });
  const [active, setActive] = useState<number | null>(null);
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [asTable, setAsTable] = useState(false);
  const days = [
    ...history.map(d => ({ ...d, predicted: false })),
    ...forecast.map(d => ({ ...d, predicted: true }))
  ];

  // The drawing uses the real width, so its text stays readable on a phone
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    observer.observe(frame);
    return () => observer.disconnect();
  }, [asTable]);
  const height = 230;
  const pad = { left: 64, right: 8, top: 10, bottom: 26 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(...days.map(d => d.amount), 0));
  // Never fewer than 13 slots, so a short history does not produce giant bars
  const slot = plotW / Math.max(days.length, 13);
  const barW = Math.max(1, Math.min(48, slot * 0.65));
  const base = pad.top + plotH;
  const centerX = (i: number) => pad.left + i * slot + slot / 2;
  const y = (v: number) => base - (v / max) * plotH;
  // About one date label for every 56px, so they never run into each other
  const labelEvery = Math.ceil(days.length / Math.max(1, Math.floor(plotW / 56)));

  // Bar with a rounded top, square on the baseline
  const barPath = (x: number, value: number) => {
    const top = y(value);
    const r = Math.min(4, barW / 2, base - top);
    return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + barW - r}` +
      `Q${x + barW},${top} ${x + barW},${top + r}V${base}Z`;
  };
  const linePoints = (from: number, to: number) =>
    days.slice(from, to).map((d, i) => `${centerX(from + i)},${y(d.amount)}`).join(' ');

  const shown = active === null ? null : days[active];

  return (
    <section className={`${card} p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Chart view"
            value={chartType}
            onChange={e => setChartType(e.target.value as 'bar' | 'line')}
            disabled={asTable}
            className="px-2 py-1 text-xs font-semibold border border-gray-200 rounded-lg bg-white disabled:opacity-40"
          >
            <option value="bar">View: Bar Chart</option>
            <option value="line">View: Line Chart</option>
          </select>
          {!asTable && <span className="text-xs text-gray-500 hidden md:inline">Point at the chart for details</span>}
          <button
            type="button"
            aria-pressed={asTable}
            onClick={() => setAsTable(t => !t)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            <List className="w-3.5 h-3.5" />
            {asTable ? 'Show as Chart' : 'Show as Table'}
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-gray-700">
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-orange-600" />Actual Sales</span>
        {forecast.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full border border-orange-600 bg-orange-50" />
            Predicted Next {FORECAST_DAYS} Days (dashed outline)
          </span>
        )}
      </div>

      {asTable ? (
        <div className="max-h-64 overflow-y-auto mt-3">
          <table className="w-full text-xs">
            <thead className="text-gray-500 text-left">
              <tr><th className="py-1">{unit === 'day' ? 'Date' : 'Month'}</th><th className="py-1">Type</th><th className="py-1 text-right">Sales</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 tabular-nums">
              {days.map(d => (
                <tr key={d.date.getTime()}>
                  <td className="py-1">{fullLabel(d.date)}</td>
                  <td className="py-1">{d.predicted ? 'Predicted' : 'Actual'}</td>
                  <td className="py-1 text-right">{rupees(d.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-1">
          <div className="relative" ref={frameRef}>
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full block" role="img" aria-label="Sales chart">
              {[0, 0.25, 0.5, 0.75, 1].map(f => (
                <g key={f}>
                  <line x1={pad.left} x2={width - pad.right} y1={y(max * f)} y2={y(max * f)} stroke={f === 0 ? '#d1d5db' : '#f3f4f6'} />
                  <text x={pad.left - 8} y={y(max * f) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{rupees(max * f)}</text>
                </g>
              ))}
              {shown && <line x1={centerX(active!)} x2={centerX(active!)} y1={pad.top} y2={base} stroke="#9ca3af" />}
              {chartType === 'line' && (
                <>
                  <polyline points={linePoints(0, history.length)} fill="none" stroke="#ea580c" strokeWidth="2" />
                  {forecast.length > 0 && (
                    <polyline points={linePoints(history.length - 1, days.length)} fill="none" stroke="#ea580c" strokeWidth="2" strokeDasharray="5 4" />
                  )}
                </>
              )}
              {days.map((d, i) => (
                <g key={d.date.getTime()}>
                  {chartType === 'bar' && d.amount > 0 && (
                    <path
                      d={barPath(centerX(i) - barW / 2, d.amount)}
                      fill={d.predicted ? '#fff1e2' : '#ea580c'}
                      stroke={d.predicted ? '#ea580c' : 'none'}
                      strokeDasharray={d.predicted ? '4 3' : undefined}
                    />
                  )}
                  {chartType === 'line' && days.length <= 62 && (
                    <circle cx={centerX(i)} cy={y(d.amount)} r="4" fill={d.predicted ? '#fff' : '#ea580c'} stroke="#ea580c" strokeWidth="1.5" />
                  )}
                  {i % labelEvery === 0 && (
                    <text x={centerX(i)} y={height - 8} textAnchor="middle" fontSize="11" fill="#6b7280">{label(d.date)}</text>
                  )}
                  {/* Full-height hit area, larger than the mark itself */}
                  <rect
                    data-testid="chart-slot"
                    x={pad.left + i * slot} y={pad.top} width={slot} height={plotH}
                    fill="transparent"
                    tabIndex={0}
                    aria-label={`${fullLabel(d.date)}: ${rupees(d.amount)}${d.predicted ? ' predicted' : ''}`}
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                  />
                </g>
              ))}
            </svg>
            {shown && (
              <div
                role="tooltip"
                className="pointer-events-none absolute top-4 z-10 bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2 text-xs whitespace-nowrap"
                style={
                  // Open towards the side with more room
                  centerX(active!) < width / 2
                    ? { left: `calc(${(centerX(active!) / width) * 100}% + 8px)` }
                    : { right: `calc(${100 - (centerX(active!) / width) * 100}% + 8px)` }
                }
              >
                <div className="font-semibold text-gray-900">{fullLabel(shown.date)}</div>
                <div className="text-gray-700">
                  <span className="text-orange-700">{shown.predicted ? 'Predicted' : 'Actual Sales'}:</span>{' '}
                  <span className="font-semibold">{rupees(shown.amount)}</span>
                </div>
                {!shown.predicted && <div className="text-gray-500">{shown.bills} {shown.bills === 1 ? 'Bill' : 'Bills'}</div>}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export const TopProducts: React.FC<{
  title: string;
  products: ProductSales[];
  showExpected?: boolean;
  action?: { label: string; onClick: () => void };
}> = ({ title, products, showExpected, action }) => {
  const topAmount = products[0]?.amount || 1;
  return (
    <section className={`${card} p-4 min-w-0`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          {showExpected && (
            <p className="text-xs text-gray-500">Expected quantity assumes each product keeps selling at its average daily rate</p>
          )}
        </div>
        {action && (
          <button type="button" onClick={action.onClick} className="flex items-center gap-1 text-xs font-semibold text-orange-700 hover:text-orange-800">
            {action.label} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {products.length === 0 ? (
        <p className="mt-3 text-xs text-gray-500">No products sold in this period.</p>
      ) : (
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-xs">
            <thead className="text-gray-500 text-left">
              <tr>
                <th className="py-2 pr-3 font-medium">Product</th>
                <th className="w-2/5" aria-hidden="true" />
                <th className="py-1 pl-3 font-medium text-right">Sales</th>
                <th className="py-1 pl-3 font-medium text-right">Sold</th>
                {showExpected && <th className="py-1 pl-3 font-medium text-right" title={`Next ${FORECAST_DAYS} days`}>Expected</th>}
              </tr>
            </thead>
            <tbody className="tabular-nums text-gray-900">
              {products.map(p => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3">{p.name} ({p.unit})</td>
                  <td>
                    <div className="min-w-20 h-1.5 rounded-full bg-gray-100">
                      <div className="h-1.5 rounded-full bg-orange-600" style={{ width: `${(p.amount / topAmount) * 100}%` }} />
                    </div>
                  </td>
                  <td className="py-1 pl-3 text-right">{rupees(p.amount)}</td>
                  <td className="py-1 pl-3 text-right">{p.quantity}</td>
                  {showExpected && <td className="py-1 pl-3 text-right">{p.expectedQuantity}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

// One hue from dark to light, by share; "Others" is neutral
const SHARE_COLOURS = ['#c2410c', '#f97316', '#fdba74'];
const OTHER_COLOUR = '#d1d5db';

export const CategoryBreakdown: React.FC<{
  categories: { name: string; amount: number }[]; // largest first
  topProduct?: ProductSales;
}> = ({ categories, topProduct }) => {
  const total = categories.reduce((sum, c) => sum + c.amount, 0);
  const rest = categories.slice(3).reduce((sum, c) => sum + c.amount, 0);
  const slices = [
    ...categories.slice(0, 3).map((c, i) => ({ ...c, colour: SHARE_COLOURS[i] })),
    ...(rest > 0 ? [{ name: 'Other categories', amount: rest, colour: OTHER_COLOUR }] : [])
  ];

  let offset = 0;
  return (
    <section className={`${card} p-4 min-w-0 flex flex-col`}>
      <h3 className="text-sm font-semibold text-gray-900">Sales Breakdown &amp; Category Demand</h3>
      {total <= 0 ? (
        <p className="mt-3 text-xs text-gray-500">No products sold in this period.</p>
      ) : (
        <>
          <div className="flex-1 flex flex-col items-center justify-center gap-6 py-4">
            <svg viewBox="0 0 42 42" className="w-44 h-44 flex-shrink-0 -rotate-90" aria-hidden="true">
              {slices.map(s => {
                const share = (s.amount / total) * 100;
                // A 1-unit gap separates neighbouring slices
                const dash = Math.max(0, share - (slices.length > 1 ? 1 : 0));
                const circle = (
                  <circle
                    key={s.name} cx="21" cy="21" r="15.9155" fill="none" stroke={s.colour} strokeWidth="9"
                    strokeDasharray={`${dash} ${100 - dash}`} strokeDashoffset={-offset}
                  />
                );
                offset += share;
                return circle;
              })}
            </svg>
            <ul className="w-full space-y-4">
              {slices.map(s => {
                const share = Math.round((s.amount / total) * 100);
                return (
                  <li key={s.name} title={rupees(s.amount)}>
                    <div className="flex justify-between gap-2 mb-1 text-sm text-gray-800">
                      <span className="truncate">{s.name}</span>
                      <span className="font-semibold">{share}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-gray-100">
                      <div className="h-2.5 rounded-full" style={{ width: `${share}%`, background: s.colour }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          {topProduct && (
            <p className="mt-4 flex items-center gap-2 text-xs text-gray-800 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
              <TrendingUp className="w-3.5 h-3.5 flex-shrink-0" />
              Top performing: {topProduct.name} ({rupees(topProduct.amount)})
            </p>
          )}
        </>
      )}
    </section>
  );
};
