import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Pencil, Plus, Printer, RotateCcw, Trash2, UserPlus } from 'lucide-react';
import { Product } from '../types/product';
import { InvoiceCustomer, InvoiceItem, InvoiceTotals } from '../types/invoice';
import { UnitPicker } from './UnitPicker';

interface BillingViewProps {
  mode: 'wholesale' | 'retail';
  products: Product[];
  invoiceNumber: number;
  invoiceDate: string;
  onInvoiceDateChange: (value: string) => void;
  customer: InvoiceCustomer;
  onCustomerChange: (patch: Partial<InvoiceCustomer>) => void;
  items: InvoiceItem[];
  totals: InvoiceTotals;
  // Add-item row
  searchQuery: string;
  onSearchChange: (query: string, matchedSNo: string) => void;
  selectedProduct: Product | null;
  quantity: number;
  onQuantityChange: (quantity: number) => void;
  rate: string;
  onRateChange: (rate: string) => void;
  onAddItem: () => void;
  // Wholesale: cases are asked for each product; quantity = cases x per case
  cases: string;
  onCasesChange: (value: string) => void;
  perCase: string;
  onPerCaseChange: (value: string) => void;
  unit: string; // what one case holds, e.g. "1 Pkt"
  onUnitChange: (value: string) => void;
  onItemPacking: (index: number, patch: Partial<Pick<InvoiceItem, 'caseNo' | 'noOfCases' | 'perCase' | 'per'>>) => void;
  onItemQuantity: (index: number, quantity: number) => void;
  onItemRate: (index: number, rate: number) => void;
  onRemoveItem: (index: number) => void;
  // Pricing and dispatch
  discountPercent: number;
  onDiscountChange: (value: number) => void;
  packingPercent: number;
  onPackingChange: (value: number) => void;
  // Optional wholesale taxes
  gst: { label: 'CGST' | 'SGST'; rate: number; applied: boolean; onChange: (applied: boolean) => void }[];
  transportName: string;
  onTransportNameChange: (value: string) => void;
  totalCases: number;
  onTotalCasesChange: (value: number) => void;
  // Payment and actions
  onGenerate: () => void;
  onReset: () => void;
  shortcutsEnabled: boolean;
}

const money = (n: number) => `₹${n.toFixed(2)}`;
const card = 'bg-white border border-gray-200 rounded-xl shadow-sm';
const field = 'px-3 py-2 text-sm border border-gray-300 rounded-lg focus:border-orange-500 bg-white';
const stepper = 'w-8 h-8 flex items-center justify-center text-gray-700 hover:bg-gray-100';

const UNITS = ['1 Pkt', '1 Unit', '1 Box', '1 Piece', '1 Bag'];
// A product sold in any other unit keeps it as an extra choice
const unitChoices = (current: string) => (UNITS.includes(current) ? UNITS : [...UNITS, current]);
const unitOptions = (current: string) =>
  unitChoices(current).map(unit => (
    <option key={unit} value={unit}>{unit.replace(/^1\s+/, '')}</option>
  ));

// S.No match first, then product names containing the text
function findProducts(products: Product[], query: string): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const exact = products.filter(p => p.displayId.toLowerCase() === q);
  const byName = products.filter(p => !exact.includes(p) && p.name.toLowerCase().includes(q));
  return [...exact, ...byName].slice(0, 8);
}

export const BillingView: React.FC<BillingViewProps> = props => {
  const {
    products, items, totals, customer, selectedProduct, searchQuery, quantity
  } = props;
  const isWholesale = props.mode === 'wholesale';
  const billName = isWholesale ? 'Estimated Bill' : 'Invoice';
  const entryQuantity = (parseInt(props.cases) || 0) * (parseInt(props.perCase) || 0);
  const casesRef = useRef<HTMLInputElement>(null);
  const perCaseRef = useRef<HTMLInputElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);
  const unitRef = useRef<HTMLButtonElement>(null);
  const rateRef = useRef<HTMLInputElement>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const [highlight, setHighlight] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(false);
  const matches = useMemo(() => findProducts(products, searchQuery), [products, searchQuery]);

  // Ready for typing on opening, and again once a bill is cleared
  const isEmptyBill = items.length === 0;
  useEffect(() => {
    searchRef.current?.focus();
  }, [isEmptyBill]);

  const search = (query: string) => {
    setHighlight(0);
    setListOpen(true);
    props.onSearchChange(query, findProducts(products, query)[0]?.displayId ?? '');
  };

  const choose = (index: number) => {
    const product = matches[index];
    if (!product) return;
    setHighlight(index);
    props.onSearchChange(searchQuery, product.displayId);
  };

  const add = () => {
    if (!selectedProduct) {
      searchRef.current?.focus();
      return;
    }
    if (isWholesale && !(parseInt(props.cases) > 0)) {
      setListOpen(false);
      casesRef.current?.focus();
      return;
    }
    if (isWholesale && !(parseInt(props.perCase) > 0)) {
      perCaseRef.current?.focus();
      return;
    }
    if (isWholesale && !(parseFloat(props.rate) > 0)) {
      rateRef.current?.focus();
      return;
    }
    props.onAddItem();
    setListOpen(false);
    searchRef.current?.focus();
  };

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };

  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!matches.length) return;
      setListOpen(true);
      choose((highlight + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
    } else if (e.key === 'Enter' && !isWholesale && selectedProduct) {
      // Retail: confirm the product first, then Enter on the quantity adds it
      e.preventDefault();
      setListOpen(false);
      quantityRef.current?.select();
    } else {
      onEnter(e);
    }
  };

  // Keyboard shortcuts, off while the bill preview is open
  useEffect(() => {
    if (!props.shortcutsEnabled) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      const actions: Record<string, () => void> = {
        F9: () => { if (items.length) props.onGenerate(); },
        // Escape closes whatever is open before it resets the bill
        Escape: () => {
          if (listOpen && searchQuery) {
            setListOpen(false);
            props.onSearchChange('', '');
          } else if (editingCustomer) {
            setEditingCustomer(false);
          } else {
            props.onReset();
          }
        }
      };
      if (e.key === '/' && !typing) actions['/'] = () => searchRef.current?.focus();
      const action = actions[e.key];
      if (action && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        if (!e.repeat) action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const taxPercent = totals.sgstPercent + totals.cgstPercent + totals.igstPercent;
  const customerFields: [keyof InvoiceCustomer, string][] = [
    ['name', 'Customer name'],
    ['mobile', 'Mobile number'],
    ['addressLine1', 'Address line 1'],
    ['addressLine2', 'Address line 2'],
    ['city', 'City / town'],
    ['agentName', 'Agent name'],
    ...(isWholesale ? [['gstin', 'Customer GSTIN'] as [keyof InvoiceCustomer, string]] : [])
  ];
  const hasCustomer = customerFields.some(([key]) => customer[key]?.trim());
  const closeCustomer = () => {
    setEditingCustomer(false);
    searchRef.current?.focus();
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-2.5 sm:px-4 py-3 sm:py-4 max-lg:pb-20 grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)] gap-4 lg:flex-1 lg:min-h-0 lg:grid-rows-[minmax(0,1fr)]">
      {/* Left: add items and current bill */}
      <div className="flex flex-col gap-4 min-w-0 lg:min-h-0">
        <div className={`${card} p-3.5`}>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-3">
            <div className="col-span-2 sm:flex-1 sm:min-w-56 relative">
              <label htmlFor="retail-search" className="block text-xs font-bold text-gray-800 mb-1">
                Search S.No or Product Name<span className="hidden lg:inline"> (Press /)</span>
              </label>
              <input
                id="retail-search"
                ref={searchRef}
                type="text"
                autoComplete="off"
                role="combobox"
                aria-expanded={listOpen && matches.length > 0}
                aria-controls="retail-matches"
                value={searchQuery}
                onChange={e => search(e.target.value)}
                onKeyDown={onSearchKey}
                onBlur={() => setListOpen(false)}
                placeholder={`Type S.No (1-${products.length}) or product name... (e.g. 1, Lakshmi, Flower Pot)`}
                className={`${field} w-full`}
              />
              {listOpen && searchQuery.trim() && (
                <ul id="retail-matches" role="listbox" className="absolute z-20 mt-1 w-full max-h-72 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-lg text-sm">
                  {matches.length === 0 && <li className="px-3 py-2 text-gray-500">No matching product</li>}
                  {matches.map((p, i) => (
                    <li key={p.id} role="option" aria-selected={i === highlight}>
                      <button
                        type="button"
                        // Keeps focus in the search box so Enter adds the item
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => {
                          choose(i);
                          setListOpen(false);
                          quantityRef.current?.select(); // retail only; absent on wholesale
                        }}
                        className={`w-full flex justify-between gap-3 px-3 py-2 text-left ${i === highlight ? 'bg-orange-50' : 'hover:bg-gray-50'}`}
                      >
                        <span><span className="font-bold text-orange-700 mr-2">#{p.displayId}</span>{p.name}</span>
                        <span className="text-gray-500 flex-shrink-0">{p.unit}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {isWholesale && ([
              ['No. of Case', props.cases, props.onCasesChange, casesRef],
              ['Per Case', props.perCase, props.onPerCaseChange, perCaseRef]
            ] as const).map(([label, value, onChange, ref]) => (
              <label key={label} className="block">
                <span className="block text-xs font-bold text-gray-800 mb-1">{label} *</span>
                <input
                  ref={ref}
                  type="number"
                  min="1"
                  inputMode="numeric"
                  aria-label={`New item ${label}`}
                  value={value}
                  onChange={e => onChange(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && label === 'Per Case' && selectedProduct &&
                        parseInt(props.cases) > 0 && parseInt(value) > 0) {
                      e.preventDefault();
                      unitRef.current?.focus();
                    } else {
                      onEnter(e);
                    }
                  }}
                  placeholder={label}
                  className={`${field} w-full sm:w-24`}
                />
              </label>
            ))}

            {isWholesale && (
              <div>
                <span className="block text-xs font-bold text-gray-800 mb-1">Unit</span>
                <UnitPicker
                  ref={unitRef}
                  value={props.unit}
                  options={unitChoices(props.unit)}
                  onChange={props.onUnitChange}
                  onConfirm={() => rateRef.current?.focus()}
                />
              </div>
            )}

            {isWholesale ? (
              <div>
                <span className="block text-xs font-bold text-gray-800 mb-1">Qty</span>
                <output className="flex items-center justify-center w-full sm:w-20 h-[38px] text-sm font-semibold bg-gray-50 border border-gray-200 rounded-lg">
                  {entryQuantity || '—'}
                </output>
              </div>
            ) : (
            <div>
              <span className="block text-xs font-bold text-gray-800 mb-1">Qty</span>
              <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                <button type="button" aria-label="Less" className={`${stepper} h-[38px]`} onClick={() => props.onQuantityChange(Math.max(1, quantity - 1))}>
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  ref={quantityRef}
                  type="number"
                  min="1"
                  aria-label="Quantity"
                  value={quantity}
                  onChange={e => props.onQuantityChange(Math.max(1, parseInt(e.target.value) || 1))}
                  onKeyDown={onEnter}
                  className="flex-1 min-w-0 sm:flex-none sm:w-14 h-[38px] text-center text-sm font-semibold border-0 p-0"
                />
                <button type="button" aria-label="More" className={`${stepper} h-[38px]`} onClick={() => props.onQuantityChange(quantity + 1)}>
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
            )}

            <label className="block">
              <span className="block text-xs font-bold text-gray-800 mb-1">
                {isWholesale ? `Rate / ${props.unit.replace(/^1\s+/, '')} (₹) *` : 'Rate (₹)'}
              </span>
              <input
                ref={rateRef}
                aria-label="New item rate"
                type="number"
                step="0.01"
                value={props.rate}
                onChange={e => props.onRateChange(e.target.value)}
                onKeyDown={onEnter}
                // Wholesale rates are typed in for one unit; the list price is only a hint
                placeholder={isWholesale && selectedProduct
                  ? `List ${selectedProduct.wholesaleRate ?? selectedProduct.rate ?? ''}`
                  : 'Rate (₹)'}
                className={`${field} w-full ${isWholesale ? 'sm:w-28' : 'sm:w-32'}`}
              />
            </label>

            <button
              type="button"
              onClick={add}
              disabled={!selectedProduct}
              className="col-span-2 h-11 sm:h-[38px] px-4 flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold rounded-lg disabled:opacity-50"
            >
              <span className="hidden lg:inline">[Enter]</span> Add Item <Plus className="w-4 h-4" />
            </button>
          </div>

          {selectedProduct && (
            <p className="mt-2.5 text-xs font-semibold text-gray-800" data-testid="selected-product">
              Selected: #{selectedProduct.displayId} {selectedProduct.name} ({selectedProduct.unit})
            </p>
          )}
        </div>

        <div className={`${card} flex flex-col lg:flex-1 lg:min-h-0 overflow-hidden`}>
          <div className="px-3.5 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200">
            <h3 className="text-sm font-bold text-gray-900">
              Bill Items ({items.length} {items.length === 1 ? 'Item' : 'Items'}) — Current Bill
            </h3>
            <span className="text-sm text-gray-600">
              Total Goods: <span className="font-bold text-gray-900">{money(totals.goodsValue)}</span>
            </span>
          </div>
          <div className="overflow-auto lg:flex-1 lg:min-h-0">
            <table className={`stack-table ${isWholesale ? '' : 'stack-compact'} min-w-full text-sm`}>
              <thead className="bg-gray-50 text-gray-600 text-xs sticky top-0">
                <tr>
                  <th className="py-2.5 px-3 text-left">S.No</th>
                  {!isWholesale && <th className="py-2.5 px-3 text-left">Code/ID</th>}
                  <th className="py-2.5 px-3 text-left">Product Name</th>
                  {isWholesale && (
                    <>
                      <th className="py-2.5 px-1 text-left">Case No.</th>
                      <th className="py-2.5 px-1 text-center">No. of Case</th>
                      <th className="py-2.5 px-1 text-center">Per Case</th>
                    </>
                  )}
                  {!isWholesale && <th className="py-2.5 px-3 text-left">Unit</th>}
                  <th className={`py-2.5 text-center ${isWholesale ? 'px-1' : 'px-3'}`}>Qty</th>
                  <th className={`py-2.5 text-left ${isWholesale ? 'px-1' : 'px-3'}`}>{isWholesale ? 'Rate/Unit' : 'Rate (₹)'}</th>
                  <th className="py-2.5 px-3 text-right">Net Amount</th>
                  <th className="py-2.5 px-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.length === 0 && (
                  <tr>
                    <td data-wide colSpan={isWholesale ? 9 : 8} className="py-10 text-center text-gray-400">
                      No items yet. Search a product above and press Enter.
                    </td>
                  </tr>
                )}
                {items.map((item, i) => (
                  <tr key={`${item.id}_${i}`} className="hover:bg-orange-50/40">
                    <td data-skip className="py-1.5 px-3 text-gray-500">{String(i + 1).padStart(2, '0')}</td>
                    {!isWholesale && <td data-skip className="py-1.5 px-3 font-bold text-gray-900">{item.displayId}</td>}
                    <td data-wide className="py-1.5 px-3 text-gray-900 max-lg:font-bold">
                      {!item.isDiscountable && <span className="text-red-500 font-bold mr-1" title="Non-Discount Item">*</span>}
                      {item.productName}
                      {isWholesale && (
                        <div className="text-[11px] text-gray-500 whitespace-nowrap">#{item.displayId}</div>
                      )}
                    </td>
                    {!isWholesale && <td data-label="Unit" className="py-1.5 px-3 text-gray-600 whitespace-nowrap">{item.per}</td>}
                    {isWholesale && (
                      <>
                        <td data-label="Case No." className="py-1.5 px-1">
                          <input
                            type="text"
                            aria-label="Case No."
                            value={item.caseNo || ''}
                            onChange={e => props.onItemPacking(i, { caseNo: e.target.value })}
                            className="w-24 text-sm border border-gray-200 rounded-lg px-2 py-1"
                          />
                        </td>
                        {(['noOfCases', 'perCase'] as const).map(key => (
                          <td
                            key={key}
                            data-label={key === 'noOfCases' ? 'No. of Case' : 'Per Case'}
                            className="py-1.5 px-1 text-center whitespace-nowrap"
                          >
                            <div className="flex items-center justify-center max-lg:justify-start">
                            <input
                              type="number"
                              min="1"
                              aria-label={key === 'noOfCases' ? 'No. of Case' : 'Per Case'}
                              value={item[key] ?? ''}
                              onChange={e => props.onItemPacking(i, { [key]: parseInt(e.target.value) || undefined })}
                              className="w-14 text-sm text-center border border-gray-200 rounded-lg px-1 py-1"
                            />
                            {key === 'perCase' && (
                              <select
                                aria-label={`Unit of ${item.productName}`}
                                value={item.per}
                                onChange={e => props.onItemPacking(i, { per: e.target.value })}
                                className="ml-1 text-sm border border-gray-200 rounded-lg px-1 py-1 bg-white"
                              >
                                {unitOptions(item.per)}
                              </select>
                            )}
                            </div>
                          </td>
                        ))}
                      </>
                    )}
                    <td data-label="Qty" className={`py-1.5 text-center ${isWholesale ? 'px-1' : 'px-3'}`}>
                      {isWholesale ? (
                        <input
                          type="number"
                          min="1"
                          aria-label={`Quantity of ${item.productName}`}
                          value={item.quantity}
                          onChange={e => props.onItemQuantity(i, parseInt(e.target.value) || 1)}
                          className="w-14 text-sm text-center border border-gray-200 rounded-lg px-1 py-1"
                        />
                      ) : (
                      <div className="inline-flex items-center border border-gray-200 rounded-lg overflow-hidden">
                        <button type="button" aria-label="Less" className={stepper} onClick={() => props.onItemQuantity(i, item.quantity - 1)}>
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          aria-label={`Quantity of ${item.productName}`}
                          value={item.quantity}
                          onChange={e => props.onItemQuantity(i, parseInt(e.target.value) || 1)}
                          className="w-10 lg:w-12 h-8 text-center text-sm border-x border-y-0 border-gray-200 p-0"
                        />
                        <button type="button" aria-label="More" className={stepper} onClick={() => props.onItemQuantity(i, item.quantity + 1)}>
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      )}
                    </td>
                    <td data-label={isWholesale ? 'Rate/Unit' : 'Rate (₹)'} className={`py-1.5 ${isWholesale ? 'px-1' : 'px-3'}`}>
                      <input
                        type="number"
                        step="0.01"
                        aria-label={`Rate of ${item.productName}`}
                        value={item.rate}
                        onChange={e => props.onItemRate(i, parseFloat(e.target.value) || 0)}
                        className={`${isWholesale ? 'w-20' : 'w-24'} text-sm border border-gray-200 rounded-lg px-2 py-1`}
                      />
                    </td>
                    <td data-label="Net Amount" className="py-1.5 px-3 text-right font-bold text-gray-900">{money(item.amount)}</td>
                    <td data-label="Remove" className="py-1.5 px-3 text-center">
                      <button type="button" aria-label={`Remove ${item.productName}`} onClick={() => props.onRemoveItem(i)} className="p-1.5 text-gray-500 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right: bill, customer and payment */}
      <div className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto">
        <div className={`${card} p-3.5`}>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200">
            <span className="bg-orange-600 text-white text-sm font-bold rounded-md px-2.5 py-1">
              {billName} #{String(props.invoiceNumber).padStart(5, '0')}
            </span>
            <div className="flex items-center gap-3 text-sm text-gray-600">
              <label className="flex items-center gap-1">
                Date:
                <input
                  type="text"
                  value={props.invoiceDate}
                  onChange={e => props.onInvoiceDateChange(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="w-24 text-sm font-semibold text-gray-900 border-0 border-b border-dashed border-gray-300 p-0 bg-transparent"
                />
              </label>
              <span>Type: <span className="font-semibold text-gray-900 capitalize">{props.mode}</span></span>
            </div>
          </div>

          <div className="pt-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base font-bold text-gray-900 truncate">{customer.name || 'Walk-in Customer'}</div>
              {hasCustomer && (
                <div className="text-sm text-gray-600">
                  Phone: {customer.mobile || '—'}{customer.city ? ` • ${customer.city}` : ''}
                </div>
              )}
            </div>
            {/* "Enter Details" until something is typed, then an edit icon */}
            {editingCustomer ? (
              <button
                type="button"
                onClick={closeCustomer}
                className="flex-shrink-0 px-6 py-2 rounded-lg text-sm font-semibold text-gray-800 bg-gray-50 border border-gray-300 hover:bg-gray-100"
              >
                Done
              </button>
            ) : hasCustomer ? (
              <button
                type="button"
                aria-label="Edit customer details"
                title="Edit customer details"
                onClick={() => setEditingCustomer(true)}
                className="flex-shrink-0 p-2.5 rounded-lg border border-gray-300 text-gray-800 hover:bg-orange-50 hover:text-orange-700"
              >
                <Pencil className="w-6 h-6" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditingCustomer(true)}
                className="flex items-center gap-1.5 flex-shrink-0 px-3 py-2 rounded-lg text-sm font-semibold bg-orange-600 hover:bg-orange-700 text-white shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
              >
                <UserPlus className="w-4 h-4" /> Enter Details
              </button>
            )}
          </div>

          {editingCustomer && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {customerFields.map(([key, label], i) => (
                <input
                  key={key}
                  autoFocus={i === 0}
                  type={key === 'mobile' ? 'tel' : 'text'}
                  aria-label={label}
                  placeholder={label}
                  value={customer[key] ?? ''}
                  onChange={e => props.onCustomerChange({ [key]: e.target.value })}
                  onKeyDown={e => { if (e.key === 'Enter') closeCustomer(); }}
                  className={`${field} text-xs`}
                />
              ))}
            </div>
          )}

        </div>

        <div className={`${card} p-3.5 text-sm`}>
          <h3 className="font-bold text-gray-900 mb-2">Summary Breakdown</h3>
          <dl className="space-y-2 text-gray-600">
            <div className="flex justify-between"><dt>Goods Total</dt><dd className="font-semibold text-gray-900">{money(totals.goodsValue)}</dd></div>
            {isWholesale ? (
              <>
                {props.gst.map(({ label, rate, applied, onChange }) => (
                  <div key={label} className="flex justify-between items-center">
                    <dt>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={applied}
                          onChange={e => onChange(e.target.checked)}
                          className="w-4 h-4 accent-orange-600"
                        />
                        {label} ({rate}%)
                      </label>
                    </dt>
                    <dd className={`font-semibold ${applied ? 'text-gray-900' : 'text-gray-400'}`}>
                      {money(label === 'CGST' ? totals.cgstAmount : totals.sgstAmount)}
                    </dd>
                  </div>
                ))}
                {totals.igstAmount > 0 && (
                  <div className="flex justify-between">
                    <dt>IGST ({totals.igstPercent}%)</dt>
                    <dd className="font-semibold text-gray-900">{money(totals.igstAmount)}</dd>
                  </div>
                )}
              </>
            ) : (
              <div className="flex justify-between"><dt>Tax / Cess ({taxPercent}%)</dt><dd className="font-semibold text-gray-900">{money(totals.totalTax)}</dd></div>
            )}
            <div className="flex justify-between">
              <dt>Round Off</dt>
              <dd className="font-semibold text-emerald-700">{totals.roundOff < 0 ? '-' : '+'}{money(Math.abs(totals.roundOff))}</dd>
            </div>
            <div className="flex justify-between items-center">
              <dt>Discount (%)</dt>
              <dd className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  aria-label="Discount percent"
                  value={props.discountPercent}
                  onChange={e => props.onDiscountChange(parseFloat(e.target.value) || 0)}
                  className="w-16 text-sm border border-gray-300 rounded-lg px-2 py-1"
                />
                <span className="min-w-20 text-right font-semibold text-gray-900">-{money(totals.discountAmount)}</span>
              </dd>
            </div>
            <div className="flex justify-between items-center">
              <dt className="flex items-center gap-1.5">
                Packing
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  aria-label="Packing percent"
                  value={props.packingPercent}
                  onChange={e => props.onPackingChange(parseFloat(e.target.value) || 0)}
                  className="w-16 text-sm border border-gray-300 rounded-lg px-2 py-1"
                />
                %
              </dt>
              <dd className="font-semibold text-gray-900">{money(totals.packingAmount)}</dd>
            </div>
          </dl>

          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-orange-700">Dispatch details</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input type="text" aria-label="Transport name" placeholder="Transport name" value={props.transportName} onChange={e => props.onTransportNameChange(e.target.value)} className={`${field} text-xs`} />
              <input type="number" min="0" aria-label="Total cases" placeholder="Total cases" value={props.totalCases || ''} onChange={e => props.onTotalCasesChange(parseInt(e.target.value) || 0)} className={`${field} text-xs`} />
            </div>
          </details>

          <div className="mt-3 pt-3 border-t border-gray-200 flex items-center justify-between gap-2">
            <span className="font-bold text-gray-900">GRAND TOTAL TO PAY</span>
            <span className="text-2xl font-black text-emerald-700" data-testid="grand-total">{money(totals.netAmount)}</span>
          </div>

          <button
            type="button"
            onClick={props.onGenerate}
            disabled={items.length === 0}
            className="mt-3 w-full py-2.5 flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-lg disabled:opacity-40"
          >
            <Printer className="w-4 h-4" /> <span className="hidden lg:inline">[F9]</span> Preview &amp; Generate {billName} (Print)
          </button>
          <button
            type="button"
            onClick={props.onReset}
            className="mt-2 w-full py-2 flex items-center justify-center gap-2 border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold rounded-lg"
          >
            <RotateCcw className="w-4 h-4" /> <span className="hidden lg:inline">[Esc]</span> Reset Bill
          </button>

        </div>
      </div>

      {items.length > 0 && (
        <div className="lg:hidden fixed bottom-14 inset-x-0 z-30 flex items-center justify-between gap-3 px-3 py-2 bg-white border-t border-gray-200 shadow-[0_-2px_8px_rgba(0,0,0,0.06)]">
          <div>
            <div className="text-[11px] text-gray-500">{items.length} {items.length === 1 ? 'item' : 'items'}</div>
            <div className="text-lg font-black text-emerald-700 leading-tight">{money(totals.netAmount)}</div>
          </div>
          <button type="button" onClick={props.onGenerate} className="h-11 px-5 flex items-center gap-2 bg-orange-600 text-white text-sm font-bold rounded-lg">
            <Printer className="w-4 h-4" /> Preview Bill
          </button>
        </div>
      )}
    </div>
  );
};
