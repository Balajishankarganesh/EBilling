import React from 'react';
import { ShoppingCart, Package, Settings, Receipt } from 'lucide-react';

export type TabType = 'billing' | 'history' | 'products' | 'settings';

interface NavbarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  shopName: string;
  logoUrl?: string;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, shopName, logoUrl }) => {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm flex-shrink-0">
      <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-6">
        <div className="flex items-center justify-between h-13 sm:h-14">
          {/* Shop Name & Logo (Replaced orange dot with the brand logo icon) */}
          <div className="flex items-center space-x-2 sm:space-x-2.5 min-w-0 mr-1 sm:mr-3">
            <img
              src={logoUrl || '/logo.png'}
              alt="Logo"
              className="h-8 w-8 sm:h-9 sm:w-9 object-contain rounded-full border border-gray-200 shadow-xs flex-shrink-0 bg-white"
            />
            <h1 className="font-extrabold text-xs sm:text-base lg:text-lg text-gray-900 truncate tracking-tight max-w-[100px] sm:max-w-[190px] md:max-w-none">
              {shopName || 'Crackers Billing'}
            </h1>
          </div>

          {/* Main Tabs: Billing | History | Products | Settings */}
          <nav className="flex space-x-1 sm:space-x-1.5 py-1 flex-shrink-0" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('billing')}
              className={`flex items-center justify-center py-1.5 sm:py-2 px-2 sm:px-3.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
                activeTab === 'billing'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
              <span>Billing</span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`flex items-center justify-center py-1.5 sm:py-2 px-2 sm:px-3.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
                activeTab === 'history'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
              title="Sales & Customer Purchase History"
            >
              <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
              <span>History</span>
            </button>

            <button
              onClick={() => setActiveTab('products')}
              className={`flex items-center justify-center py-1.5 sm:py-2 px-2 sm:px-3.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
                activeTab === 'products'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
              <span>Products</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center justify-center py-1.5 sm:py-2 px-2 sm:px-3.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
                activeTab === 'settings'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
              <span>Settings</span>
            </button>
          </nav>

          {/* Festivekart Logo (Replaces Online Badge) */}
          <div className="flex items-center ml-1 sm:ml-4 flex-shrink-0">
            <img
              src="/festivekart.png"
              alt="Festivekart"
              className="h-4.5 sm:h-5 md:h-6 w-auto object-contain select-none"
              title="Festivekart"
            />
          </div>
        </div>
      </div>
    </header>
  );
};
