import React from 'react';
import { ShoppingCart, Package, Settings, Receipt, BarChart3, Users } from 'lucide-react';

export type TabType = 'billing' | 'history' | 'customers' | 'dashboard' | 'products' | 'settings';

interface NavbarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  shopName: string;
  logoUrl?: string;
}

const TABS: { id: TabType; label: string; title?: string; Icon: typeof Users }[] = [
  { id: 'billing', label: 'Billing', Icon: ShoppingCart },
  { id: 'history', label: 'History', title: 'Sales & Customer Purchase History', Icon: Receipt },
  { id: 'customers', label: 'Customers', title: 'Customers & their previous orders', Icon: Users },
  { id: 'dashboard', label: 'Dashboard', title: 'Sales Dashboard & Prediction', Icon: BarChart3 },
  { id: 'products', label: 'Products', Icon: Package },
  { id: 'settings', label: 'Settings', Icon: Settings }
];

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, shopName, logoUrl }) => (
  <>
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm flex-shrink-0">
      <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-6">
        <div className="flex items-center justify-between gap-2 h-13 sm:h-14">
          {/* Shop name and logo */}
          <div className="flex items-center space-x-2 sm:space-x-2.5 min-w-0 py-2">
            <img
              src={logoUrl || '/logo.png'}
              alt="Logo"
              className="h-9 w-9 object-contain rounded-full border border-gray-200 shadow-xs flex-shrink-0 bg-white"
            />
            <h1 className="font-extrabold text-sm sm:text-base lg:text-lg text-gray-900 truncate tracking-tight">
              {shopName || 'Crackers Billing'}
            </h1>
          </div>

          {/* Tabs along the top on wide screens */}
          <nav className="hidden lg:flex space-x-1.5 py-1 min-w-0 overflow-x-auto" aria-label="Tabs">
            {TABS.map(({ id, label, title, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                title={title}
                className={`flex items-center justify-center py-2 px-3.5 rounded-xl font-bold text-sm transition-all ${
                  activeTab === id ? 'bg-orange-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-4 h-4 mr-1.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <img
            src="/festivekart.png"
            alt="Festivekart"
            className="h-4 sm:h-5 md:h-6 w-auto object-contain select-none flex-shrink-0"
            title="Festivekart"
          />
        </div>
      </div>
    </header>

    {/* Thumb-reach tab bar on phones and tablets */}
    <nav
      aria-label="Tabs"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 grid grid-cols-6 bg-white border-t border-gray-200 shadow-[0_-2px_8px_rgba(0,0,0,0.05)]"
    >
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setActiveTab(id)}
          aria-current={activeTab === id ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-0 text-[10px] font-bold ${
            activeTab === id ? 'text-orange-600' : 'text-gray-500'
          }`}
        >
          <Icon className="w-5 h-5" />
          <span className="truncate max-w-full">{label}</span>
        </button>
      ))}
    </nav>
  </>
);
