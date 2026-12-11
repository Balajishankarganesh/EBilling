import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Product } from '../types/product';
import { BusinessSettings } from '../types/business';
import { InvoiceCustomer, InvoiceItem, InvoiceData, InvoiceTotals } from '../types/invoice';
import { calculateInvoiceTotals, round2 } from '../utils/calculations';
import { generateInvoicePDF } from '../utils/pdfGenerator';
import jsPDF from 'jspdf';
import { readStored, writeStored } from '../utils/draft';
import { BillingView } from './BillingView';

// The rate is the price of one unit (Pkt, Box, ...), so the amount is quantity x rate
const withAmount = (item: InvoiceItem): InvoiceItem => ({ ...item, amount: round2(item.quantity * item.rate) });

// An unfinished bill may still hold a price per case; convert it to a price per unit
const toUnitRate = (item: InvoiceItem): InvoiceItem =>
  item.ratePerCase && item.perCase
    ? withAmount({ ...item, rate: round2(item.rate / item.perCase), ratePerCase: undefined })
    : item;

// An unfinished bill, kept separately for wholesale and retail
interface BillDraft {
  savedOn: string;
  invoiceDate: string;
  customer: InvoiceCustomer;
  items: InvoiceItem[];
  discountPercent: number;
  packingPercent: number;
  transportCharges: number;
  totalCases: number;
  transportName: string;
  applyCgst?: boolean;
  applySgst?: boolean;
}

interface BillingScreenProps {
  products: Product[];
  businessSettings: BusinessSettings;
  billingMode: 'wholesale' | 'retail';
  currentInvoiceNumber: number;
  onRefreshInvoiceNumber: () => Promise<void>;
  onOpenPreview: (pdf: jsPDF, invoice: InvoiceData) => void;
  resetTrigger?: number;
  shortcutsEnabled?: boolean; // false while the bill preview is open
}

export const BillingScreen: React.FC<BillingScreenProps> = ({
  products,
  businessSettings,
  billingMode,
  currentInvoiceNumber,
  onOpenPreview,
  resetTrigger,
  shortcutsEnabled = true
}) => {
  const draftKey = `billDraft:${billingMode}`;
  const [draft] = useState(() => readStored<BillDraft>('local', draftKey));

  // Customer details (clean by default)
  const [customer, setCustomer] = useState<InvoiceCustomer>(draft?.customer ?? {
    name: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    mobile: '',
    gstin: '',
    agentName: ''
  });

  // Invoice Details
  const getTodayFormatted = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  // A draft from an earlier day gets today's date
  const [invoiceDate, setInvoiceDate] = useState<string>(
    draft && draft.savedOn === getTodayFormatted() ? draft.invoiceDate : getTodayFormatted()
  );

  // Invoice items
  const [items, setItems] = useState<InvoiceItem[]>(() => draft?.items.map(toUnitRate) ?? []);

  const [searchQuery, setSearchQuery] = useState<string>('');

  // Calculation parameters
  const [discountPercent, setDiscountPercent] = useState<number>(draft?.discountPercent ?? 0);
  const [packingPercent, setPackingPercent] = useState<number>(
    draft?.packingPercent ?? businessSettings.defaultPackingPercent ?? 3.0
  );
  const [transportCharges, setTransportCharges] = useState<number>(draft?.transportCharges ?? 0);
  const [totalCases, setTotalCases] = useState<number>(draft?.totalCases ?? 0);
  const [transportName, setTransportName] = useState<string>(draft?.transportName ?? '');
  // Wholesale GST is optional on each bill; on unless unticked
  const [applyCgst, setApplyCgst] = useState<boolean>(draft?.applyCgst ?? true);
  const [applySgst, setApplySgst] = useState<boolean>(draft?.applySgst ?? true);

  // Product selection row state (by S.No)
  const [inputSNo, setInputSNo] = useState<string>('');
  const [inputQuantity, setInputQuantity] = useState<number>(1);
  const [customRate, setCustomRate] = useState<string>('');

  // Wholesale asks for cases when adding a product; quantity = cases x per case
  const isWholesale = billingMode === 'wholesale';
  const [inputCases, setInputCases] = useState<string>('');
  const [inputPerCase, setInputPerCase] = useState<string>('');
  const [inputUnit, setInputUnit] = useState<string>('1 Box'); // e.g. "1 Pkt"
  const entryCases = Math.max(0, parseInt(inputCases) || 0);
  const entryPerCase = Math.max(0, parseInt(inputPerCase) || 0);

  // Update packing percent if business settings change
  const lastDefaultPacking = useRef(businessSettings.defaultPackingPercent);
  useEffect(() => {
    if (lastDefaultPacking.current === businessSettings.defaultPackingPercent) return;
    lastDefaultPacking.current = businessSettings.defaultPackingPercent;
    if (businessSettings.defaultPackingPercent !== undefined) {
      setPackingPercent(businessSettings.defaultPackingPercent);
    }
  }, [businessSettings.defaultPackingPercent]);

  // Auto-refresh / clear all items when resetTrigger updates after finalizing invoice
  // Only a new trigger clears the bill; remounting must not wipe a restored draft
  const lastResetTrigger = useRef(resetTrigger);
  useEffect(() => {
    if (resetTrigger !== lastResetTrigger.current) {
      lastResetTrigger.current = resetTrigger;
      setItems([]);
      setDiscountPercent(0);
      setTransportCharges(0);
      setTotalCases(0);
      setTransportName('');
      setApplyCgst(true);
      setApplySgst(true);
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
      setSearchQuery('');
      setInputQuantity(1);
      setInputCases('');
      setInputPerCase('');
      setCustomRate('');
    }
  }, [resetTrigger]);

  // Save the unfinished bill on every change; remove it once the bill is empty
  useEffect(() => {
    const hasWork =
      items.length > 0 ||
      Object.values(customer).some(Boolean) ||
      Boolean(discountPercent || transportCharges || totalCases || transportName);
    const next: BillDraft = {
      savedOn: getTodayFormatted(),
      invoiceDate,
      customer,
      items,
      discountPercent,
      packingPercent,
      transportCharges,
      totalCases,
      transportName,
      applyCgst,
      applySgst
    };
    writeStored('local', draftKey, hasWork ? next : null);
  }, [
    draftKey, invoiceDate, customer, items,
    discountPercent, packingPercent, transportCharges, totalCases, transportName,
    applyCgst, applySgst
  ]);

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

  // A newly selected product starts with its own unit
  useEffect(() => {
    if (selectedProduct) setInputUnit(selectedProduct.unit || '1 Box');
  }, [selectedProduct]);

  // Retail pre-fills the rate of the selected product; wholesale rates are typed in
  useEffect(() => {
    if (selectedProduct && !isWholesale) {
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
      // Wholesale bills have their own GST rates, each of which can be left off
      sgstPercent: billingMode === 'wholesale'
        ? (applySgst ? businessSettings.wholesaleSgstPercent : 0)
        : businessSettings.sgstPercent,
      cgstPercent: billingMode === 'wholesale'
        ? (applyCgst ? businessSettings.wholesaleCgstPercent : 0)
        : businessSettings.cgstPercent,
      igstPercent: businessSettings.igstPercent
    });
  }, [items, discountPercent, packingPercent, transportCharges, totalCases, businessSettings, billingMode, applyCgst, applySgst]);

  // Add Item to Invoice
  const handleAddItem = () => {
    // The view moves the cursor to whatever is still missing
    if (!selectedProduct || (isWholesale && (!entryCases || !entryPerCase || !(parseFloat(customRate) > 0)))) return;

    const defaultModeRate = getProductRateForMode(selectedProduct, billingMode);
    const rateVal = customRate !== '' ? parseFloat(customRate) : defaultModeRate;
    const qty = isWholesale ? entryCases * entryPerCase : Math.max(1, inputQuantity);

    // Wholesale rows merge only when they are packed the same way
    const existingIndex = items.findIndex(i =>
      i.id === selectedProduct.id &&
      (!isWholesale || (Boolean(i.noOfCases) && i.perCase === entryPerCase && i.per === inputUnit))
    );
    if (existingIndex >= 0) {
      const updated = [...items];
      const newQty = updated[existingIndex].quantity + qty;
      updated[existingIndex] = withAmount({
        ...updated[existingIndex],
        quantity: newQty,
        noOfCases: isWholesale ? (updated[existingIndex].noOfCases ?? 0) + entryCases : undefined,
        rate: rateVal
      });
      setItems(updated);
    } else {
      const newItem: InvoiceItem = {
        id: selectedProduct.id,
        displayId: selectedProduct.displayId,
        productName: selectedProduct.name,
        quantity: qty,
        rate: rateVal,
        per: isWholesale ? inputUnit : selectedProduct.unit || '1 Box',
        amount: 0,
        isDiscountable: selectedProduct.isDiscountable,
        ...(isWholesale && { noOfCases: entryCases, perCase: entryPerCase })
      };
      setItems(prev => [...prev, withAmount(newItem)]);
    }

    // Reset picker & refocus S.No
    setSearchQuery('');
    setInputQuantity(1);
    setInputCases('');
    setInputPerCase('');
    setInputSNo('');
    setCustomRate('');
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
      // Cases follow a manually changed quantity only when it fills whole cases
      const cases = item.perCase ? newQty / item.perCase : 0;
      copy[index] = withAmount({
        ...item,
        quantity: newQty,
        noOfCases: cases && Number.isInteger(cases) ? cases : undefined
      });
      return copy;
    });
  };

  // Modify item rate directly
  const handleUpdateItemRate = (index: number, newRate: number) => {
    setItems(prev => {
      const copy = [...prev];
      const item = copy[index];
      copy[index] = withAmount({ ...item, rate: newRate });
      return copy;
    });
  };

  // Wholesale packing details; entering cases and per-case also sets the quantity
  const handleUpdateItemPacking = (
    index: number,
    patch: Partial<Pick<InvoiceItem, 'caseNo' | 'noOfCases' | 'perCase' | 'per'>>
  ) => {
    setItems(prev => prev.map((item, i) => {
      if (i !== index) return item;
      const next = { ...item, ...patch };
      if (('noOfCases' in patch || 'perCase' in patch) && next.noOfCases && next.perCase) {
        next.quantity = next.noOfCases * next.perCase;
      }
      return withAmount(next);
    }));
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
    setApplyCgst(true);
    setApplySgst(true);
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
    setSearchQuery('');
    setInputQuantity(1);
    setInputCases('');
    setInputPerCase('');
    setCustomRate('');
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
      // Bills start unpaid (QR code printed); they are marked paid in the preview or History
      paymentStatus: 'unpaid',
      paymentMethod: 'upi',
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
    <BillingView
      mode={billingMode}
      products={products}
      invoiceNumber={currentInvoiceNumber}
      invoiceDate={invoiceDate}
      onInvoiceDateChange={setInvoiceDate}
      customer={customer}
      onCustomerChange={patch => setCustomer(prev => ({ ...prev, ...patch }))}
      items={items}
      totals={totals}
      searchQuery={searchQuery}
      onSearchChange={(query, sNo) => {
        setSearchQuery(query);
        setInputSNo(sNo);
      }}
      selectedProduct={selectedProduct}
      quantity={inputQuantity}
      onQuantityChange={setInputQuantity}
      cases={inputCases}
      onCasesChange={setInputCases}
      perCase={inputPerCase}
      onPerCaseChange={setInputPerCase}
      unit={inputUnit}
      onUnitChange={setInputUnit}
      rate={customRate}
      onRateChange={setCustomRate}
      onAddItem={handleAddItem}
      onItemQuantity={handleUpdateItemQty}
      onItemPacking={handleUpdateItemPacking}
      onItemRate={handleUpdateItemRate}
      onRemoveItem={handleRemoveItem}
      discountPercent={discountPercent}
      onDiscountChange={setDiscountPercent}
      packingPercent={packingPercent}
      onPackingChange={setPackingPercent}
      gst={[
        { label: 'CGST', rate: businessSettings.wholesaleCgstPercent ?? 0, applied: applyCgst, onChange: setApplyCgst },
        { label: 'SGST', rate: businessSettings.wholesaleSgstPercent ?? 0, applied: applySgst, onChange: setApplySgst }
      ]}
      transportName={transportName}
      onTransportNameChange={setTransportName}
      totalCases={totalCases}
      onTotalCasesChange={setTotalCases}
      onGenerate={handleGenerateInvoice}
      onReset={() => handleClearBill(false)}
      shortcutsEnabled={shortcutsEnabled}
    />
  );
};
