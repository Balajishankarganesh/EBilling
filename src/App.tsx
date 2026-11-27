import React, { useState, useEffect, useCallback } from 'react';
import {
  isFirstTimeSetup,
  completeFirstTimeSetup,
  getSettings,
  getAllProducts,
  getNextInvoiceNumber,
  finalizeAndIncrementInvoiceNumber,
  saveInvoice
} from './db/index';
import { BusinessSettings, DEFAULT_BUSINESS_SETTINGS } from './types/business';
import { Product } from './types/product';
import { InvoiceData } from './types/invoice';
import jsPDF from 'jspdf';
import { Navbar, TabType } from './components/Navbar';
import { FirstTimeSetup } from './components/FirstTimeSetup';
import { BillingScreen } from './components/BillingScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { ProductsScreen } from './components/ProductsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';

export const App: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [firstTime, setFirstTime] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('billing');

  const [businessSettings, setBusinessSettings] = useState<BusinessSettings>(DEFAULT_BUSINESS_SETTINGS);
  const [products, setProducts] = useState<Product[]>([]);
  const [currentInvoiceNumber, setCurrentInvoiceNumber] = useState<number>(1);
  const [resetBillingTrigger, setResetBillingTrigger] = useState<number>(0);

  // PDF Preview Modal
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewPdfDoc, setPreviewPdfDoc] = useState<jsPDF | null>(null);
  const [previewInvoiceData, setPreviewInvoiceData] = useState<InvoiceData | null>(null);

  // Refresh functions
  const loadData = useCallback(async () => {
    try {
      const isFirst = await isFirstTimeSetup();
      if (isFirst) {
        setFirstTime(true);
        setLoading(false);
        return;
      }

      const [settings, prods, nextNum] = await Promise.all([
        getSettings(),
        getAllProducts(),
        getNextInvoiceNumber()
      ]);

      setBusinessSettings(settings);
      setProducts(prods);
      setCurrentInvoiceNumber(nextNum);
      setFirstTime(false);
    } catch (err) {
      console.error('Failed to load local DB data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFirstTimeComplete = async (settings: BusinessSettings) => {
    await completeFirstTimeSetup(settings);
    await loadData();
    setActiveTab('billing');
  };

  const handleRefreshSettings = async () => {
    const s = await getSettings();
    setBusinessSettings(s);
  };

  const handleRefreshProducts = async () => {
    const p = await getAllProducts();
    setProducts(p);
  };

  const handleRefreshInvoiceNumber = async () => {
    const num = await getNextInvoiceNumber();
    setCurrentInvoiceNumber(num);
  };

  const handleOpenPreview = async (pdf: jsPDF, invoice: InvoiceData) => {
    try {
      await saveInvoice(invoice);
    } catch (err) {
      console.error('Failed to auto-save invoice on preview:', err);
    }
    setPreviewPdfDoc(pdf);
    setPreviewInvoiceData(invoice);
    setIsPreviewOpen(true);
  };

  const handleFinalizeNextInvoice = async (invoiceToSave?: InvoiceData) => {
    // 1. Save latest state of invoice (e.g. if payment status was toggled to paid)
    const target = invoiceToSave || previewInvoiceData;
    if (target) {
      try {
        await saveInvoice(target);
      } catch (err) {
        console.error('Failed to save finalized invoice:', err);
      }
    }
    // 2. Increment invoice number in DB
    await finalizeAndIncrementInvoiceNumber();
    await handleRefreshInvoiceNumber();
    // 3. Refresh and clear billing screen items for next customer
    setResetBillingTrigger(prev => prev + 1);
    // 4. Close preview
    setIsPreviewOpen(false);
    setPreviewPdfDoc(null);
    setPreviewInvoiceData(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-orange-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm font-semibold text-gray-700">Loading Billing System...</p>
        </div>
      </div>
    );
  }

  if (firstTime) {
    return <FirstTimeSetup onComplete={handleFirstTimeComplete} />;
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-gray-50 flex flex-col font-sans">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        shopName={businessSettings.shopName}
        logoUrl={businessSettings.logoUrl}
      />

      <main className="flex-1 min-h-0 flex flex-col overflow-y-auto lg:overflow-hidden">
        {activeTab === 'billing' && (
          <BillingScreen
            products={products}
            businessSettings={businessSettings}
            currentInvoiceNumber={currentInvoiceNumber}
            onRefreshInvoiceNumber={handleRefreshInvoiceNumber}
            onOpenPreview={handleOpenPreview}
            resetTrigger={resetBillingTrigger}
          />
        )}

        {activeTab === 'history' && (
          <div className="flex-1 overflow-y-auto">
            <HistoryScreen
              businessSettings={businessSettings}
              onOpenPreview={handleOpenPreview}
            />
          </div>
        )}

        {activeTab === 'products' && (
          <div className="flex-1 overflow-y-auto">
            <ProductsScreen
              products={products}
              onRefreshProducts={handleRefreshProducts}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="flex-1 overflow-y-auto">
            <SettingsScreen
              businessSettings={businessSettings}
              onRefreshSettings={handleRefreshSettings}
              onRefreshProducts={handleRefreshProducts}
              onRefreshInvoiceNumber={handleRefreshInvoiceNumber}
            />
          </div>
        )}
      </main>

      <InvoicePreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        pdfDoc={previewPdfDoc}
        invoiceData={previewInvoiceData}
        businessSettings={businessSettings}
        onFinalizeNextInvoice={handleFinalizeNextInvoice}
      />
    </div>
  );
};

export default App;
