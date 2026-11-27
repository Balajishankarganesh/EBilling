import React, { useState, useMemo, useEffect } from 'react';
import { InvoiceData } from '../types/invoice';
import { BusinessSettings } from '../types/business';
import { getAllInvoices, updateInvoicePaymentStatus, deleteInvoice } from '../db/index';
import { generateInvoicePDF } from '../utils/pdfGenerator';
import { openWhatsAppChat } from '../utils/share';
import jsPDF from 'jspdf';
import {
  Search,
  Calendar,
  User,
  Phone,
  MapPin,
  CheckCircle2,
  Clock,
  Eye,
  Trash2,
  RefreshCw,
  Share2,
  FileText,
  DollarSign,
  Users,
  ChevronDown,
  ChevronUp,
  Download,
  Receipt
} from 'lucide-react';

interface HistoryScreenProps {
  businessSettings: BusinessSettings;
  onOpenPreview: (pdf: jsPDF, invoice: InvoiceData) => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  businessSettings,
  onOpenPreview
}) => {
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeSubTab, setActiveSubTab] = useState<'invoices' | 'customers'>('invoices');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'wholesale' | 'retail'>('all');
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);

  // Load invoices from IndexedDB
  const loadInvoices = async () => {
    try {
      setLoading(true);
      const data = await getAllInvoices();
      setInvoices(data);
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
    const statusText = inv.paymentStatus === 'paid' ? ' [Status: PAID ✅]' : ' [Status: PENDING PAYMENT ⏳]';
    const message = `Hello ${inv.customer.name || 'Sir/Madam'},\nRegarding Invoice #${inv.invoiceNumber} dated ${inv.invoiceDate} for ₹${inv.totals.netAmount.toFixed(2)}${statusText}.\nThank you for shopping at ${businessSettings.shopName}!`;
    openWhatsAppChat(inv.customer.mobile, message);
  };

  // Summary Metrics
  const metrics = useMemo(() => {
    const totalInvoices = invoices.length;
    let totalSales = 0;
    let totalPaid = 0;
    let totalUnpaid = 0;
    const customerMap = new Map<string, number>();

    for (const inv of invoices) {
      const net = inv.totals?.netAmount || 0;
      totalSales += net;
      if (inv.paymentStatus === 'paid') {
        totalPaid += net;
      } else {
        totalUnpaid += net;
      }

      const key = (inv.customer.mobile || inv.customer.name || 'Walk-in').trim().toLowerCase();
      customerMap.set(key, (customerMap.get(key) || 0) + 1);
    }

    return {
      totalInvoices,
      totalSales,
      totalPaid,
      totalUnpaid,
      uniqueCustomers: customerMap.size
    };
  }, [invoices]);

  // Filtered Invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      // Status filter
      if (statusFilter === 'paid' && inv.paymentStatus !== 'paid') return false;
      if (statusFilter === 'unpaid' && inv.paymentStatus === 'paid') return false;

      // Mode filter
      if (modeFilter !== 'all' && inv.billingMode !== modeFilter) return false;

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
  }, [invoices, statusFilter, modeFilter, searchQuery]);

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
      // Group key: mobile if available, else clean name, else 'walk-in'
      const key = (inv.customer.mobile?.trim() || inv.customer.name?.trim() || 'walk-in-customer').toLowerCase();
      const existing = map.get(key);

      const net = inv.totals?.netAmount || 0;
      const isPaid = inv.paymentStatus === 'paid';

      if (!existing) {
        map.set(key, {
          id: key,
          name: inv.customer.name || 'Walk-in Customer',
          mobile: inv.customer.mobile || '',
          city: inv.customer.city || '',
          invoices: [inv],
          totalPurchases: net,
          totalPaid: isPaid ? net : 0,
          totalUnpaid: !isPaid ? net : 0,
          lastPurchaseDate: inv.invoiceDate
        });
      } else {
        existing.invoices.push(inv);
        existing.totalPurchases += net;
        if (isPaid) {
          existing.totalPaid += net;
        } else {
          existing.totalUnpaid += net;
        }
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

  // Export customer history to CSV
  const handleExportCustomersCSV = () => {
    if (customerGroups.length === 0) {
      alert('No customer history to export.');
      return;
    }

    const headers = ['Customer Name', 'Mobile', 'City', 'Total Invoices', 'Total Purchases (Rs)', 'Total Paid (Rs)', 'Total Unpaid (Rs)', 'Last Purchase Date'];
    const rows = customerGroups.map(c => [
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.mobile}"`,
      `"${c.city.replace(/"/g, '""')}"`,
      c.invoices.length,
      c.totalPurchases.toFixed(2),
      c.totalPaid.toFixed(2),
      c.totalUnpaid.toFixed(2),
      `"${c.lastPurchaseDate}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Customer_Purchase_History_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-4 py-3 sm:py-5 pb-20 animate-in fade-in">
      {/* Header & Sub-Tabs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Receipt className="w-6 h-6 text-orange-600" />
            <span>Sales &amp; Customer History</span>
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            View customer purchase history, past invoices, and payment statuses
          </p>
        </div>

        {/* Sub-view switcher: Invoices vs Customers */}
        <div className="flex items-center bg-gray-100 p-1 rounded-2xl border border-gray-200">
          <button
            type="button"
            onClick={() => setActiveSubTab('invoices')}
            className={`flex items-center space-x-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${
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
            className={`flex items-center space-x-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${
              activeSubTab === 'customers'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Customer Details ({customerGroups.length})</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 mb-4">
        <div className="bg-white border border-gray-200 p-3 sm:p-3.5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between text-gray-500 mb-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">Total Sales</span>
            <DollarSign className="w-4 h-4 text-orange-600" />
          </div>
          <div className="text-base sm:text-xl font-black text-gray-900">
            ₹{metrics.totalSales.toFixed(2)}
          </div>
          <div className="text-[10px] sm:text-xs text-gray-500 font-medium mt-0.5">
            {metrics.totalInvoices} Invoices Generated
          </div>
        </div>

        <div className="bg-white border border-emerald-200 p-3 sm:p-3.5 rounded-2xl shadow-xs bg-emerald-50/20">
          <div className="flex items-center justify-between text-emerald-700 mb-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">Paid In Full</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-base sm:text-xl font-black text-emerald-700">
            ₹{metrics.totalPaid.toFixed(2)}
          </div>
          <div className="text-[10px] sm:text-xs text-emerald-600 font-medium mt-0.5">
            Payment Verified &amp; Received
          </div>
        </div>

        <div className="bg-white border border-amber-200 p-3 sm:p-3.5 rounded-2xl shadow-xs bg-amber-50/20">
          <div className="flex items-center justify-between text-amber-700 mb-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">Pending / Unpaid</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-base sm:text-xl font-black text-amber-700">
            ₹{metrics.totalUnpaid.toFixed(2)}
          </div>
          <div className="text-[10px] sm:text-xs text-amber-600 font-medium mt-0.5">
            Awaiting Customer Payment
          </div>
        </div>

        <div className="bg-white border border-blue-200 p-3 sm:p-3.5 rounded-2xl shadow-xs bg-blue-50/20">
          <div className="flex items-center justify-between text-blue-700 mb-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">Customers</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-base sm:text-xl font-black text-blue-900">
            {metrics.uniqueCustomers}
          </div>
          <div className="text-[10px] sm:text-xs text-blue-600 font-medium mt-0.5">
            Unique Buyers Recorded
          </div>
        </div>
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

              {/* Mode Filter */}
              <div className="flex items-center bg-gray-100 p-0.5 rounded-xl border border-gray-200">
                <button
                  type="button"
                  onClick={() => setModeFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    modeFilter === 'all'
                      ? 'bg-white text-gray-900 shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  All Modes
                </button>
                <button
                  type="button"
                  onClick={() => setModeFilter('wholesale')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    modeFilter === 'wholesale'
                      ? 'bg-orange-600 text-white shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Wholesale
                </button>
                <button
                  type="button"
                  onClick={() => setModeFilter('retail')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    modeFilter === 'retail'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Retail
                </button>
              </div>
            </>
          )}

          {activeSubTab === 'customers' && (
            <button
              type="button"
              onClick={handleExportCustomersCSV}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold border border-gray-300 transition"
              title="Export Customer History to CSV"
            >
              <Download className="w-3.5 h-3.5 text-gray-600" />
              <span>Export CSV</span>
            </button>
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
                {searchQuery || statusFilter !== 'all' || modeFilter !== 'all'
                  ? 'No invoices match your search filters. Try clearing filters.'
                  : 'Generate your first bill from the Billing screen to start tracking invoices.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredInvoices.map(inv => {
                const isPaid = inv.paymentStatus === 'paid';
                return (
                  <div
                    key={inv.invoiceNumber}
                    className="bg-white border border-gray-200 hover:border-orange-300 rounded-2xl p-3 sm:p-4 shadow-2xs hover:shadow-sm transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    {/* Left: Invoice info & Customer */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2 mb-1">
                        <span className="font-black text-sm sm:text-base text-gray-900 bg-gray-100 px-2.5 py-0.5 rounded-lg">
                          #{inv.invoiceNumber}
                        </span>
                        <span className="text-xs text-gray-500 flex items-center font-medium">
                          <Calendar className="w-3.5 h-3.5 mr-1 text-gray-400" />
                          {inv.invoiceDate}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            inv.billingMode === 'retail'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-orange-100 text-orange-800'
                          }`}
                        >
                          {inv.billingMode || 'wholesale'}
                        </span>
                        <span
                          className={`text-[11px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                            isPaid
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}
                        >
                          {isPaid ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                              <span>PAID {inv.paymentMethod ? `(${inv.paymentMethod.toUpperCase()})` : ''}</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3 text-amber-700" />
                              <span>UNPAID (Pending)</span>
                            </>
                          )}
                        </span>
                      </div>

                      {/* Customer Details */}
                      <div className="flex items-center flex-wrap text-xs text-gray-600 gap-x-3 gap-y-1 mt-1">
                        <span className="font-bold text-gray-900 flex items-center">
                          <User className="w-3.5 h-3.5 mr-1 text-orange-600" />
                          {inv.customer.name || 'Walk-in Customer'}
                        </span>
                        {inv.customer.mobile && (
                          <span className="flex items-center text-gray-500">
                            <Phone className="w-3 h-3 mr-1 text-gray-400" />
                            {inv.customer.mobile}
                          </span>
                        )}
                        {inv.customer.city && (
                          <span className="flex items-center text-gray-500">
                            <MapPin className="w-3 h-3 mr-1 text-gray-400" />
                            {inv.customer.city}
                          </span>
                        )}
                        <span className="text-gray-400">•</span>
                        <span className="text-gray-500">
                          {inv.items.length} {inv.items.length === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                    </div>

                    {/* Middle: Net Amount */}
                    <div className="text-left sm:text-right flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-gray-100">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-gray-400 block sm:inline">
                          Net Amount:{' '}
                        </span>
                        <span className="text-base sm:text-lg font-black text-gray-900">
                          ₹{inv.totals?.netAmount ? inv.totals.netAmount.toFixed(2) : '0.00'}
                        </span>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center space-x-1.5">
                        {/* Quick Toggle Paid / Unpaid */}
                        <button
                          type="button"
                          onClick={() => handleTogglePayment(inv)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1 ${
                            isPaid
                              ? 'bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-800'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                          }`}
                          title={isPaid ? 'Click to mark as Unpaid' : 'Click to mark as Paid'}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isPaid ? 'Paid' : 'Mark Paid'}</span>
                        </button>

                        {/* View & Reprint Modal */}
                        <button
                          type="button"
                          onClick={() => handleViewInvoice(inv)}
                          className="flex items-center space-x-1 px-2.5 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-800 rounded-xl text-xs font-bold border border-orange-200 transition"
                          title="View, Print & Download Invoice PDF"
                        >
                          <Eye className="w-3.5 h-3.5 text-orange-600" />
                          <span>View PDF</span>
                        </button>

                        {/* WhatsApp text button */}
                        {inv.customer.mobile && (
                          <button
                            type="button"
                            onClick={() => handleWhatsAppShare(inv)}
                            className="p-1.5 bg-green-50 hover:bg-green-100 text-green-700 rounded-xl border border-green-200 transition"
                            title="Send WhatsApp message"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Delete invoice button */}
                        <button
                          type="button"
                          onClick={() => handleDeleteInvoice(inv.invoiceNumber)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition"
                          title="Delete invoice record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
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
                              <div className="flex items-center space-x-2 text-xs">
                                <span className="font-extrabold text-gray-900 bg-gray-100 px-2 py-0.5 rounded-md">
                                  #{inv.invoiceNumber}
                                </span>
                                <span className="text-gray-500">{inv.invoiceDate}</span>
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
                                  {inv.paymentStatus === 'paid' ? 'PAID' : 'UNPAID'}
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
    </div>
  );
};
