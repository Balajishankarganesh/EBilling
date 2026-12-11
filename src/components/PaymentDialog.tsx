import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { InvoiceData } from '../types/invoice';
import { amountPaid, balanceDue } from '../utils/payments';
import { round2 } from '../utils/calculations';

interface PaymentDialogProps {
  invoice: InvoiceData;
  onConfirm: (amount: number) => void | Promise<void>;
  onClose: () => void;
}

const money = (n: number) => `₹${n.toFixed(2)}`;

/** Asks whether the customer is paying the whole balance or only a part of it */
export const PaymentDialog: React.FC<PaymentDialogProps> = ({ invoice, onConfirm, onClose }) => {
  const balance = balanceDue(invoice);
  const paid = amountPaid(invoice);
  const [kind, setKind] = useState<'full' | 'partial'>('full');
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  const entered = round2(parseFloat(value) || 0);
  const amount = kind === 'full' ? balance : entered;
  const tooMuch = kind === 'partial' && entered > balance;
  const valid = amount > 0 && !tooMuch;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Only this dialog closes; screens behind must not react to the same key
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      await onConfirm(amount);
    } catch (err) {
      console.error('Failed to record the payment:', err);
      alert('Could not save the payment.');
      setSaving(false);
    }
  };

  const option = (key: 'full' | 'partial', title: string, detail: string) => (
    <label
      className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer ${
        kind === key ? 'border-emerald-600 bg-emerald-50' : 'border-gray-200'
      }`}
    >
      <input type="radio" name="payment-kind" checked={kind === key} onChange={() => setKind(key)} className="w-4 h-4 accent-emerald-700" />
      <span className="flex-1">
        <span className="block text-sm font-bold text-gray-900">{title}</span>
        <span className="block text-xs text-gray-500">{detail}</span>
      </span>
    </label>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
      <form
        onSubmit={submit}
        role="dialog"
        aria-label="Collect payment"
        className="w-full max-w-sm max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-xl p-5 space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-gray-900">Collect Payment</h3>
            <p className="text-xs text-gray-500">
              Bill #{invoice.invoiceNumber} • {invoice.customer.name || 'Walk-in Customer'}
            </p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-1 text-gray-500 hover:text-gray-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            ['Bill total', invoice.totals.netAmount, 'text-gray-900'],
            ['Paid so far', paid, 'text-emerald-700'],
            ['Balance', balance, 'text-amber-700']
          ].map(([label, figure, colour]) => (
            <div key={label as string} className="rounded-lg bg-gray-50 border border-gray-200 py-2">
              <dt className="text-[11px] text-gray-500">{label}</dt>
              <dd className={`text-sm font-bold ${colour}`}>{money(figure as number)}</dd>
            </div>
          ))}
        </dl>

        {(invoice.payments?.length ?? 0) > 0 && (
          <div className="text-xs text-gray-600">
            <p className="font-semibold text-gray-800">Earlier payments</p>
            <ul>
              {invoice.payments!.map((p, i) => (
                <li key={`${p.date}_${i}`} className="flex justify-between">
                  <span>{new Date(p.date).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="font-semibold">{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {option('full', 'Full amount', `Customer pays ${money(balance)}; the bill becomes PAID`)}
        {option('partial', 'Partial amount', 'Customer pays part now and the rest later')}

        {kind === 'partial' && (
          <div>
            <label htmlFor="partial-amount" className="block text-xs font-bold text-gray-800 mb-1">Amount received (₹)</label>
            <input
              id="partial-amount"
              type="number"
              min="0"
              step="0.01"
              autoFocus
              value={value}
              onChange={e => setValue(e.target.value)}
              className="w-full px-3 py-2 text-lg font-bold border border-gray-300 rounded-lg focus:border-emerald-600"
            />
            <p className={`mt-1 text-xs ${tooMuch ? 'text-red-600' : 'text-gray-600'}`}>
              {tooMuch
                ? `This is more than the balance of ${money(balance)}.`
                : `Balance after this payment: ${money(round2(balance - entered))}`}
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={!valid || saving}
          className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold disabled:opacity-40"
        >
          {valid ? `Record ${money(amount)}` : 'Record Payment'}
        </button>
      </form>
    </div>
  );
};
