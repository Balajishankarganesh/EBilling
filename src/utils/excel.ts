import writeExcelFile, { Cell, SheetData } from 'write-excel-file/browser';
import { InvoiceData } from '../types/invoice';
import { amountPaid, balanceDue, paymentState } from './payments';

export interface CustomerExportRow {
  name: string;
  mobile: string;
  city: string;
  invoices: InvoiceData[]; // newest first
  totalPurchases: number;
  totalPaid: number;
  totalUnpaid: number;
  lastPurchaseDate: string;
}

const text = (value: string): Cell => (value ? { value, type: String } : null);
const count = (value: number): Cell => ({ value, type: Number });
const money = (value: number): Cell => ({ value: Number(value.toFixed(2)), type: Number, format: '#,##0.00' });

const COLUMNS: { header: string; width: number; cell: (c: CustomerExportRow) => Cell }[] = [
  { header: 'Customer Name', width: 26, cell: c => text(c.name) },
  { header: 'Mobile', width: 16, cell: c => text(c.mobile) },
  { header: 'Address Line 1', width: 30, cell: c => text(latest(c, 'addressLine1')) },
  { header: 'Address Line 2', width: 24, cell: c => text(latest(c, 'addressLine2')) },
  { header: 'City', width: 18, cell: c => text(c.city) },
  { header: 'GSTIN', width: 20, cell: c => text(latest(c, 'gstin')) },
  { header: 'Agent Name', width: 18, cell: c => text(latest(c, 'agentName')) },
  { header: 'Total Invoices', width: 15, cell: c => count(c.invoices.length) },
  { header: 'Total Purchases (Rs)', width: 21, cell: c => money(c.totalPurchases) },
  { header: 'Total Paid (Rs)', width: 17, cell: c => money(c.totalPaid) },
  { header: 'Total Unpaid (Rs)', width: 18, cell: c => money(c.totalUnpaid) },
  { header: 'Last Purchase Date', width: 20, cell: c => text(c.lastPurchaseDate) }
];

// Most recent non-empty value of a customer field across their invoices
function latest(c: CustomerExportRow, field: 'addressLine1' | 'addressLine2' | 'gstin' | 'agentName'): string {
  return c.invoices.find(inv => inv.customer[field]?.trim())?.customer[field] ?? '';
}

export async function exportCustomersExcel(customers: CustomerExportRow[]): Promise<void> {
  const data: SheetData = [
    COLUMNS.map(col => ({ value: col.header, fontWeight: 'bold' as const })),
    ...customers.map(c => COLUMNS.map(col => col.cell(c)))
  ];

  await writeExcelFile(data, {
    sheet: 'Customers',
    columns: COLUMNS.map(col => ({ width: col.width })),
    stickyRowsCount: 1
  }).toFile(`Customer_Details_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportInvoicesExcel(invoices: InvoiceData[]): Promise<void> {
  const columns: { header: string; width: number; cell: (i: InvoiceData) => Cell }[] = [
    { header: 'Bill No', width: 10, cell: i => count(i.invoiceNumber) },
    { header: 'Bill Date', width: 14, cell: i => text(i.invoiceDate) },
    { header: 'Type', width: 12, cell: i => text(i.billingMode ?? 'wholesale') },
    { header: 'Customer Name', width: 26, cell: i => text(i.customer.name || 'Walk-in Customer') },
    { header: 'Mobile', width: 16, cell: i => text(i.customer.mobile) },
    { header: 'City', width: 18, cell: i => text(i.customer.city) },
    { header: 'Items', width: 8, cell: i => count(i.items.length) },
    { header: 'Net Amount (Rs)', width: 18, cell: i => money(i.totals?.netAmount || 0) },
    { header: 'Received (Rs)', width: 16, cell: i => money(amountPaid(i)) },
    { header: 'Balance (Rs)', width: 15, cell: i => money(balanceDue(i)) },
    { header: 'Status', width: 10, cell: i => text({ paid: 'Paid', partial: 'Partial', unpaid: 'Unpaid' }[paymentState(i)]) },
    { header: 'Paid Via', width: 12, cell: i => text(i.paymentStatus === 'paid' ? i.paymentMethod ?? '' : '') }
  ];
  const data: SheetData = [
    columns.map(col => ({ value: col.header, fontWeight: 'bold' as const })),
    ...invoices.map(i => columns.map(col => col.cell(i)))
  ];

  await writeExcelFile(data, {
    sheet: 'Invoices',
    columns: columns.map(col => ({ width: col.width })),
    stickyRowsCount: 1
  }).toFile(`Invoices_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
