import jsPDF from 'jspdf';

export interface ShareResult {
  success: boolean;
  method: 'web-share' | 'download-fallback';
  message: string;
}

export async function shareInvoicePDF(
  doc: jsPDF,
  filename: string,
  customerMobile?: string
): Promise<ShareResult> {
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  // 1. Try Web Share API with Files (Android Chrome, iOS Safari)
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: filename,
        text: `Invoice ${filename} from Cracker Shop`,
        files: [file]
      });
      return {
        success: true,
        method: 'web-share',
        message: 'Shared successfully via device share sheet.'
      };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return {
          success: false,
          method: 'web-share',
          message: 'Share cancelled by user.'
        };
      }
      // If error occurred, fallback to download
      console.warn('Web share failed, falling back to download:', err);
    }
  }

  // 2. Fallback: Download file directly and open WhatsApp chat link if mobile provided
  doc.save(filename);

  let message = 'PDF downloaded to device. Open WhatsApp to attach and send the downloaded file.';
  if (customerMobile) {
    const cleanNumber = customerMobile.replace(/\D/g, '');
    const fullNumber = cleanNumber.length === 10 ? `91${cleanNumber}` : cleanNumber;
    message += ` (You can send it to WhatsApp number: +${fullNumber})`;
  }

  return {
    success: true,
    method: 'download-fallback',
    message
  };
}

export function openWhatsAppChat(customerMobile: string, text: string): void {
  const cleanNumber = customerMobile.replace(/\D/g, '');
  const fullNumber = cleanNumber.length === 10 ? `91${cleanNumber}` : cleanNumber;
  const url = `https://wa.me/${fullNumber}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
}
