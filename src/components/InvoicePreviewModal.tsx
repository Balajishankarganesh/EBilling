import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import { InvoiceData } from '../types/invoice';
import { BusinessSettings } from '../types/business';
import { shareInvoicePDF, openWhatsAppChat } from '../utils/share';
import { generateInvoicePDF } from '../utils/pdfGenerator';
import { saveInvoice } from '../db/index';
import { Download, Share2, Printer, CheckCircle, X, ExternalLink, Check, AlertCircle } from 'lucide-react';

interface InvoicePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfDoc: jsPDF | null;
  invoiceData: InvoiceData | null;
  businessSettings: BusinessSettings;
  onFinalizeNextInvoice: (savedInvoice?: InvoiceData) => Promise<void>;
}

export const InvoicePreviewModal: React.FC<InvoicePreviewModalProps> = ({
  isOpen,
  onClose,
  pdfDoc,
  invoiceData,
  businessSettings,
  onFinalizeNextInvoice
}) => {
  const [activeInvoice, setActiveInvoice] = useState<InvoiceData | null>(invoiceData);
  const [activePdfDoc, setActivePdfDoc] = useState<jsPDF | null>(pdfDoc);
  const [pdfDataUri, setPdfDataUri] = useState<string>('');
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [isFinalizing, setIsFinalizing] = useState(false);

  useEffect(() => {
    setActiveInvoice(invoiceData);
    setActivePdfDoc(pdfDoc);
  }, [invoiceData, pdfDoc]);

  const filename = activeInvoice ? `Invoice_${activeInvoice.invoiceNumber}.pdf` : 'Invoice.pdf';

  useEffect(() => {
    if (activePdfDoc && isOpen) {
      try {
        const uri = activePdfDoc.output('datauristring');
        setPdfDataUri(uri);
      } catch (err) {
        console.error('Error generating data URI:', err);
      }
    } else {
      setPdfDataUri('');
      setShareNotice(null);
    }
  }, [activePdfDoc, isOpen]);

  if (!isOpen || !activePdfDoc || !activeInvoice) return null;

  const handleTogglePaidStatus = async () => {
    const nextStatus = activeInvoice.paymentStatus === 'paid' ? 'unpaid' : 'paid';
    const updatedInvoice: InvoiceData = {
      ...activeInvoice,
      paymentStatus: nextStatus,
      paymentMethod: nextStatus === 'paid' ? (activeInvoice.paymentMethod || 'upi') : undefined
    };
    const updatedDoc = generateInvoicePDF(updatedInvoice, businessSettings);
    setActiveInvoice(updatedInvoice);
    setActivePdfDoc(updatedDoc);
    setPdfDataUri(updatedDoc.output('datauristring'));
    setShareNotice(
      nextStatus === 'paid'
        ? '✅ Marked as PAID! Invoice updated with official PAID stamp.'
        : '⏳ Marked as UNPAID. Invoice updated with UPI payment QR code.'
    );
    try {
      await saveInvoice(updatedInvoice);
    } catch (err) {
      console.error('Failed to update payment status in DB:', err);
    }
  };

  const handleDownload = () => {
    activePdfDoc.save(filename);
    setShareNotice(`Downloaded ${filename} successfully.`);
  };

  const handlePrint = () => {
    activePdfDoc.autoPrint();
    const blob = activePdfDoc.output('blob');
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  };

  const handleShare = async () => {
    try {
      const res = await shareInvoicePDF(activePdfDoc, filename, activeInvoice.customer.mobile);
      setShareNotice(res.message);
    } catch (err: any) {
      setShareNotice('Failed to share: ' + (err.message || 'unknown error'));
    }
  };

  const handleDirectWhatsAppText = () => {
    if (!activeInvoice.customer.mobile) {
      alert('Please enter customer mobile number to open WhatsApp chat.');
      return;
    }
    const statusNote = activeInvoice.paymentStatus === 'paid' ? ' [Payment Status: PAID ✅]' : ' [Scan QR to Pay with UPI]';
    const text = `Hello ${activeInvoice.customer.name || 'Sir/Madam'},\nYour invoice #${activeInvoice.invoiceNumber} for Net Amount: ₹${activeInvoice.totals.netAmount.toFixed(2)}${statusNote} has been prepared. (Attached PDF: ${filename})`;
    openWhatsAppChat(activeInvoice.customer.mobile, text);
  };

  const handleDone = async () => {
    try {
      setIsFinalizing(true);
      await onFinalizeNextInvoice(activeInvoice);
      setIsFinalizing(false);
      onClose();
    } catch (err: any) {
      alert('Error finalizing invoice: ' + err.message);
      setIsFinalizing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-4xl max-h-[95vh] sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border border-gray-200 animate-in slide-in-from-bottom duration-200">
        {/* Top Header */}
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center space-x-2">
            <span className="font-extrabold text-gray-900 text-sm sm:text-base">
              Invoice #{activeInvoice.invoiceNumber}
            </span>
            <span className="text-xs bg-orange-100 text-orange-800 font-black px-2 py-0.5 rounded-full">
              ₹{activeInvoice.totals.netAmount.toFixed(2)}
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center space-x-1 ${
                activeInvoice.paymentStatus === 'paid'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-amber-100 text-amber-800 border border-amber-300'
              }`}
            >
              <span>{activeInvoice.paymentStatus === 'paid' ? '✅ PAID' : '⏳ UNPAID'}</span>
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-200 active:bg-gray-300 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mobile Invoice Summary Box */}
        <div className="p-3 bg-orange-50/60 border-b border-orange-100 flex items-center justify-between text-xs flex-shrink-0">
          <div>
            <div className="font-bold text-gray-900">
              {activeInvoice.customer.name || 'Walk-in Customer'}
              {activeInvoice.customer.city ? ` (${activeInvoice.customer.city})` : ''}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              {activeInvoice.items.length} Items • Goods: ₹{activeInvoice.totals.goodsValue.toFixed(2)}
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-gray-500 block">Total Payable</span>
            <span className="text-base sm:text-lg font-black text-orange-700">
              ₹{activeInvoice.totals.netAmount.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Action Buttons Toolbar (Mobile-Optimized Touch Grid) */}
        <div className="p-2.5 sm:p-3 bg-white border-b border-gray-200 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 flex-shrink-0">
          {/* Toggle Paid / Unpaid Status Button */}
          <button
            type="button"
            onClick={handleTogglePaidStatus}
            className={`col-span-2 sm:flex-initial flex items-center justify-center py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-black shadow-sm transition ${
              activeInvoice.paymentStatus === 'paid'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-amber-500 hover:bg-amber-600 text-white'
            }`}
            title="Click to update payment status and invoice stamp"
          >
            {activeInvoice.paymentStatus === 'paid' ? (
              <>
                <Check className="w-4 h-4 mr-1.5" />
                <span>Marked as PAID (Click to change)</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 mr-1.5" />
                <span>Customer Paid? Click to Mark as PAID</span>
              </>
            )}
          </button>

          {/* Primary Mobile WhatsApp Share Button */}
          <button
            onClick={handleShare}
            className="flex items-center justify-center py-2.5 px-3 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white rounded-xl text-xs font-black shadow-sm transition"
          >
            <Share2 className="w-4 h-4 mr-1.5" />
            <span>Share PDF</span>
          </button>

          <button
            onClick={handleDownload}
            className="flex items-center justify-center py-2.5 px-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <Download className="w-4 h-4 mr-1.5" />
            <span>Download</span>
          </button>

          <button
            onClick={handleDone}
            disabled={isFinalizing}
            className="flex items-center justify-center py-2.5 px-3.5 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white rounded-xl text-xs font-black shadow-sm transition disabled:opacity-50"
            title="Save invoice, increment bill number & refresh items for next customer"
          >
            <CheckCircle className="w-4 h-4 mr-1.5" />
            <span>{isFinalizing ? 'Saving...' : '✨ Save & Next Bill'}</span>
          </button>

          <button
            onClick={handlePrint}
            className="hidden sm:flex items-center justify-center py-2.5 px-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-semibold border border-gray-300 transition"
          >
            <Printer className="w-4 h-4 mr-1.5 text-gray-600" />
            <span>Print</span>
          </button>

          {activeInvoice.customer.mobile && (
            <button
              onClick={handleDirectWhatsAppText}
              className="col-span-2 sm:col-span-1 flex items-center justify-center py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold border border-emerald-300 transition"
              title="Send bill details via WhatsApp message"
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1.5 text-emerald-700" />
              <span>Send WhatsApp Text</span>
            </button>
          )}
        </div>

        {shareNotice && (
          <div className="px-4 py-2 bg-blue-50 border-b border-blue-100 text-blue-900 text-xs font-medium flex items-center justify-between flex-shrink-0">
            <span>{shareNotice}</span>
            <button onClick={() => setShareNotice(null)} className="text-blue-500 hover:text-blue-700 p-1">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* PDF Preview Container */}
        <div className="flex-1 overflow-auto bg-gray-100 p-2 sm:p-4 flex items-center justify-center min-h-[300px]">
          {pdfDataUri ? (
            <iframe
              src={pdfDataUri}
              title="Invoice Preview"
              className="w-full h-full min-h-[350px] sm:min-h-[500px] bg-white rounded-xl shadow-inner border border-gray-300"
            />
          ) : (
            <div className="py-16 text-center text-gray-500 text-xs">
              Generating PDF Preview...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
