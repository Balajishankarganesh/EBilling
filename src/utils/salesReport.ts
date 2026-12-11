import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import writeExcelFile, { Cell, SheetData } from 'write-excel-file/browser';
import { PeriodSummary } from './salesAnalytics';

export interface SalesReport {
  shopName: string;
  title: string; // e.g. "Wholesale sales: 01 Dec 2026 to 07 Dec 2026"
  summary: PeriodSummary;
}

const dateLabel = (d: Date, unit: PeriodSummary['bucketUnit']) =>
  d.toLocaleDateString('en-IN', unit === 'day'
    ? { day: '2-digit', month: 'short', year: 'numeric' }
    : { month: 'short', year: 'numeric' });

const fileName = (extension: string) => `Sales_Report_${new Date().toISOString().slice(0, 10)}.${extension}`;

const totalsRows = ({ summary }: SalesReport): [string, number][] => [
  ['Total sales (Rs)', summary.total],
  ['Paid (Rs)', summary.paid],
  ['Unpaid (Rs)', summary.unpaid],
  ['Bills', summary.invoices.length]
];

export function exportSalesPdf(report: SalesReport): void {
  const { summary } = report;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(report.shopName, 14, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(report.title, 14, 23);

  const options = { styles: { fontSize: 9 }, headStyles: { fillColor: [234, 88, 12] as [number, number, number] } };
  autoTable(doc, { ...options, startY: 28, head: [['Summary', 'Value']], body: totalsRows(report).map(([k, v]) => [k, v.toFixed(k === 'Bills' ? 0 : 2)]) });
  autoTable(doc, {
    ...options,
    head: [[summary.bucketUnit === 'day' ? 'Date' : 'Month', 'Bills', 'Sales (Rs)']],
    body: summary.buckets.filter(b => b.bills > 0).map(b => [dateLabel(b.date, summary.bucketUnit), b.bills, b.amount.toFixed(2)])
  });
  autoTable(doc, {
    ...options,
    head: [['Top products', 'Unit', 'Sold', 'Sales (Rs)']],
    body: summary.topProducts.map(p => [p.name, p.unit, p.quantity, p.amount.toFixed(2)])
  });
  doc.save(fileName('pdf'));
}

export async function exportSalesExcel(report: SalesReport): Promise<void> {
  const { summary } = report;
  const bold = (value: string): Cell => ({ value, fontWeight: 'bold' });
  const num = (value: number): Cell => ({ value: Number(value.toFixed(2)), type: Number });
  const text = (value: string): Cell => ({ value, type: String });

  const overview: SheetData = [
    [bold(report.shopName)],
    [text(report.title)],
    [],
    ...totalsRows(report).map(([k, v]) => [text(k), num(v)])
  ];
  const daily: SheetData = [
    [bold(summary.bucketUnit === 'day' ? 'Date' : 'Month'), bold('Bills'), bold('Sales (Rs)')],
    ...summary.buckets.map(b => [text(dateLabel(b.date, summary.bucketUnit)), num(b.bills), num(b.amount)])
  ];
  const products: SheetData = [
    [bold('Product'), bold('Unit'), bold('Sold'), bold('Sales (Rs)')],
    ...summary.topProducts.map(p => [text(p.name), text(p.unit), num(p.quantity), num(p.amount)])
  ];

  await writeExcelFile([
    { data: overview, sheet: 'Summary', columns: [{ width: 28 }, { width: 18 }] },
    { data: daily, sheet: 'Sales', columns: [{ width: 18 }, { width: 10 }, { width: 16 }] },
    { data: products, sheet: 'Top products', columns: [{ width: 40 }, { width: 12 }, { width: 10 }, { width: 16 }] }
  ]).toFile(fileName('xlsx'));
}
