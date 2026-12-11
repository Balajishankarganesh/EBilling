import jsPDF from 'jspdf';

export interface ShareResult {
  success: boolean;
  method: 'web-share' | 'download-fallback';
  message: string;
}

export async function shareInvoicePDF(
  doc: jsPDF,
  filename: string,
  customerMobile?: string,
  text?: string
): Promise<ShareResult> {
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  // 1. Try Web Share API with Files (Android Chrome, iOS Safari)
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: filename,
        text: text ?? `${filename} from Cracker Shop`,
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

/** Digits for a wa.me link: country code 91 added, and a leading 0 or +91 tidied */
export function whatsAppNumber(mobile: string): string {
  const digits = mobile.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

/** WhatsApp Web, straight to the customer's chat with the message typed in */
export function openWhatsAppWeb(customerMobile: string | undefined, text: string): void {
  const phone = customerMobile ? `phone=${whatsAppNumber(customerMobile)}&` : '';
  window.open(`https://web.whatsapp.com/send?${phone}text=${encodeURIComponent(text)}`, '_blank');
}

export function openWhatsAppChat(customerMobile: string, text: string): void {
  const url = `https://wa.me/${whatsAppNumber(customerMobile)}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
}
