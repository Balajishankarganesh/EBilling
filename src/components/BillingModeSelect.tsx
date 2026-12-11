import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { InvoiceData } from '../types/invoice';

type BillingMode = NonNullable<InvoiceData['billingMode']>;

interface BillingModeSelectProps {
  shopName: string;
  logoUrl?: string;
  defaultMode: BillingMode;
  onSelect: (mode: BillingMode) => void;
}

// Warehouse with stacked boxes
const WholesaleArt = () => (
  <svg viewBox="0 0 120 100" className="w-32 h-28" aria-hidden="true">
    <ellipse cx="60" cy="90" rx="54" ry="7" fill="#f3f4f6" />
    <path d="M28 40 L70 18 L108 40 V86 H28 Z" fill="#e5e7eb" />
    <path d="M24 42 L70 16 L112 42 L108 47 L70 25 L28 47 Z" fill="#64748b" />
    <rect x="58" y="52" width="38" height="34" rx="2" fill="#475569" />
    <path d="M58 60 H96 M58 68 H96 M58 76 H96" stroke="#94a3b8" strokeWidth="2" />
    <g fill="#d97706" stroke="#92400e" strokeWidth="1.5">
      <rect x="10" y="66" width="24" height="22" rx="2" />
      <rect x="36" y="66" width="24" height="22" rx="2" />
      <rect x="23" y="44" width="24" height="22" rx="2" />
    </g>
    <path d="M22 66 V74 M48 66 V74 M35 44 V52" stroke="#fde68a" strokeWidth="4" />
  </svg>
);

// Shopping bag beside a basket
const RetailArt = () => (
  <svg viewBox="0 0 120 100" className="w-32 h-28" aria-hidden="true">
    <ellipse cx="60" cy="90" rx="54" ry="7" fill="#f3f4f6" />
    <path d="M38 36 V28 a17 17 0 0 1 34 0 V36" fill="none" stroke="#be123c" strokeWidth="4" strokeLinecap="round" />
    <path d="M26 34 H84 L90 88 H20 Z" fill="#fb7185" />
    <path d="M72 34 H84 L90 88 H76 Z" fill="#e11d48" />
    <g fill="none" stroke="#475569" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M62 56 H70 L76 76 H102 L108 62 H72" />
      <path d="M82 62 L84 76 M94 62 L92 76" />
    </g>
    <circle cx="80" cy="84" r="4" fill="#475569" />
    <circle cx="99" cy="84" r="4" fill="#475569" />
    <rect x="80" y="48" width="11" height="13" rx="2" fill="#f59e0b" />
    <rect x="93" y="52" width="10" height="9" rx="2" fill="#38bdf8" />
  </svg>
);

const OPTIONS: { mode: BillingMode; title: string; Art: React.FC }[] = [
  { mode: 'wholesale', title: 'Wholesale', Art: WholesaleArt },
  { mode: 'retail', title: 'Retail', Art: RetailArt }
];

export const BillingModeSelect: React.FC<BillingModeSelectProps> = ({
  shopName, logoUrl, defaultMode, onSelect
}) => {
  // The highlighted card follows the mouse and keyboard focus
  const [highlighted, setHighlighted] = useState<BillingMode>(defaultMode);
  const buttons = useRef<Partial<Record<BillingMode, HTMLButtonElement | null>>>({});

  useEffect(() => {
    buttons.current[defaultMode]?.focus();
  }, [defaultMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        buttons.current[e.key === 'ArrowLeft' ? 'wholesale' : 'retail']?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-6">
      <div className="w-20 h-20 rounded-2xl bg-white border border-gray-200 shadow-sm flex items-center justify-center">
        <img src={logoUrl || '/logo.png'} alt="Shop logo" className="w-16 h-16 object-contain" />
      </div>
      <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight text-center">
        {shopName}
      </h2>
      <p className="mt-1 text-sm text-gray-600">Choose a billing type to continue</p>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl">
        {OPTIONS.map(({ mode, title, Art }) => {
          const active = highlighted === mode;
          return (
            // The whole card is clickable; the button inside carries focus
            <div
              key={mode}
              data-testid={`mode-${mode}`}
              onClick={() => onSelect(mode)}
              onMouseEnter={() => setHighlighted(mode)}
              className={`flex flex-col items-center bg-white border-2 rounded-2xl px-5 py-6 cursor-pointer transition ${
                active ? 'border-orange-500 shadow-lg shadow-orange-100' : 'border-gray-200 shadow-sm'
              }`}
            >
              <Art />
              <span className="mt-3 text-xl font-bold text-gray-900">{title}</span>
              <span className="mt-1 text-sm text-gray-500">Bill at {mode} prices</span>
              <button
                type="button"
                ref={element => { buttons.current[mode] = element; }}
                onFocus={() => setHighlighted(mode)}
                className={`mt-5 w-full max-w-60 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold border focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 ${
                  active ? 'bg-orange-600 border-orange-600 text-white' : 'bg-white border-gray-300 text-gray-900'
                }`}
              >
                {title} Mode <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-5 text-xs text-gray-500">Offline Mode</p>
    </div>
  );
};
