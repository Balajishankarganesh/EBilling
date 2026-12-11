export interface InvoiceCustomer {
  name: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  mobile: string;
  gstin?: string;
  agentName?: string;
}

export interface InvoiceItem {
  id: string; // product internal id
  displayId: string;
  productName: string;
  quantity: number;
  rate: number;
  per: string;
  amount: number;
  isDiscountable: boolean;
  // Wholesale packing details (optional)
  caseNo?: string;
  noOfCases?: number;
  perCase?: number;
  ratePerCase?: boolean; // only on bills saved while rates were entered per case
}

export interface InvoiceTotals {
  goodsValue: number;
  discountPercent: number;
  discountAmount: number;
  discountItemsCount: number;
  discountItemsTotal: number;
  nonDiscountItemsCount: number;
  nonDiscountItemsTotal: number;
  subTotalAfterDiscount: number;
  transportCharges: number;
  totalCases: number;
  packingPercent: number;
  packingAmount: number;
  sgstPercent: number;
  sgstAmount: number;
  cgstPercent: number;
  cgstAmount: number;
  igstPercent: number;
  igstAmount: number;
  totalTax: number;
  subTotalWithTaxAndPacking: number;
  roundOff: number;
  netAmount: number;
  amountInWords: string;
}

export interface InvoiceData {
  invoiceNumber: number;
  invoiceDate: string; // DD-MM-YYYY or YYYY-MM-DD
  billingMode?: 'wholesale' | 'retail';
  paymentStatus?: 'unpaid' | 'paid';
  payments?: { amount: number; date: string }[]; // part payments received (ISO date)
  paymentMethod?: 'upi' | 'cash' | 'gpay' | 'phonepe' | 'card';
  customer: InvoiceCustomer;
  items: InvoiceItem[];
  totals: InvoiceTotals;
  transport?: string;
  totalCases?: number;
  createdAt?: string;
  updatedAt?: string;
}
