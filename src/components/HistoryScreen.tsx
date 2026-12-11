import React, { useState, useMemo, useEffect } from 'react';
import { InvoiceData } from '../types/invoice';
import { BusinessSettings } from '../types/business';
import { getAllInvoices, updateInvoicePaymentStatus, deleteInvoice } from '../db/index';
import { generateInvoicePDF } from '../utils/pdfGenerator';
import { openWhatsAppChat } from '../utils/share';
import { exportCustomersExcel, exportInvoicesExcel } from '../utils/excel';
import { billDate, calendarPeriod } from '../utils/salesAnalytics';
import { ExportMenu, InvoiceRow, MetricCard } from './HistoryParts';
import { customerKey } from '../utils/customers';
import { amountPaid, balanceDue, paymentState, withPayment } from '../utils/payments';
import { saveInvoice } from '../db/index';
import { PaymentDialog } from './PaymentDialog';
import jsPDF from 'jspdf';
import {
  Search,
  Phone,
  MapPin,
  Eye,
  RefreshCw,
  Share2,
  FileText,
  Users,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Receipt,
  TrendingUp,
  TrendingDown,
  AlertCircle
} from 'lucide-react';

// When the bill was first saved, e.g. "01-12-2026, 05:00 PM"
const formatEntryTime = (iso?: string): string => {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
  const time = `${pad(d.getHours() % 12 || 12)}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
  return `${date}, ${time}`;
};

interface HistoryScreenProps {
  businessSettings: BusinessSettings;
  onOpenPreview: (pdf: jsPDF, invoice: InvoiceData) => void;
  billingMode: 'wholesale' | 'retail'; // only this type of bill is listed
  onOpenCustomer: (key: string) => void;
}

type DateFilter = 'all' | 'today' | 'yesterday' | 'week' | 'month' | 'date';
const PAGE_SIZE = 10;

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const daysAgo = (n: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
};

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  businessSettings,
  onOpenPreview,
  billingMode,
  onOpenCustomer
}) => {
  const modeName = billingMode === 'retail' ? 'Retail' : 'Wholesale';
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeSubTab, setActiveSubTab] = useState<'invoices' | 'customers'>('invoices');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'partial' | 'unpaid'>('all');
  const [paying, setPaying] = useState<InvoiceData | null>(null);
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [pickedDate, setPickedDate] = useState<string>(''); // YYYY-MM-DD
  const [page, setPage] = useState(1);

  // Load invoices from IndexedDB
  const loadInvoices = async () => {
    try {
      setLoading(true);
      const data = await getAllInvoices();
      // Bills saved before the type was recorded were wholesale
      setInvoices(data.filter(inv => (inv.billingMode ?? 'wholesale') === billingMode));
    } catch (err) {
      console.error('Failed to load invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  // Toggle paid status directly from history list
  const handleTogglePayment = async (inv: InvoiceData) => {
    const nextStatus = inv.paymentStatus === 'paid' ? 'unpaid' : 'paid';
    await updateInvoicePaymentStatus(inv.invoiceNumber, nextStatus, 'upi');
    await loadInvoices();
  };

  // Retail asks "full or partial"; wholesale marks the bill paid at once
  const handleCollect = (inv: InvoiceData) => {
    if (billingMode === 'retail') setPaying(inv);
    else handleTogglePayment(inv);
  };

  const handleRecordPayment = async (amount: number) => {
    if (!paying) return;
    await saveInvoice(withPayment(paying, amount));
    setPaying(null);
    await loadInvoices();
  };

  // Delete invoice with confirmation
  const handleDeleteInvoice = async (invoiceNumber: number) => {
    if (window.confirm(`Are you sure you want to delete Invoice #${invoiceNumber}? This cannot be undone.`)) {
      await deleteInvoice(invoiceNumber);
      await loadInvoices();
    }
  };

  // Open invoice in preview modal
  const handleViewInvoice = (inv: InvoiceData) => {
    const doc = generateInvoicePDF(inv, businessSettings);
    onOpenPreview(doc, inv);
  };

  // Open WhatsApp chat directly
  const handleWhatsAppShare = (inv: InvoiceData) => {
    if (!inv.customer.mobile) {
      alert('No mobile number available for this customer.');
      return;
    }
    const statusText = inv.paymentStatus === 'paid'
      ? ' [Status: PAID ✅]'
      : amountPaid(inv) > 0
        ? ` [Paid ₹${amountPaid(inv).toFixed(2)}, balance ₹${balanceDue(inv).toFixed(2)} ⏳]`
        : ' [Status: PENDING PAYMENT ⏳]';
    const message = `Hello ${inv.customer.name || 'Sir/Madam'},\nRegarding ${inv.billingMode === 'retail' ? 'Invoice' : 'Estimated Bill'} #${inv.invoiceNumber} dated ${inv.invoiceDate} for ₹${inv.totals.netAmount.toFixed(2)}${statusText}.\nThank you for shopping at ${businessSettings.shopName}!`;
    openWhatsAppChat(inv.customer.mobile, message);
  };

  // Summary Metrics
  const metrics = useMemo(() => {
    let totalSales = 0;
    let totalPaid = 0;
    let paidCount = 0;
    let today = 0;
    let yesterday = 0;
    const customers = new Set<string>();

    for (const inv of invoices) {
      const net = inv.totals?.netAmount || 0;
      totalSales += net;
      totalPaid += amountPaid(inv);
      if (inv.paymentStatus === 'paid') paidCount += 1;
      const date = billDate(inv);
      if (date && sameDay(date, daysAgo(0))) today += net;
      if (date && sameDay(date, daysAgo(1))) yesterday += net;

      customers.add(customerKey(inv.customer) || 'walk-in');
    }

    return {
      totalInvoices: invoices.length,
      totalSales,
      totalPaid,
      totalUnpaid: totalSales - totalPaid,
      paidCount,
      unpaidCount: invoices.length - paidCount,
      today,
      yesterday,
      uniqueCustomers: customers.size
    };
  }, [invoices]);

  // Filtered Invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      // Status filter
      if (statusFilter !== 'all' && paymentState(inv) !== statusFilter) return false;

      // Date filter
      if (dateFilter !== 'all') {
        const date = billDate(inv);
        if (!date) return false;
        if (dateFilter === 'today' && !sameDay(date, daysAgo(0))) return false;
        if (dateFilter === 'yesterday' && !sameDay(date, daysAgo(1))) return false;
        if (dateFilter === 'week' && (date < daysAgo(6) || date > daysAgo(0))) return false;
        if (dateFilter === 'month') {
          const { from, to } = calendarPeriod('month', new Date());
          if (date < from || date > to) return false;
        }
        if (dateFilter === 'date' && pickedDate) {
          const [y, m, d] = pickedDate.split('-').map(Number);
          if (!sameDay(date, new Date(y, m - 1, d))) return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const numStr = String(inv.invoiceNumber);
        const name = (inv.customer.name || '').toLowerCase();
        const mobile = (inv.customer.mobile || '').toLowerCase();
        const city = (inv.customer.city || '').toLowerCase();
        const items = inv.items.map(i => i.productName.toLowerCase()).join(' ');

        if (
          !numStr.includes(q) &&
          !name.includes(q) &&
          !mobile.includes(q) &&
          !city.includes(q) &&
          !items.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [invoices, statusFilter, dateFilter, pickedDate, searchQuery]);

  // Pagination; a changed filter starts again from the first page
  useEffect(() => {
    setPage(1);
  }, [statusFilter, dateFilter, pickedDate, searchQuery]);
  const pageCount = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageInvoices = filteredInvoices.slice(pageStart, pageStart + PAGE_SIZE);

  const handleExportInvoicesExcel = async () => {
    if (filteredInvoices.length === 0) {
      alert('No invoices to export.');
      return;
    }
    try {
      await exportInvoicesExcel(filteredInvoices);
    } catch (err) {
      console.error('Failed to export invoices to Excel:', err);
      alert('Could not create the Excel file.');
    }
  };

  // Grouped Customer Purchase History
  interface CustomerHistoryGroup {
    id: string;
    name: string;
    mobile: string;
    city: string;
    invoices: InvoiceData[];
    totalPurchases: number;
    totalPaid: number;
    totalUnpaid: number;
    lastPurchaseDate: string;
  }

  const customerGroups = useMemo(() => {
    const map = new Map<string, CustomerHistoryGroup>();

    for (const inv of invoices) {
      const key = customerKey(inv.customer) || 'walk-in-customer';
      const existing = map.get(key);

      const net = inv.totals?.netAmount || 0;
      const received = amountPaid(inv);

      if (!existing) {
        map.set(key, {
          id: key,
          name: inv.customer.name || 'Walk-in Customer',
          mobile: inv.customer.mobile || '',
          city: inv.customer.city || '',
          invoices: [inv],
          totalPurchases: net,
          totalPaid: received,
          totalUnpaid: net - received,
          lastPurchaseDate: inv.invoiceDate
        });
      } else {
        existing.invoices.push(inv);
        existing.totalPurchases += net;
        existing.totalPaid += received;
        existing.totalUnpaid += net - received;
        if (!existing.mobile && inv.customer.mobile) existing.mobile = inv.customer.mobile;
        if (!existing.city && inv.customer.city) existing.city = inv.customer.city;
        if (existing.name === 'Walk-in Customer' && inv.customer.name) existing.name = inv.customer.name;
      }
    }

    // Sort customers by total purchases descending
    const list = Array.from(map.values()).sort((a, b) => b.totalPurchases - a.totalPurchases);

    // Apply customer search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return list.filter(
        c =>
          c.name.toLowerCase().includes(q) ||
          c.mobile.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
      );
    }

    return list;
  }, [invoices, searchQuery]);

  // Export customer details to an Excel (.xlsx) file
  const handleExportCustomersExcel = async () => {
    if (customerGroups.length === 0) {
      alert('No customer history to export.');
      return;
    }

    try {
      await exportCustomersExcel(customerGroups);
    } catch (err) {
      console.error('Failed to export customers to Excel:', err);
      alert('Could not create the Excel file.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-4 py-3 sm:py-5 pb-20 animate-in fade-in">
      {/* Header & Sub-Tabs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Receipt className="w-6 h-6 text-orange-600" />
            <span>{modeName} Sales &amp; Customer History</span>
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Only {billingMode} bills are shown here: purchase history, past invoices, and payment statuses
          </p>
        </div>

        {/* Sub-view switcher: Invoices vs Customers, then actions */}
        <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200">
          <button
            type="button"
            onClick={() => setActiveSubTab('invoices')}
            className={`flex items-center space-x-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeSubTab === 'invoices'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Invoices List ({invoices.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('customers')}
            className={`flex items-center space-x-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeSubTab === 'customers'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Customer Details ({customerGroups.length})</span>
          </button>
        </div>
          <ExportMenu
            buttonClass="flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-semibold text-gray-800 hover:bg-gray-50"
            onInvoices={handleExportInvoicesExcel}
            onCustomers={handleExportCustomersExcel}
          />
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 mb-4">
        <MetricCard
          tone="orange"
          title="Total Sales"
          value={`₹${metrics.totalSales.toFixed(2)}`}
          note={`${metrics.totalInvoices} Invoices Generated`}
          badge={metrics.yesterday > 0 ? (
            <>
              {metrics.today >= metrics.yesterday ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {metrics.today >= metrics.yesterday ? '+' : ''}
              {Math.round(((metrics.today - metrics.yesterday) / metrics.yesterday) * 100)}% today
            </>
          ) : `₹${Math.round(metrics.today)} today`}
        />
        <MetricCard
          tone="green"
          title="Amount Received"
          value={`₹${metrics.totalPaid.toFixed(2)}`}
          note={`${metrics.paidCount} ${metrics.paidCount === 1 ? 'Order' : 'Orders'} Paid In Full`}
          badge={`${metrics.totalSales ? ((metrics.totalPaid / metrics.totalSales) * 100).toFixed(1) : '0.0'}%`}
        />
        <MetricCard
          tone="amber"
          title="Pending / Unpaid"
          value={`₹${metrics.totalUnpaid.toFixed(2)}`}
          note={`${metrics.unpaidCount} ${metrics.unpaidCount === 1 ? 'Invoice' : 'Invoices'} Awaiting Payment`}
          badge={<><AlertCircle className="w-3 h-3" />{metrics.unpaidCount} Unpaid</>}
        />
        <MetricCard
          tone="blue"
          title="Customers"
          value={`${metrics.uniqueCustomers} ${metrics.uniqueCustomers === 1 ? 'Buyer' : 'Buyers'}`}
          note="Unique Buyers Recorded"
          badge={<><Users className="w-3 h-3" />{modeName}</>}
        />
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-4 mb-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={
              activeSubTab === 'invoices'
                ? 'Search by customer name, mobile, city, invoice # or product...'
                : 'Search customer name, phone, or city...'
            }
            className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs sm:text-sm font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white transition"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center flex-wrap gap-2">
          {activeSubTab === 'invoices' && (
            <>
              {/* Date Filter */}
              <select
                aria-label="Date filter"
                value={dateFilter}
                onChange={e => setDateFilter(e.target.value as DateFilter)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-semibold bg-white text-gray-800"
              >
                <option value="all">All dates</option>
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="week">Last 7 days</option>
                <option value="month">This month</option>
                <option value="date">Pick a date</option>
              </select>
              {dateFilter === 'date' && (
                <input
                  type="date"
                  aria-label="Bill date"
                  value={pickedDate}
                  onChange={e => setPickedDate(e.target.value)}
                  className="px-2 py-1 border border-gray-300 rounded-lg text-xs font-semibold"
                />
              )}

              {/* Payment Status Filter */}
              <div className="flex items-center bg-gray-100 p-0.5 rounded-xl border border-gray-200">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    statusFilter === 'all'
                      ? 'bg-white text-gray-900 shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  All Status
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('paid')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    statusFilter === 'paid'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Paid
                </button>
                {billingMode === 'retail' && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('partial')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                      statusFilter === 'partial' ? 'bg-blue-600 text-white shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Partial
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStatusFilter('unpaid')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    statusFilter === 'unpaid'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Unpaid
                </button>
              </div>
            </>
          )}

          {/* Refresh button */}
          <button
            type="button"
            onClick={loadInvoices}
            className="p-1.5 text-gray-500 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-xl border border-gray-200 transition"
            title="Reload from local database"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content: Loading State */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="w-8 h-8 border-4 border-orange-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-xs font-semibold text-gray-500">Loading purchase history...</p>
        </div>
      ) : null}

      {/* SUB-VIEW 1: INVOICES LIST */}
      {!loading && activeSubTab === 'invoices' && (
        <>
          {filteredInvoices.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
              <FileText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <h3 className="font-extrabold text-sm sm:text-base text-gray-700">No Invoices Found</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                {searchQuery || statusFilter !== 'all' || dateFilter !== 'all'
                  ? 'No invoices match your search filters. Try clearing filters.'
                  : 'Generate your first bill from the Billing screen to start tracking invoices.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pageInvoices.map(inv => (
                <InvoiceRow
                  key={inv.invoiceNumber}
                  invoice={inv}
                  enteredAt={formatEntryTime(inv.createdAt)}
                  onTogglePayment={() => handleTogglePayment(inv)}
                  onCollect={() => handleCollect(inv)}
                  onView={() => handleViewInvoice(inv)}
                  onShare={() => handleWhatsAppShare(inv)}
                  onDelete={() => handleDeleteInvoice(inv.invoiceNumber)}
                  onOpenCustomer={customerKey(inv.customer) ? () => onOpenCustomer(customerKey(inv.customer)) : undefined}
                />
              ))}

              <div className="bg-white border border-gray-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                <span>
                  Showing {pageStart + 1}-{pageStart + pageInvoices.length} of {filteredInvoices.length} invoices
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2.5 py-1 rounded-lg bg-gray-100 border border-gray-200 font-semibold text-gray-900">
                    {currentPage} / {pageCount}
                  </span>
                  <button type="button" aria-label="Next page" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)} className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <ExportMenu
                  openUp
                  buttonClass="flex items-center gap-1.5 text-xs font-semibold text-gray-700 hover:text-orange-700"
                  onInvoices={handleExportInvoicesExcel}
                  onCustomers={handleExportCustomersExcel}
                />
              </div>
            </div>
          )}
        </>
      )}

      {/* SUB-VIEW 2: CUSTOMER PURCHASE HISTORY */}
      {!loading && activeSubTab === 'customers' && (
        <>
          {customerGroups.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
              <Users className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <h3 className="font-extrabold text-sm sm:text-base text-gray-700">No Customer History Yet</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                Customer purchase records are created automatically when invoices are generated.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {customerGroups.map(group => {
                const isExpanded = expandedCustomerId === group.id;
                return (
                  <div
                    key={group.id}
                    className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden transition"
                  >
                    {/* Customer Summary Card Header */}
                    <div
                      onClick={() => setExpandedCustomerId(isExpanded ? null : group.id)}
                      className="p-3.5 sm:p-4 hover:bg-gray-50/80 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <h4 className="font-black text-sm sm:text-base text-gray-900">
                            {group.name}
                          </h4>
                          <span className="text-[11px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">
                            {group.invoices.length} {group.invoices.length === 1 ? 'Order' : 'Orders'}
                          </span>
                        </div>

                        <div className="flex items-center flex-wrap text-xs text-gray-500 gap-x-3 gap-y-1 mt-1">
                          {group.mobile && (
                            <span className="flex items-center font-medium text-gray-700">
                              <Phone className="w-3 h-3 mr-1 text-gray-400" />
                              {group.mobile}
                            </span>
                          )}
                          {group.city && (
                            <span className="flex items-center">
                              <MapPin className="w-3 h-3 mr-1 text-gray-400" />
                              {group.city}
                            </span>
                          )}
                          <span className="text-gray-400">•</span>
                          <span>Last Order: {group.lastPurchaseDate}</span>
                        </div>
                      </div>

                      {/* Right: Total Purchases Amount & Status */}
                      <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4 border-t sm:border-t-0 pt-2 sm:pt-0 border-gray-100">
                        <div className="text-left sm:text-right">
                          <span className="text-[10px] uppercase font-bold text-gray-400 block">Total Spend</span>
                          <span className="text-base sm:text-lg font-black text-orange-700">
                            ₹{group.totalPurchases.toFixed(2)}
                          </span>
                          <div className="text-[10px] font-semibold text-gray-500">
                            Paid: <span className="text-emerald-700 font-bold">₹{group.totalPaid.toFixed(2)}</span>
                            {group.totalUnpaid > 0 && (
                              <span className="text-amber-700 font-bold ml-1.5">
                                • Pending: ₹{group.totalUnpaid.toFixed(2)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-1.5 rounded-xl bg-gray-100 text-gray-500">
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </div>
                      </div>
                    </div>

                    {/* Expanded Purchase History Table for this Customer */}
                    {isExpanded && (
                      <div className="bg-gray-50/70 border-t border-gray-200 p-3 sm:p-4 animate-in slide-in-from-top-2 duration-150">
                        <div className="flex items-center justify-between mb-2.5">
                          <h5 className="font-extrabold text-xs text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                            <Receipt className="w-3.5 h-3.5 text-orange-600" />
                            <span>Purchase History for {group.name}</span>
                          </h5>
                          {group.mobile && (
                            <button
                              type="button"
                              onClick={() => {
                                const msg = `Hello ${group.name}, thank you for your regular purchases with ${businessSettings.shopName}! Total purchases: ₹${group.totalPurchases.toFixed(2)}.`;
                                openWhatsAppChat(group.mobile, msg);
                              }}
                              className="text-xs text-green-700 hover:text-green-800 font-bold flex items-center space-x-1"
                            >
                              <Share2 className="w-3 h-3" />
                              <span>WhatsApp Customer</span>
                            </button>
                          )}
                        </div>

                        <div className="space-y-2">
                          {group.invoices.map(inv => (
                            <div
                              key={inv.invoiceNumber}
                              className="bg-white border border-gray-200 rounded-xl p-2.5 sm:p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-2xs"
                            >
                              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs">
                                <span className="font-extrabold text-gray-900 bg-gray-100 px-2 py-0.5 rounded-md">
                                  #{inv.invoiceNumber}
                                </span>
                                <span className="text-gray-500">Bill Date: {inv.invoiceDate}</span>
                                {inv.createdAt && (
                                  <span className="text-gray-500">Entered: {formatEntryTime(inv.createdAt)}</span>
                                )}
                                <span className="font-medium text-gray-600">
                                  ({inv.items.length} items)
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    inv.paymentStatus === 'paid'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {paymentState(inv).toUpperCase()}
                                </span>
                              </div>

                              <div className="flex items-center justify-between w-full sm:w-auto gap-3">
                                <span className="font-black text-sm text-gray-900">
                                  ₹{inv.totals?.netAmount.toFixed(2)}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleViewInvoice(inv)}
                                  className="flex items-center space-x-1 px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-orange-800 rounded-lg text-xs font-bold border border-orange-200 transition"
                                >
                                  <Eye className="w-3 h-3 text-orange-600" />
                                  <span>View Bill</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
      {paying && (
        <PaymentDialog invoice={paying} onConfirm={handleRecordPayment} onClose={() => setPaying(null)} />
      )}
    </div>
  );
};
