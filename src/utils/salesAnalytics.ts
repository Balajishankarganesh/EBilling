import { InvoiceData } from '../types/invoice';
import { amountPaid } from './payments';

export const FORECAST_DAYS = 7;
const HISTORY_DAYS = 30;
const TREND_WINDOW = 28;
const DAY_MS = 86_400_000;

export interface DaySales {
  date: Date; // for monthly figures, the first day shown of that month
  amount: number;
  bills: number;
}

export interface ProductSales {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  amount: number;
  expectedQuantity: number; // next FORECAST_DAYS days
}

export interface SalesSummary {
  today: DaySales;
  last7: number;
  last30: number;
  bills30: number;
  history: DaySales[]; // oldest first, ending today; days without sales included
  forecast: DaySales[]; // empty when there are no sales
  forecastTotal: number;
  /** Number of days the forecast is based on, and how it was worked out */
  basisDays: number;
  method: 'trend' | 'average' | 'early' | 'none';
  topProducts: ProductSales[];
}

// Whole days since the epoch, independent of time zone and daylight saving
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
const dateOfDay = (n: number) => {
  const utc = new Date(n * DAY_MS);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
};

/** Bill date (DD-MM-YYYY or YYYY-MM-DD), falling back to when the bill was saved */
function billDay(inv: InvoiceData): number | null {
  const text = (inv.invoiceDate || '').trim();
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(text);
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text);
  const parts = dmy ? [+dmy[3], +dmy[2], +dmy[1]] : ymd ? [+ymd[1], +ymd[2], +ymd[3]] : null;
  const date = parts
    ? new Date(parts[0], parts[1] - 1, parts[2])
    : inv.createdAt ? new Date(inv.createdAt) : null;
  return date && !Number.isNaN(date.getTime()) ? dayNumber(date) : null;
}

/** The bill date as a calendar date, or null if it cannot be read */
export function billDate(inv: InvoiceData): Date | null {
  const day = billDay(inv);
  return day === null ? null : dateOfDay(day);
}

/** Least-squares straight line through evenly spaced daily values */
function fitLine(values: number[]): (x: number) => number {
  const n = values.length;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let top = 0;
  let bottom = 0;
  values.forEach((y, x) => {
    top += (x - meanX) * (y - meanY);
    bottom += (x - meanX) ** 2;
  });
  const slope = bottom ? top / bottom : 0;
  return x => meanY + slope * (x - meanX);
}

const datedBills = (invoices: InvoiceData[], lastDay: number) =>
  invoices
    .map(inv => ({ inv, day: billDay(inv) }))
    .filter((e): e is { inv: InvoiceData; day: number } => e.day !== null && e.day <= lastDay);

/** Ten best sellers by value. expectedQuantity spreads sales over `days` days. */
function rankProducts(invoices: InvoiceData[], days: number): ProductSales[] {
  const products = new Map<string, ProductSales>();
  for (const inv of invoices) {
    for (const item of inv.items) {
      const key = `${item.id}|${item.per}`;
      const p = products.get(key) ?? {
        id: key, name: item.productName, unit: item.per, quantity: 0, amount: 0, expectedQuantity: 0
      };
      p.quantity += item.quantity;
      p.amount += item.amount;
      products.set(key, p);
    }
  }
  return Array.from(products.values())
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10)
    .map(p => ({ ...p, expectedQuantity: Math.ceil((p.quantity / days) * FORECAST_DAYS) }));
}

export function summariseSales(invoices: InvoiceData[], now: Date = new Date()): SalesSummary {
  const todayNo = dayNumber(now);
  const dated = datedBills(invoices, todayNo);

  const byDay = new Map<number, { amount: number; bills: number }>();
  for (const { inv, day } of dated) {
    const total = byDay.get(day) ?? { amount: 0, bills: 0 };
    total.amount += inv.totals?.netAmount || 0;
    total.bills += 1;
    byDay.set(day, total);
  }
  const dayAt = (n: number): DaySales => ({ date: dateOfDay(n), ...(byDay.get(n) ?? { amount: 0, bills: 0 }) });
  const range = (from: number, to: number) =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => dayAt(from + i));
  const sum = (days: DaySales[]) => days.reduce((total, d) => total + d.amount, 0);

  const firstDay = dated.length ? Math.min(...dated.map(e => e.day)) : todayNo;
  const history = range(Math.max(firstDay, todayNo - HISTORY_DAYS + 1), todayNo);
  const window30 = range(todayNo - HISTORY_DAYS + 1, todayNo);

  // Forecast. Today is still in progress, so it only counts while data is very short.
  const completed = range(Math.max(firstDay, todayNo - TREND_WINDOW), todayNo - 1);
  let method: SalesSummary['method'] = 'none';
  let basisDays = 0;
  let predict: (daysAhead: number) => number = () => 0;

  if (dated.length && completed.length < 7) {
    const sample = range(firstDay, todayNo);
    method = 'early';
    basisDays = sample.length;
    const average = sum(sample) / sample.length;
    predict = () => average;
  } else if (dated.length) {
    basisDays = completed.length;
    if (completed.length >= 14) {
      method = 'trend';
      const line = fitLine(completed.map(d => d.amount));
      predict = ahead => Math.max(0, line(completed.length + ahead));
    } else {
      method = 'average';
      const average = sum(completed) / completed.length;
      predict = () => average;
    }
  }

  const forecast: DaySales[] = method === 'none'
    ? []
    : Array.from({ length: FORECAST_DAYS }, (_, i) => ({
        date: dateOfDay(todayNo + i + 1),
        amount: predict(i + 1),
        bills: 0
      }));

  // Best sellers over the last 30 days
  const topProducts = rankProducts(
    dated.filter(e => e.day > todayNo - HISTORY_DAYS).map(e => e.inv),
    history.length
  );

  return {
    today: dayAt(todayNo),
    last7: sum(range(todayNo - 6, todayNo)),
    last30: sum(window30),
    bills30: window30.reduce((total, d) => total + d.bills, 0),
    history,
    forecast,
    forecastTotal: sum(forecast),
    basisDays,
    method,
    topProducts
  };
}

// ------------------------------------------------------------------ Chosen period

export type PeriodKind = 'date' | 'week' | 'month' | 'year' | 'custom';

export interface Period {
  from: Date;
  to: Date; // inclusive
}

/** The calendar day, week (Monday to Sunday), month or year containing `anchor` */
export function calendarPeriod(kind: Exclude<PeriodKind, 'custom'>, anchor: Date): Period {
  const y = anchor.getFullYear();
  const m = anchor.getMonth();
  const d = anchor.getDate();
  if (kind === 'date') return { from: new Date(y, m, d), to: new Date(y, m, d) };
  if (kind === 'week') {
    const monday = d - ((anchor.getDay() + 6) % 7);
    return { from: new Date(y, m, monday), to: new Date(y, m, monday + 6) };
  }
  if (kind === 'month') return { from: new Date(y, m, 1), to: new Date(y, m + 1, 0) };
  return { from: new Date(y, 0, 1), to: new Date(y, 11, 31) };
}

/** Moves an anchor date one day, week, month or year backwards or forwards */
export function shiftAnchor(kind: Exclude<PeriodKind, 'custom'>, anchor: Date, step: 1 | -1): Date {
  const y = anchor.getFullYear();
  const m = anchor.getMonth();
  const d = anchor.getDate();
  if (kind === 'date') return new Date(y, m, d + step);
  if (kind === 'week') return new Date(y, m, d + 7 * step);
  // The 1st avoids skipping a short month (31 Jan + 1 month)
  if (kind === 'month') return new Date(y, m + step, 1);
  return new Date(y + step, 0, 1);
}

/** The period of the same kind just before; custom ranges use the same number of days */
export function previousPeriod(kind: PeriodKind, period: Period): Period {
  if (kind !== 'custom') return calendarPeriod(kind, shiftAnchor(kind, period.from, -1));
  const length = dayNumber(period.to) - dayNumber(period.from) + 1;
  return {
    from: dateOfDay(dayNumber(period.from) - length),
    to: dateOfDay(dayNumber(period.from) - 1)
  };
}

export interface PeriodSummary {
  total: number;
  paid: number;
  unpaid: number;
  invoices: InvoiceData[]; // newest first
  buckets: DaySales[];
  bucketUnit: 'day' | 'month';
  topProducts: ProductSales[];
}

export function summarisePeriod(invoices: InvoiceData[], period: Period): PeriodSummary {
  const from = dayNumber(period.from);
  const to = dayNumber(period.to);
  const inRange = datedBills(invoices, to).filter(e => e.day >= from);

  // Long periods are shown month by month
  const bucketUnit = to - from + 1 > 62 ? 'month' : 'day';
  const keyOf = (n: number) => {
    const date = dateOfDay(n);
    return bucketUnit === 'day' ? String(n) : `${date.getFullYear()}-${date.getMonth()}`;
  };
  const buckets = new Map<string, DaySales>();
  for (let n = from; n <= to; n++) {
    if (!buckets.has(keyOf(n))) buckets.set(keyOf(n), { date: dateOfDay(n), amount: 0, bills: 0 });
  }

  let total = 0;
  let paid = 0;
  for (const { inv, day } of inRange) {
    const amount = inv.totals?.netAmount || 0;
    total += amount;
    paid += amountPaid(inv);
    const bucket = buckets.get(keyOf(day))!;
    bucket.amount += amount;
    bucket.bills += 1;
  }

  const list = inRange
    .sort((a, b) => b.day - a.day || b.inv.invoiceNumber - a.inv.invoiceNumber)
    .map(e => e.inv);

  return {
    total,
    paid,
    unpaid: total - paid,
    invoices: list,
    buckets: Array.from(buckets.values()),
    bucketUnit,
    topProducts: rankProducts(list, to - from + 1)
  };
}
