import React, { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import { ArrowLeft, ChevronDown, ChevronUp, Eye, MapPin, Phone, Search, Share2, Users } from 'lucide-react';
import { InvoiceData } from '../types/invoice';
import { BusinessSettings } from '../types/business';
import { getAllInvoices } from '../db/index';
import { generateInvoicePDF } from '../utils/pdfGenerator';
import { billDate } from '../utils/salesAnalytics';
import { openWhatsAppChat } from '../utils/share';
import { customerKey } from '../utils/customers';
import { balanceDue, paymentState } from '../utils/payments';

interface CustomersScreenProps {
  billingMode: 'wholesale' | 'retail'; // only this type of order is shown
  businessSettings: BusinessSettings;
  onOpenPreview: (pdf: jsPDF, invoice: InvoiceData) => void;
  initialCustomer?: string | null; // opened by clicking a name in History
  onBack?: () => void;
}

interface Customer {
  key: string;
  name: string;
  mobile: string;
  city: string;
  address: string;
  gstin: string;
  orders: InvoiceData[]; // newest first
  total: number;
  unpaid: number;
}

const money = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const orderCount = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;
const card = 'bg-white border border-gray-200 rounded-xl shadow-sm';

/** Groups bills by customer, see customerKey */
function groupCustomers(invoices: InvoiceData[]): Customer[] {
  const newestFirst = [...invoices].sort(
    (a, b) => (billDate(b)?.getTime() ?? 0) - (billDate(a)?.getTime() ?? 0) || b.invoiceNumber - a.invoiceNumber
  );
  const customers = new Map<string, Customer>();
  for (const inv of newestFirst) {
    const c = inv.customer;
    const key = customerKey(c);
    if (!key) continue; // walk-in sales cannot be told apart

    const found = customers.get(key) ?? {
      key, name: '', mobile: '', city: '', address: '', gstin: '', orders: [], total: 0, unpaid: 0
    };
    // The newest order that has a value wins
    found.name ||= c.name?.trim() ?? '';
    found.mobile ||= c.mobile?.trim() ?? '';
    found.city ||= c.city?.trim() ?? '';
    found.address ||= [c.addressLine1, c.addressLine2].filter(Boolean).join(', ');
    found.gstin ||= c.gstin?.trim() ?? '';
    found.orders.push(inv);
    const amount = inv.totals?.netAmount || 0;
    found.total += amount;
    found.unpaid += balanceDue(inv);
    customers.set(key, found);
  }
  return Array.from(customers.values()); // most recent buyer first
}

export const CustomersScreen: React.FC<CustomersScreenProps> = ({
  billingMode, businessSettings, onOpenPreview, initialCustomer = null, onBack
}) => {
  const [invoices, setInvoices] = useState<InvoiceData[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(initialCustomer);
  const [openOrder, setOpenOrder] = useState<number | null>(null);

  useEffect(() => {
    getAllInvoices()
      .then(all => {
        const mine = all.filter(i => (i.billingMode ?? 'wholesale') === billingMode);
        setInvoices(mine);
        if (initialCustomer) {
          const latest = groupCustomers(mine).find(c => c.key === initialCustomer)?.orders[0];
          setOpenOrder(latest?.invoiceNumber ?? null);
        }
      })
      .catch(err => {
        console.error('Failed to load customers:', err);
        setFailed(true);
      });
  }, [billingMode, initialCustomer]);

  const customers = useMemo(() => groupCustomers(invoices ?? []), [invoices]);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? customers.filter(c => [c.name, c.mobile, c.city].some(v => v.toLowerCase().includes(q)))
      : customers;
  }, [customers, query]);
  const selected = customers.find(c => c.key === selectedKey) ?? null;

  const select = (key: string) => {
    setSelectedKey(key);
    // Show the latest order straight away
    setOpenOrder(customers.find(c => c.key === key)?.orders[0]?.invoiceNumber ?? null);
  };

  if (failed) return <p className="p-6 text-center text-sm text-red-700">Could not load the customer records.</p>;
  if (!invoices) return <p className="p-6 text-center text-sm text-gray-500">Loading customers...</p>;

  const modeName = billingMode === 'retail' ? 'Retail' : 'Wholesale';

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-4 py-3 sm:py-5 pb-20">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="mb-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-sm font-semibold text-gray-800 hover:bg-gray-50"
        >
          <ArrowLeft className="w-4 h-4" /> Back to History
        </button>
      )}
      <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
        <Users className="w-6 h-6 text-orange-600" />
        {modeName} Customers
      </h2>
      <p className="text-xs sm:text-sm text-gray-500 mb-4">Click a customer to see their previous orders</p>

      {customers.length === 0 ? (
        <p className={`${card} p-10 text-center text-sm text-gray-500`}>
          No customers yet. Enter a name or mobile number on a {billingMode} bill and they will appear here.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(260px,1fr)_minmax(0,2fr)] gap-4 items-start">
          <div className={`${card} p-3`}>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search customers"
                placeholder="Search name, mobile or city"
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:border-orange-500"
              />
            </div>
            <ul className="max-h-[65vh] overflow-y-auto space-y-1">
              {matches.length === 0 && <li className="p-3 text-sm text-gray-500">No matching customer</li>}
              {matches.map(c => (
                <li key={c.key}>
                  <button
                    type="button"
                    data-testid="customer"
                    aria-current={c.key === selectedKey}
                    onClick={() => select(c.key)}
                    className={`w-full text-left rounded-lg border px-3 py-2.5 ${
                      c.key === selectedKey ? 'border-orange-500 bg-orange-50' : 'border-transparent hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="text-sm font-semibold text-gray-900 truncate">{c.name || c.mobile}</span>
                      <span className="text-sm font-bold text-gray-900 whitespace-nowrap">{money(c.total)}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-xs text-gray-500">
                      <span className="truncate">{[c.mobile, c.city].filter(Boolean).join(' • ')}</span>
                      <span className="whitespace-nowrap">{orderCount(c.orders.length)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {!selected ? (
            <p className={`${card} p-10 text-center text-sm text-gray-500`}>
              Choose a customer to see their order details.
            </p>
          ) : (
            <div className="space-y-3 min-w-0">
              <div className={`${card} p-4`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{selected.name || selected.mobile}</h3>
                    <div className="mt-1 space-y-0.5 text-sm text-gray-600">
                      {selected.mobile && <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" />{selected.mobile}</div>}
                      {(selected.address || selected.city) && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          {[selected.address, selected.city].filter(Boolean).join(', ')}
                        </div>
                      )}
                      {selected.gstin && <div>GSTIN: {selected.gstin}</div>}
                    </div>
                  </div>
                  {selected.mobile && (
                    <button
                      type="button"
                      onClick={() => openWhatsAppChat(selected.mobile, `Hello ${selected.name || 'Sir/Madam'}, greetings from ${businessSettings.shopName}!`)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-green-300 bg-green-50 text-green-800 text-xs font-semibold hover:bg-green-100"
                    >
                      <Share2 className="w-3.5 h-3.5" /> WhatsApp
                    </button>
                  )}
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    ['Orders', String(selected.orders.length)],
                    ['Total purchases', money(selected.total)],
                    ['Pending payment', money(selected.unpaid)]
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-gray-50 border border-gray-200 py-2">
                      <dt className="text-xs text-gray-500">{label}</dt>
                      <dd className="text-base font-bold text-gray-900">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {selected.orders.map(order => {
                const open = openOrder === order.invoiceNumber;
                const paid = order.paymentStatus === 'paid';
                return (
                  <div key={order.invoiceNumber} data-testid="order" className={`${card} overflow-hidden`}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenOrder(open ? null : order.invoiceNumber)}
                      className="w-full flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-gray-50"
                    >
                      <span className="font-bold text-gray-900">#{String(order.invoiceNumber).padStart(3, '0')}</span>
                      <span className="text-sm text-gray-600">{order.invoiceDate}</span>
                      <span className="text-sm text-gray-600">{order.items.length} {order.items.length === 1 ? 'item' : 'items'}</span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                        paid ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}>
                        {paid ? 'PAID' : paymentState(order) === 'partial' ? `DUE ${money(balanceDue(order))}` : 'UNPAID'}
                      </span>
                      <span className="ml-auto font-bold text-gray-900">{money(order.totals?.netAmount || 0)}</span>
                      {open ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                    </button>

                    {open && (
                      <div className="border-t border-gray-200 px-4 py-3">
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead className="text-xs text-gray-500 text-left">
                              <tr>
                                <th className="py-1.5 pr-3">Product</th>
                                {billingMode === 'wholesale' && <th className="py-1.5 pr-3 text-right">Cases</th>}
                                <th className="py-1.5 pr-3 text-right">Qty</th>
                                <th className="py-1.5 pr-3">Per</th>
                                <th className="py-1.5 pr-3 text-right">Rate</th>
                                <th className="py-1.5 text-right">Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 tabular-nums">
                              {order.items.map((item, i) => (
                                <tr key={`${item.id}_${i}`}>
                                  <td className="py-1.5 pr-3 text-gray-900">{item.productName}</td>
                                  {billingMode === 'wholesale' && <td className="py-1.5 pr-3 text-right">{item.noOfCases ?? '—'}</td>}
                                  <td className="py-1.5 pr-3 text-right">{item.quantity}</td>
                                  <td className="py-1.5 pr-3 text-gray-600">
                                    {item.ratePerCase && item.perCase ? `${item.perCase} ${item.per.replace(/^1\s+/, '')}` : item.per}
                                  </td>
                                  <td className="py-1.5 pr-3 text-right">{money(item.rate)}</td>
                                  <td className="py-1.5 text-right font-semibold text-gray-900">{money(item.amount)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="mt-2 pt-2 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="text-gray-600">
                            Goods {money(order.totals?.goodsValue || 0)}
                            {order.totals?.discountAmount > 0 && ` • Discount -${money(order.totals.discountAmount)}`}
                            {order.totals?.packingAmount > 0 && ` • Packing ${money(order.totals.packingAmount)}`}
                            {order.totals?.totalTax > 0 && ` • Tax ${money(order.totals.totalTax)}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenPreview(generateInvoicePDF(order, businessSettings), order)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-orange-300 bg-orange-50 text-orange-800 text-xs font-semibold hover:bg-orange-100"
                          >
                            <Eye className="w-3.5 h-3.5" /> View Bill
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
