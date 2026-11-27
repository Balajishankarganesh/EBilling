import { InvoiceItem, InvoiceTotals } from '../types/invoice';
import { numberToWords } from './numberToWords';

export interface CalculationInput {
  items: InvoiceItem[];
  discountPercent: number; // e.g. 0 or 10.5
  packingPercent: number; // e.g. 3.0
  transportCharges?: number;
  totalCases?: number;
  sgstPercent?: number;
  cgstPercent?: number;
  igstPercent?: number;
}

/**
 * Rounds to 2 decimal places safely using paise (integer arithmetic)
 */
export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function calculateInvoiceTotals(input: CalculationInput): InvoiceTotals {
  const {
    items,
    discountPercent = 0,
    packingPercent = 3.0,
    transportCharges = 0,
    totalCases = 0,
    sgstPercent = 0,
    cgstPercent = 0,
    igstPercent = 0
  } = input;

  let discountItemsCount = 0;
  let discountItemsTotal = 0;
  let nonDiscountItemsCount = 0;
  let nonDiscountItemsTotal = 0;

  for (const item of items) {
    const lineAmount = round2(item.quantity * item.rate);
    if (item.isDiscountable) {
      discountItemsCount += 1;
      discountItemsTotal = round2(discountItemsTotal + lineAmount);
    } else {
      nonDiscountItemsCount += 1;
      nonDiscountItemsTotal = round2(nonDiscountItemsTotal + lineAmount);
    }
  }

  const goodsValue = round2(discountItemsTotal + nonDiscountItemsTotal);

  // Discount applies to discountable items only
  const validDiscountPercent = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const discountAmount = round2((discountItemsTotal * validDiscountPercent) / 100);

  const subTotalAfterDiscount = round2(goodsValue - discountAmount);

  // Packing charges apply on subtotal after discount
  const validPackingPercent = Math.max(0, Number(packingPercent) || 0);
  const packingAmount = round2((subTotalAfterDiscount * validPackingPercent) / 100);

  const safeTransport = Math.max(0, Number(transportCharges) || 0);

  // Taxes
  const taxableBase = round2(subTotalAfterDiscount + packingAmount + safeTransport);
  const safeSgstPercent = Math.max(0, Number(sgstPercent) || 0);
  const safeCgstPercent = Math.max(0, Number(cgstPercent) || 0);
  const safeIgstPercent = Math.max(0, Number(igstPercent) || 0);

  const sgstAmount = round2((taxableBase * safeSgstPercent) / 100);
  const cgstAmount = round2((taxableBase * safeCgstPercent) / 100);
  const igstAmount = round2((taxableBase * safeIgstPercent) / 100);
  const totalTax = round2(sgstAmount + cgstAmount + igstAmount);

  const subTotalWithTaxAndPacking = round2(taxableBase + totalTax);

  // Round off to nearest whole rupee
  const netAmount = Math.round(subTotalWithTaxAndPacking);
  const roundOff = round2(netAmount - subTotalWithTaxAndPacking);

  const amountInWords = numberToWords(netAmount);

  return {
    goodsValue,
    discountPercent: validDiscountPercent,
    discountAmount,
    discountItemsCount,
    discountItemsTotal,
    nonDiscountItemsCount,
    nonDiscountItemsTotal,
    subTotalAfterDiscount,
    transportCharges: safeTransport,
    totalCases: Math.max(0, Number(totalCases) || 0),
    packingPercent: validPackingPercent,
    packingAmount,
    sgstPercent: safeSgstPercent,
    sgstAmount,
    cgstPercent: safeCgstPercent,
    cgstAmount,
    igstPercent: safeIgstPercent,
    igstAmount,
    totalTax,
    subTotalWithTaxAndPacking,
    roundOff,
    netAmount,
    amountInWords
  };
}
