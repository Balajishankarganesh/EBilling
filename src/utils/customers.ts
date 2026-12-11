import { InvoiceCustomer } from '../types/invoice';

/**
 * Identifies one customer across bills. Name and mobile are used together, because one
 * number is sometimes entered for several people. Capitals, extra spaces and a leading
 * 0 or +91 on the number are ignored. Returns '' for a walk-in sale with neither.
 */
export function customerKey(customer: InvoiceCustomer): string {
  const name = (customer.name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const mobile = (customer.mobile || '').replace(/\D/g, '').slice(-10);
  return name || mobile ? `${name}|${mobile}` : '';
}
