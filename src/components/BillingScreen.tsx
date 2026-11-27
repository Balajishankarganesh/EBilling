import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Product } from '../types/product';
import { BusinessSettings } from '../types/business';
import { InvoiceCustomer, InvoiceItem, InvoiceData, InvoiceTotals } from '../types/invoice';
import { calculateInvoiceTotals } from '../utils/calculations';
import { generateInvoicePDF } from '../utils/pdfGenerator';
import jsPDF from 'jspdf';
import {
  Plus,
  Trash2,
  FileText,
  Calendar,
  Hash,
  User,
  ChevronDown,
  ChevronUp,
  Percent,
  RotateCcw
} from 'lucide-react';

interface BillingScreenProps {
  products: Product[];
  businessSettings: BusinessSettings;
  currentInvoiceNumber: number;
  onRefreshInvoiceNumber: () => Promise<void>;
  onOpenPreview: (pdf: jsPDF, invoice: InvoiceData) => void;
  resetTrigger?: number;
}

export const BillingScreen: React.FC<BillingScreenProps> = ({
  products,
  businessSettings,
  currentInvoiceNumber,
  onOpenPreview,
  resetTrigger
}) => {
  // Customer details (clean by default)
  const [customer, setCustomer] = useState<InvoiceCustomer>({
    name: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    mobile: '',
    gstin: '',
    agentName: ''
  });

  const [isCustomerExpanded, setIsCustomerExpanded] = useState(false);

  // Invoice Details
  const getTodayFormatted = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const [invoiceDate, setInvoiceDate] = useState<string>(getTodayFormatted());

  // Invoice items
  const [items, setItems] = useState<InvoiceItem[]>([]);

  // Billing Mode: Wholesale or Retail
  const [billingMode, setBillingMode] = useState<'wholesale' | 'retail'>(
    businessSettings.defaultBillingMode || 'wholesale'
  );

  // Payment status & method
  const [paymentStatus, setPaymentStatus] = useState<'unpaid' | 'paid'>('unpaid');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'cash' | 'gpay' | 'phonepe' | 'card'>('upi');

  // Calculation parameters
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [packingPercent, setPackingPercent] = useState<number>(businessSettings.defaultPackingPercent ?? 3.0);
  const [transportCharges, setTransportCharges] = useState<number>(0);
  const [totalCases, setTotalCases] = useState<number>(0);
  const [transportName, setTransportName] = useState<string>('');

  // Product selection row state (by S.No)
  const [inputSNo, setInputSNo] = useState<string>('');
  const [inputQuantity, setInputQuantity] = useState<number>(1);
  const [customRate, setCustomRate] = useState<string>('');
  const snoInputRef = useRef<HTMLInputElement>(null);

  // Update packing percent if business settings change
  useEffect(() => {
    if (businessSettings.defaultPackingPercent !== undefined) {
      setPackingPercent(businessSettings.defaultPackingPercent);
    }
  }, [businessSettings.defaultPackingPercent]);

  // Auto-refresh / clear all items when resetTrigger updates after finalizing invoice
  useEffect(() => {
    if (resetTrigger !== undefined && resetTrigger > 0) {
      setItems([]);
      setDiscountPercent(0);
      setTransportCharges(0);
      setTotalCases(0);
      setTransportName('');
      setPaymentStatus('unpaid');
      setPaymentMethod('upi');
      setCustomer({
        name: '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        mobile: '',
        gstin: '',
        agentName: ''
      });
      setInputSNo('');
      setInputQuantity(1);
      setCustomRate('');
      snoInputRef.current?.focus();
    }
  }, [resetTrigger]);

  // Selected product matched by S.No (displayId)
  const selectedProduct = useMemo(() => {
    if (!inputSNo.trim()) return null;
    const trimmed = inputSNo.trim();
    return products.find(p => p.displayId === trimmed) || null;
  }, [products, inputSNo]);

  // Helper: Get product rate based on current billing mode (Wholesale or Retail)
  const getProductRateForMode = (product: Product, mode: 'wholesale' | 'retail'): number => {
    if (mode === 'retail') {
      if (product.retailRate !== null && product.retailRate !== undefined && product.retailRate > 0) {
        return product.retailRate;
      }
      const base = product.wholesaleRate ?? product.rate;
      if (base !== null && base !== undefined && base > 0) {
        const markup = (businessSettings.defaultRetailMarkupPercent ?? 30) / 100;
        return Math.round(base * (1 + markup));
      }
      return 0;
    }
    // wholesale
    return product.wholesaleRate ?? product.rate ?? 0;
  };

  // Toggle Billing Mode with option to update existing bill items
  const handleToggleMode = (newMode: 'wholesale' | 'retail') => {
    if (newMode === billingMode) return;

    if (items.length > 0) {
      const confirmUpdate = window.confirm(
        `Switched to ${newMode.toUpperCase()} mode.\n\nDo you want to update the rates of the existing ${items.length} items to ${newMode} prices?`
      );
      if (confirmUpdate) {
        setItems(prev => prev.map(item => {
          const prod = products.find(p => p.id === item.id);
          if (!prod) return item;
          const newRate = getProductRateForMode(prod, newMode);
          return {
            ...item,
            rate: newRate,
            amount: Number((item.quantity * newRate).toFixed(2))
          };
        }));
      }
    }

    setBillingMode(newMode);

    // Update customRate if a product is currently selected
    if (selectedProduct) {
      const rate = getProductRateForMode(selectedProduct, newMode);
      setCustomRate(rate > 0 ? String(rate) : '');
    }
  };

  // When selected product changes, pre-fill rate based on current mode
  useEffect(() => {
    if (selectedProduct) {
      const rate = getProductRateForMode(selectedProduct, billingMode);
      setCustomRate(rate > 0 ? String(rate) : '');
    } else {
      setCustomRate('');
    }
  }, [selectedProduct, billingMode, businessSettings.defaultRetailMarkupPercent]);

  // Auto-calculated totals
  const totals: InvoiceTotals = useMemo(() => {
    return calculateInvoiceTotals({
      items,
      discountPercent,
      packingPercent,
      transportCharges,
      totalCases,
      sgstPercent: businessSettings.sgstPercent,
      cgstPercent: businessSettings.cgstPercent,
      igstPercent: businessSettings.igstPercent
    });
  }, [items, discountPercent, packingPercent, transportCharges, totalCases, businessSettings]);

  // Add Item to Invoice
  const handleAddItem = () => {
    if (!selectedProduct) {
      alert('Please enter a valid S.No first.');
      snoInputRef.current?.focus();
      return;
    }

    const defaultModeRate = getProductRateForMode(selectedProduct, billingMode);
    const rateVal = customRate !== '' ? parseFloat(customRate) : defaultModeRate;
    const qty = Math.max(1, inputQuantity);

    const existingIndex = items.findIndex(i => i.id === selectedProduct.id);
    if (existingIndex >= 0) {
      const updated = [...items];
      const newQty = updated[existingIndex].quantity + qty;
      updated[existingIndex] = {
        ...updated[existingIndex],
        quantity: newQty,
        rate: rateVal,
        amount: Number((newQty * rateVal).toFixed(2))
      };
      setItems(updated);
    } else {
      const newItem: InvoiceItem = {
        id: selectedProduct.id,
        displayId: selectedProduct.displayId,
        productName: selectedProduct.name,
        quantity: qty,
        rate: rateVal,
        per: selectedProduct.unit || '1 Box',
        amount: Number((qty * rateVal).toFixed(2)),
        isDiscountable: selectedProduct.isDiscountable
      };
      setItems(prev => [...prev, newItem]);
    }

    // Reset picker & refocus S.No
    setInputQuantity(1);
    setInputSNo('');
    setCustomRate('');
    snoInputRef.current?.focus();
  };

  // Modify item quantity directly
  const handleUpdateItemQty = (index: number, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveItem(index);
      return;
    }
    setItems(prev => {
      const copy = [...prev];
      const item = copy[index];
      copy[index] = {
        ...item,
        quantity: newQty,
        amount: Number((newQty * item.rate).toFixed(2))
      };
      return copy;
    });
  };

  // Modify item rate directly
  const handleUpdateItemRate = (index: number, newRate: number) => {
    setItems(prev => {
      const copy = [...prev];
      const item = copy[index];
      copy[index] = {
        ...item,
        rate: newRate,
        amount: Number((item.quantity * newRate).toFixed(2))
      };
      return copy;
    });
  };

  // Remove item
  const handleRemoveItem = (index: number) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  // Clear bill / Start fresh bill
  const handleClearBill = (force: boolean = false) => {
    if (!force && items.length > 0 && !window.confirm('Clear all items and start a fresh bill?')) {
      return;
    }
    setItems([]);
    setDiscountPercent(0);
    setTransportCharges(0);
    setTotalCases(0);
    setTransportName('');
    setPaymentStatus('unpaid');
    setPaymentMethod('upi');
    setCustomer({
      name: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      mobile: '',
      gstin: '',
      agentName: ''
    });
    setInputSNo('');
    setInputQuantity(1);
    setCustomRate('');
    snoInputRef.current?.focus();
  };

  // Generate / Preview PDF
  const handleGenerateInvoice = () => {
    if (items.length === 0) {
      alert('Please add at least one product to the invoice.');
      return;
    }

    const invoiceData: InvoiceData = {
      invoiceNumber: currentInvoiceNumber,
      invoiceDate,
      billingMode,
      paymentStatus,
      paymentMethod,
      customer,
      items,
      totals,
      transport: transportName,
      totalCases
    };

    const doc = generateInvoicePDF(invoiceData, businessSettings);
    onOpenPreview(doc, invoiceData);
  };

  return (
    <div className="max-w-5xl mx-auto px-2.5 sm:px-4 py-3 sm:py-4 pb-24">
      {/* Top Invoice Header Bar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-4 mb-3 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-1.5 bg-orange-50 border border-orange-200 px-3 py-1.5 rounded-xl">
            <Hash className="w-4 h-4 text-orange-600" />
            <span className="text-xs font-semibold text-gray-500">Invoice:</span>
            <span className="text-base font-extrabold text-orange-700">{currentInvoiceNumber}</span>
          </div>

          <div className="flex items-center space-x-1.5 bg-gray-50 border border-gray-200 px-2.5 py-1.5 rounded-xl">
            <Calendar className="w-3.5 h-3.5 text-gray-500" />
            <input
              type="text"
              value={invoiceDate}
              onChange={e => setInvoiceDate(e.target.value)}
              className="w-24 text-xs font-bold text-gray-800 bg-transparent border-none p-0 focus:ring-0"
              placeholder="DD-MM-YYYY"
            />
          </div>
        </div>

        {/* Wholesale / Retail Mode Switcher + Actions */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center bg-gray-100 p-0.5 rounded-xl border border-gray-200">
            <button
              type="button"
              onClick={() => handleToggleMode('wholesale')}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                billingMode === 'wholesale'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
              }`}
            >
              <span>🏢 Wholesale</span>
            </button>
            <button
              type="button"
              onClick={() => handleToggleMode('retail')}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                billingMode === 'retail'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
              }`}
            >
              <span>🛍️ Retail</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleClearBill(false)}
            className="flex items-center space-x-1 text-xs bg-gray-100 hover:bg-orange-50 text-gray-700 hover:text-orange-700 font-bold px-2.5 sm:px-3 py-1.5 rounded-xl border border-gray-200 transition"
            title="Clear all items & start a fresh bill"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Bill</span>
          </button>
        </div>
      </div>

      {/* Customer Details Accordion Card */}
      <div className="bg-white border border-gray-200 rounded-2xl mb-3 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setIsCustomerExpanded(!isCustomerExpanded)}
          className="w-full px-3.5 py-2.5 bg-gray-50/70 hover:bg-gray-100/70 flex items-center justify-between text-left transition"
        >
          <div className="flex items-center space-x-2">
            <User className="w-4 h-4 text-orange-600" />
            <span className="text-xs sm:text-sm font-bold text-gray-800">
              Customer: {customer.name || 'Walk-in Customer'}
            </span>
            {customer.city && (
              <span className="text-xs text-gray-500 font-medium">({customer.city})</span>
            )}
            {customer.mobile && (
              <span className="text-xs text-gray-500 hidden sm:inline">• {customer.mobile}</span>
            )}
          </div>
          <div className="flex items-center text-xs text-orange-600 font-semibold">
            <span>{isCustomerExpanded ? 'Collapse' : 'Edit Details'}</span>
            {isCustomerExpanded ? <ChevronUp className="w-4 h-4 ml-1" /> : <ChevronDown className="w-4 h-4 ml-1" />}
          </div>
        </button>

        {isCustomerExpanded && (
          <div className="p-3.5 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="font-semibold text-gray-600 block mb-0.5">Customer Name</label>
              <input
                type="text"
                value={customer.name}
                onChange={e => setCustomer(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. SENTHIL"
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg focus:border-orange-500 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-600 block mb-0.5">Mobile Number</label>
              <input
                type="tel"
                value={customer.mobile}
                onChange={e => setCustomer(p => ({ ...p, mobile: e.target.value }))}
                placeholder="e.g. 9894278131"
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg focus:border-orange-500 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-600 block mb-0.5">City / Town</label>
              <input
                type="text"
                value={customer.city}
                onChange={e => setCustomer(p => ({ ...p, city: e.target.value }))}
                placeholder="e.g. KOVAI"
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg focus:border-orange-500 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-600 block mb-0.5">Address Line 1</label>
              <input
                type="text"
                value={customer.addressLine1}
                onChange={e => setCustomer(p => ({ ...p, addressLine1: e.target.value }))}
                placeholder="Street address"
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg focus:border-orange-500 text-xs"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-600 block mb-0.5">Address Line 2</label>
              <input
                type="text"
                value={customer.addressLine2}
                onChange={e => setCustomer(p => ({ ...p, addressLine2: e.target.value }))}
                placeholder="Area / landmark"
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg focus:border-orange-500 text-xs"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-600 block mb-0.5">Agent Name (Optional)</label>
              <input
                type="text"
                value={customer.agentName}
                onChange={e => setCustomer(p => ({ ...p, agentName: e.target.value }))}
                placeholder="e.g. Agent name"
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg focus:border-orange-500 text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Product Selection Row by S.No (Removed categories & choose product dropdown) */}
      <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-4 mb-3 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          {/* S.No Input Field */}
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              S.No
            </label>
            <input
              ref={snoInputRef}
              type="text"
              inputMode="numeric"
              list="sno-options"
              value={inputSNo}
              onChange={e => setInputSNo(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddItem();
                }
              }}
              placeholder="e.g. 1, 12, 25"
              className="w-full px-3 py-2 text-xs sm:text-sm font-extrabold text-gray-900 border border-gray-300 rounded-xl focus:border-orange-500 bg-white"
            />
            <datalist id="sno-options">
              {products.map(p => (
                <option key={p.id} value={p.displayId}>
                  #{p.displayId} - {p.name} ({p.unit})
                </option>
              ))}
            </datalist>
          </div>

          {/* Product Name Display */}
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              Product Name
            </label>
            <div
              className={`w-full px-3 py-2 text-xs sm:text-sm rounded-xl border flex items-center justify-between min-h-[38px] transition-all ${
                selectedProduct
                  ? 'bg-orange-50/70 border-orange-200 text-gray-900 font-bold'
                  : 'bg-gray-50 border-gray-200 text-gray-400 font-medium'
              }`}
            >
              {selectedProduct ? (
                <>
                  <span className="truncate pr-2">
                    <span className="text-orange-700 font-black mr-1">#{selectedProduct.displayId}</span>
                    {selectedProduct.name}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-semibold text-gray-600 bg-white px-2 py-0.5 rounded-md border border-orange-200 flex-shrink-0">
                    {selectedProduct.unit}
                  </span>
                </>
              ) : (
                <span className="italic text-gray-400 text-xs">
                  {inputSNo.trim() ? 'Product not found for this S.No' : 'Type S.No (1-151) to select'}
                </span>
              )}
            </div>
          </div>

          {/* Rate Override */}
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              Rate (₹)
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                value={customRate}
                onChange={e => setCustomRate(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddItem();
                  }
                }}
                placeholder="Rate (₹)"
                className="w-full pl-2.5 pr-14 py-2 text-xs font-bold border border-gray-300 rounded-xl focus:border-orange-500"
              />
              <span className="absolute right-2 top-2 text-[10px] text-gray-400 pointer-events-none font-medium">
                {billingMode === 'retail' ? 'Retail' : 'Wholesale'}
              </span>
            </div>
          </div>

          {/* Quantity Stepper with - / + */}
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              Quantity
            </label>
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => setInputQuantity(q => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold flex items-center justify-center text-sm"
              >
                -
              </button>
              <input
                type="number"
                min="1"
                value={inputQuantity}
                onChange={e => setInputQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddItem();
                  }
                }}
                className="w-12 text-center py-1 text-xs font-bold border border-gray-300 rounded-lg focus:border-orange-500"
              />
              <button
                type="button"
                onClick={() => setInputQuantity(q => q + 1)}
                className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold flex items-center justify-center text-sm"
              >
                +
              </button>
            </div>
          </div>

          {/* Add Item Button */}
          <div className="sm:col-span-1">
            <button
              type="button"
              onClick={handleAddItem}
              disabled={!selectedProduct}
              className={`w-full py-2 bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white rounded-xl flex items-center justify-center font-bold text-xs shadow-sm transition ${
                !selectedProduct ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              title="Add to Bill (Press Enter)"
            >
              <Plus className="w-4 h-4 mr-1 sm:mr-0" />
              <span className="sm:hidden text-xs">Add Item</span>
            </button>
          </div>
        </div>
      </div>

      {/* Invoice Items Table (Matches photo!) */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm mb-3 overflow-hidden">
        <div className="px-3.5 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <span className="font-bold text-xs sm:text-sm text-gray-800">
            Bill Items ({items.length})
          </span>
          <span className="text-xs text-gray-500 font-medium">
            Goods: ₹{totals.goodsValue.toFixed(2)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-xs">
            <thead className="bg-gray-50 text-gray-600 font-semibold">
              <tr>
                <th className="py-2 px-2 text-center w-10">S.No</th>
                <th className="py-2 px-2 text-center w-12">ID</th>
                <th className="py-2 px-3 text-left">Product Name</th>
                <th className="py-2 px-2 text-center w-28">Qty</th>
                <th className="py-2 px-2 text-right w-20">Rate</th>
                <th className="py-2 px-2 text-center w-16">Per</th>
                <th className="py-2 px-3 text-right w-24">Amount</th>
                <th className="py-2 px-2 text-center w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-400">
                    No items in this invoice yet. Select products above to start billing!
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={`${item.id}_${idx}`} className="hover:bg-orange-50/40 transition">
                    <td className="py-2 px-2 text-center text-gray-500">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-gray-800">
                      {item.displayId}
                    </td>
                    <td className="py-2 px-3 font-semibold text-gray-900">
                      <div className="flex items-center space-x-1.5">
                        {!item.isDiscountable && (
                          <span className="text-red-500 font-bold" title="Non-Discount Item">*</span>
                        )}
                        <span>{item.productName}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center">
                      <div className="inline-flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateItemQty(idx, item.quantity - 1)}
                          className="w-6 h-6 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={e => handleUpdateItemQty(idx, parseInt(e.target.value) || 1)}
                          className="w-10 text-center text-xs font-bold border border-gray-200 rounded py-0.5"
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateItemQty(idx, item.quantity + 1)}
                          className="w-6 h-6 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={item.rate}
                        onChange={e => handleUpdateItemRate(idx, parseFloat(e.target.value) || 0)}
                        className="w-16 text-right text-xs font-bold border border-gray-200 rounded px-1 py-0.5"
                      />
                    </td>
                    <td className="py-2 px-2 text-center text-gray-500 text-[11px]">
                      {item.per}
                    </td>
                    <td className="py-2 px-3 text-right font-extrabold text-gray-900">
                      ₹{item.amount.toFixed(2)}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1 text-gray-400 hover:text-red-600 rounded transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Calculations & Charges Section (Exactly matching the two cards in the photo!) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        {/* Left Card: DISCOUNTS & DISPATCH DETAILS */}
        <div className="bg-white border border-gray-200 rounded-2xl p-3.5 shadow-sm space-y-3">
          <h4 className="font-bold text-xs uppercase tracking-wider text-gray-500">
            Discounts &amp; Dispatch Details
          </h4>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Discount %
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={discountPercent}
                  onChange={e => setDiscountPercent(parseFloat(e.target.value) || 0)}
                  className="w-full pl-3 pr-6 py-1.5 border border-gray-300 rounded-xl font-bold"
                />
                <Percent className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-2.5" />
              </div>
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Packing % (Default 3%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={packingPercent}
                  onChange={e => setPackingPercent(parseFloat(e.target.value) || 0)}
                  className="w-full pl-3 pr-6 py-1.5 border border-gray-300 rounded-xl font-bold"
                />
                <Percent className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-2.5" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Transport Name
              </label>
              <input
                type="text"
                value={transportName}
                onChange={e => setTransportName(e.target.value)}
                placeholder="e.g. ABT / VRL"
                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Total Cases
              </label>
              <input
                type="number"
                min="0"
                value={totalCases}
                onChange={e => setTotalCases(parseInt(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-bold"
              />
            </div>
          </div>

          <div className="pt-1 text-[11px] text-gray-500 space-y-1 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
            <div className="flex justify-between">
              <span>Discount Items ({totals.discountItemsCount}):</span>
              <span className="font-semibold">₹{totals.discountItemsTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Non-Discount Items ({totals.nonDiscountItemsCount}):</span>
              <span className="font-semibold">₹{totals.nonDiscountItemsTotal.toFixed(2)}</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-green-700 font-semibold">
                <span>Discount Applied:</span>
                <span>-₹{totals.discountAmount.toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Card: BILLING SUMMARY */}
        <div className="bg-white border border-gray-200 rounded-2xl p-3.5 shadow-sm space-y-2 text-xs">
          <h4 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-1">
            Billing Summary
          </h4>

          <div className="flex justify-between py-1 border-b border-gray-100 text-gray-700">
            <span>Goods Value:</span>
            <span className="font-semibold">₹{totals.goodsValue.toFixed(2)}</span>
          </div>

          <div className="flex justify-between py-1 border-b border-gray-100 text-gray-700">
            <span>Discount ({totals.discountPercent}%):</span>
            <span className="font-semibold text-red-600">-₹{totals.discountAmount.toFixed(2)}</span>
          </div>

          <div className="flex justify-between py-1 border-b border-gray-100 text-gray-700">
            <span>Sub-Total:</span>
            <span className="font-semibold">₹{totals.subTotalAfterDiscount.toFixed(2)}</span>
          </div>

          <div className="flex justify-between py-1 border-b border-gray-100 text-gray-700">
            <span>Packing ({totals.packingPercent}%):</span>
            <span className="font-semibold">+₹{totals.packingAmount.toFixed(2)}</span>
          </div>

          {totals.totalTax > 0 && (
            <div className="flex justify-between py-1 border-b border-gray-100 text-gray-700">
              <span>Tax (GST):</span>
              <span className="font-semibold">+₹{totals.totalTax.toFixed(2)}</span>
            </div>
          )}

          <div className="flex justify-between py-1 border-b border-gray-100 text-gray-500 text-[11px]">
            <span>Round Off:</span>
            <span>
              {totals.roundOff >= 0 ? `+₹${totals.roundOff.toFixed(2)}` : `-₹${Math.abs(totals.roundOff).toFixed(2)}`}
            </span>
          </div>

          {/* NET AMOUNT HIGHLIGHT */}
          <div className="p-3 bg-orange-50 border border-orange-200 rounded-xl flex items-center justify-between mt-2">
            <div>
              <span className="block text-[11px] font-bold text-orange-900 uppercase">
                Net Payable Amount
              </span>
              <span className="text-[10px] text-gray-500 italic block mt-0.5">
                {totals.amountInWords}
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-black text-orange-700">
              ₹{totals.netAmount.toFixed(2)}
            </div>
          </div>

          {/* Payment Status & Method Selector */}
          <div className="pt-2 border-t border-gray-100 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-gray-700">Payment Status:</span>
              <div className="flex items-center space-x-1 bg-gray-100 p-0.5 rounded-xl border border-gray-200">
                <button
                  type="button"
                  onClick={() => setPaymentStatus('unpaid')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    paymentStatus === 'unpaid'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  ⏳ Unpaid (QR Code)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentStatus('paid')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    paymentStatus === 'paid'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  ✅ Paid
                </button>
              </div>
            </div>

            {paymentStatus === 'paid' && (
              <div className="flex items-center justify-between text-xs bg-emerald-50/70 p-2 rounded-xl border border-emerald-200 animate-in fade-in">
                <span className="font-bold text-emerald-800">Paid Via:</span>
                <div className="flex items-center space-x-1">
                  {(['upi', 'cash', 'card'] as const).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold uppercase transition ${
                        paymentMethod === m
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-100'
                      }`}
                    >
                      {m === 'upi' ? 'UPI / GPay' : m}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Bottom Bar (Matches photo!) */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-gray-200 p-2.5 sm:p-3 z-20 shadow-lg">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center space-x-2">
            <span className="text-xs text-gray-500 font-medium">Items: {items.length}</span>
            <span className="text-sm sm:text-base font-extrabold text-gray-900">
              ₹{totals.netAmount.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => handleClearBill(false)}
                className="flex items-center justify-center px-3 py-2.5 sm:py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs sm:text-sm border border-gray-300 transition"
                title="Reset bill items"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:mr-1.5" />
                <span className="hidden sm:inline">Reset Bill</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleGenerateInvoice}
              disabled={items.length === 0}
              className="flex-1 sm:flex-initial flex items-center justify-center px-5 sm:px-6 py-2.5 sm:py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-40"
            >
              <FileText className="w-4 h-4 mr-1.5 sm:mr-2" />
              <span>Preview &amp; Generate Invoice</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
