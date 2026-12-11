export interface BusinessSettings {
  shopName: string;
  ownerName?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  gstin?: string;
  mobile: string;
  phone?: string;
  email?: string;
  logoUrl?: string; // base64 data URI

  // Invoice configuration
  nextInvoiceNumber: number; // default 1
  defaultBillingMode?: 'wholesale' | 'retail'; // default 'wholesale'
  defaultRetailMarkupPercent?: number; // default 30
  upiId?: string; // UPI ID for payment QR code (e.g. 9159017999@okbizaxis)
  upiQrEnabled?: boolean; // default true
  defaultPackingPercent: number; // default 3.0
  sgstPercent: number; // default 0.0
  cgstPercent: number; // default 0.0
  igstPercent: number; // default 0.0
  hsnCode: string; // default "3604"
  termsAndConditions: string; // e.g. "SUBJECT TO SIVAKASI-JURISDICATION ONLY. GOODS ONCE SOLD CAN'T TAKEN BACK"
  taxExemptionNote: string; // e.g. "BELOW TURN-OVER LIMIT. (NO TAX COLLECTED.) {NON-TAX PAYER}."
  signatureText: string; // e.g. "Authorized Signature"

  // Printed on the wholesale bill
  bankName?: string;
  bankAccountNo?: string;
  bankIfsc?: string;
  interestNote?: string;
  wholesaleCgstPercent?: number; // default 9
  wholesaleSgstPercent?: number; // default 9
}

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  shopName: "SELVI CRACKERS BAZZAR",
  ownerName: "Elangovan",
  addressLine1: "3/1466-1A, SRINIVASA NAGAR",
  addressLine2: "SATTUR MAIN ROAD",
  city: "SIVAKASI",
  state: "TAMIL NADU",
  pincode: "626123",
  gstin: "33ACQFS5096J1ZG",
  mobile: "94421-36010",
  phone: "63829-68313",
  email: "elangovansvks@gmail.com",
  logoUrl: "",

  nextInvoiceNumber: 1,
  defaultBillingMode: 'wholesale',
  defaultRetailMarkupPercent: 30,
  upiId: '9159017999@okbizaxis',
  upiQrEnabled: true,
  defaultPackingPercent: 3.0,
  sgstPercent: 0.0,
  cgstPercent: 0.0,
  igstPercent: 0.0,
  hsnCode: "3604",
  termsAndConditions: "SUBJECT TO SIVAKASI-JURISDICATION ONLY. GOODS ONCE SOLD CAN'T TAKEN BACK",
  taxExemptionNote: "BELOW TURN-OVER LIMIT. (NO TAX COLLECTED.) {NON-TAX PAYER}.",
  signatureText: "Authorized Signature",
  bankName: 'BANK OF BARODA',
  bankAccountNo: '33090500007278',
  bankIfsc: 'BARB0SIVAKA',
  interestNote: 'Interest @ 18% p.a charged on the bills not paid on date.',
  wholesaleCgstPercent: 9,
  wholesaleSgstPercent: 9
};
