import { InvoiceData } from '../types/invoice';
import { round2 } from './calculations';

// A bill marked "paid" is paid in full. Otherwise `payments` holds any part payments,
// so older bills without that list keep working.

export function amountPaid(inv: InvoiceData): number {
  const net = inv.totals?.netAmount || 0;
  if (inv.paymentStatus === 'paid') return net;
  const received = (inv.payments ?? []).reduce((sum, p) => sum + p.amount, 0);
  return round2(Math.min(received, net));
}

export const balanceDue = (inv: InvoiceData): number => round2((inv.totals?.netAmount || 0) - amountPaid(inv));

export type PaymentState = 'paid' | 'partial' | 'unpaid';

export function paymentState(inv: InvoiceData): PaymentState {
  if (inv.paymentStatus === 'paid') return 'paid';
  return amountPaid(inv) > 0 ? 'partial' : 'unpaid';
}

/** The bill with one more payment; it becomes "paid" once nothing is left to pay */
export function withPayment(inv: InvoiceData, amount: number, date = new Date()): InvoiceData {
  const received = round2(Math.min(amount, balanceDue(inv)));
  if (received <= 0) return inv;
  const settled = round2(balanceDue(inv) - received) <= 0;
  return {
    ...inv,
    payments: [...(inv.payments ?? []), { amount: received, date: date.toISOString() }],
    paymentStatus: settled ? 'paid' : 'unpaid',
    paymentMethod: inv.paymentMethod ?? 'upi'
  };
}
