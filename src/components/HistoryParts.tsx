import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileText,
  Folder,
  MapPin,
  MoreHorizontal,
  Phone,
  Share2,
  Trash2,
  Undo2
} from 'lucide-react';
import { InvoiceData } from '../types/invoice';
import { amountPaid, balanceDue, paymentState } from '../utils/payments';

/** A button that opens a small list of actions; closes on outside click or Escape */
export const Menu: React.FC<{
  label: string;
  button: React.ReactNode;
  buttonClass: string;
  openUp?: boolean;
  items: { label: string; icon: React.ReactNode; danger?: boolean; onSelect: () => void }[];
}> = ({ label, button, buttonClass, openUp, items }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(o => !o)} className={buttonClass}>
        {button}
      </button>
      {open && (
        <div className={`absolute right-0 z-20 min-w-48 bg-white border border-gray-200 rounded-lg shadow-lg py-1 ${openUp ? 'bottom-full mb-1' : 'top-full mt-1'}`}>
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              onClick={() => { setOpen(false); item.onSelect(); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-left hover:bg-gray-50 ${item.danger ? 'text-red-600' : 'text-gray-700'}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const ExportMenu: React.FC<{
  onInvoices: () => void;
  onCustomers: () => void;
  buttonClass: string;
  openUp?: boolean;
}> = ({ onInvoices, onCustomers, buttonClass, openUp }) => (
  <Menu
    label="Export Report"
    openUp={openUp}
    buttonClass={buttonClass}
    button={<><Download className="w-4 h-4" /> Export Report <ChevronDown className="w-3.5 h-3.5" /></>}
    items={[
      { label: 'Invoices (Excel)', icon: <FileText className="w-3.5 h-3.5" />, onSelect: onInvoices },
      { label: 'Customer details (Excel)', icon: <Download className="w-3.5 h-3.5" />, onSelect: onCustomers }
    ]}
  />
);

const TONES = {
  orange: { card: 'bg-orange-50/70 border-orange-200', text: 'text-orange-700', badge: 'bg-orange-100 border-orange-200 text-orange-800' },
  green: { card: 'bg-emerald-50/70 border-emerald-200', text: 'text-emerald-700', badge: 'bg-emerald-100 border-emerald-200 text-emerald-800' },
  amber: { card: 'bg-amber-50/70 border-amber-200', text: 'text-amber-700', badge: 'bg-amber-100 border-amber-200 text-amber-800' },
  blue: { card: 'bg-blue-50/70 border-blue-200', text: 'text-blue-800', badge: 'bg-blue-100 border-blue-200 text-blue-800' }
};

export const MetricCard: React.FC<{
  tone: keyof typeof TONES;
  title: string;
  value: string;
  note: string;
  badge: React.ReactNode;
}> = ({ tone, title, value, note, badge }) => (
  <div className={`border rounded-xl p-3.5 ${TONES[tone].card}`}>
    <div className="flex items-start justify-between gap-2">
      <span className={`text-sm font-semibold ${TONES[tone].text}`}>{title}</span>
      <span className={`flex items-center gap-1 text-[11px] font-semibold border rounded-md px-1.5 py-0.5 ${TONES[tone].badge}`}>{badge}</span>
    </div>
    <div className={`mt-1 text-xl sm:text-2xl font-bold ${TONES[tone].text}`}>{value}</div>
    <div className="mt-0.5 text-xs text-gray-600">{note}</div>
  </div>
);

const outline = 'flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 bg-white hover:bg-gray-50';
const iconButton = 'p-2 border border-gray-200 rounded-lg text-gray-600 bg-white hover:bg-gray-50';

export const InvoiceRow: React.FC<{
  invoice: InvoiceData;
  enteredAt: string; // "DD-MM-YYYY, hh:mm AM" or empty
  onTogglePayment: () => void; // paid -> unpaid, or clear part payments
  onCollect: () => void;
  onView: () => void;
  onShare: () => void;
  onDelete: () => void;
  onOpenCustomer?: () => void; // absent for walk-in sales
}> = ({ invoice, enteredAt, onTogglePayment, onCollect, onView, onShare, onDelete, onOpenCustomer }) => {
  const state = paymentState(invoice);
  const isPaid = state === 'paid';
  const items = `${invoice.items.length} ${invoice.items.length === 1 ? 'item' : 'items'}`;
  const [enteredDate, enteredTime] = enteredAt.split(', ');
  const enteredSameDay = enteredDate === invoice.invoiceDate;

  return (
    <div
      data-testid="invoice-row"
      className="bg-white border border-gray-200 hover:border-orange-300 rounded-xl px-4 py-3 grid grid-cols-2 xl:grid-cols-[8.5rem_6.5rem_minmax(0,1fr)_8rem_auto] items-center gap-x-4 gap-y-2"
    >
      <div>
        <div className="text-base font-bold text-gray-900">#{String(invoice.invoiceNumber).padStart(3, '0')}</div>
        <div className="text-[11px] text-gray-500" title={enteredAt ? `Entered: ${enteredAt}` : undefined}>
          {invoice.invoiceDate}
          {enteredAt && enteredSameDay && ` | ${enteredTime}`}
        </div>
        {enteredAt && !enteredSameDay && <div className="text-[11px] text-gray-500">Entered: {enteredAt}</div>}
      </div>

      <div className="flex flex-col items-start gap-1.5 xl:border-r xl:border-gray-100 xl:self-stretch xl:justify-center">
        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-100">
          {invoice.billingMode || 'wholesale'}
        </span>
        <span
          className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
            isPaid
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : state === 'partial'
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
          {isPaid ? 'PAID' : state === 'partial' ? 'PARTIAL' : 'UNPAID (Pending)'}
        </span>
      </div>

      <div className="min-w-0 col-span-2 xl:col-span-1">
        {onOpenCustomer ? (
          <button
            type="button"
            data-testid="customer-link"
            onClick={onOpenCustomer}
            title="See this customer's previous orders"
            className="max-w-full truncate block text-left text-sm font-semibold text-orange-700 underline underline-offset-2 hover:text-orange-900"
          >
            {invoice.customer.name || invoice.customer.mobile}
          </button>
        ) : (
          <div className="text-sm font-semibold text-gray-900 truncate">Walk-in Customer</div>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-600 mt-0.5">
          {invoice.customer.mobile && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{invoice.customer.mobile}</span>}
          {invoice.customer.city && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{invoice.customer.city}</span>}
          <span className="flex items-center gap-1"><Folder className="w-3 h-3" />{items}</span>
        </div>
      </div>

      <div>
        <div className="text-base font-bold text-gray-900">₹{(invoice.totals?.netAmount || 0).toFixed(2)}</div>
        <div className="text-[11px] text-gray-500 whitespace-nowrap">
          {isPaid ? 'Payment received' : state === 'partial' ? 'Part payment' : 'Payment pending'}
        </div>
      </div>

      <div className="flex flex-wrap xl:flex-nowrap items-center justify-end gap-2 col-span-2 xl:col-span-1 whitespace-nowrap">
        {state === 'partial' && (
          <div className="flex flex-col items-end text-xs font-semibold leading-tight whitespace-nowrap" data-testid="part-amounts">
            <span className="text-emerald-700">Paid ₹{amountPaid(invoice).toFixed(2)}</span>
            <span className="text-amber-700">Remaining ₹{balanceDue(invoice).toFixed(2)}</span>
          </div>
        )}
        {isPaid ? (
          <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" /> Paid
          </span>
        ) : (
          <button type="button" onClick={onCollect} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {state === 'partial' ? `Collect Balance ₹${balanceDue(invoice).toFixed(2)}` : invoice.billingMode === 'retail' ? 'Collect Payment' : 'Collect Payment (Mark Paid)'}
          </button>
        )}
        <button type="button" onClick={onView} className={outline}>
          {isPaid ? <Eye className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
          {isPaid ? 'View PDF' : 'View & Print PDF'}
        </button>
        {invoice.customer.mobile && (
          <button type="button" aria-label="Send WhatsApp message" title="Send WhatsApp message" onClick={onShare} className={iconButton}>
            <Share2 className="w-3.5 h-3.5" />
          </button>
        )}
        <Menu
          label={`More actions for bill ${invoice.invoiceNumber}`}
          buttonClass={iconButton}
          button={<MoreHorizontal className="w-3.5 h-3.5" />}
          items={[
            ...(state !== 'unpaid' ? [{ label: isPaid ? 'Mark as Unpaid' : 'Clear part payments', icon: <Undo2 className="w-3.5 h-3.5" />, onSelect: onTogglePayment }] : []),
            { label: 'Delete invoice', icon: <Trash2 className="w-3.5 h-3.5" />, danger: true, onSelect: onDelete }
          ]}
        />
      </div>
    </div>
  );
};
