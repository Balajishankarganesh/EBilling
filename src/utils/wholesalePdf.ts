import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { InvoiceData, InvoiceItem } from '../types/invoice';
import { BusinessSettings } from '../types/business';

/**
 * Wholesale "Estimated Bill" (A4 portrait), following the shop's printed wholesale bill:
 * letterhead, party and bill details, case-wise item table, and a summary with bank
 * details and a UPI QR code anchored to the bottom of the last page.
 */
export function generateWholesalePDF(invoice: InvoiceData, business: BusinessSettings): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const left = 10;
  const right = 200;
  const width = right - left;
  const splitX = 118; // party/bill details and summary divider
  const amountX = 174;
  const boxTop = 12;
  const boxBottom = 282;
  const tableTop = 70;
  const rowsTop = 79;

  // Summary block heights (bottom-anchored)
  const summaryHeight = 44;
  const wordsHeight = 7;
  const footHeight = 20;
  const summaryTop = boxBottom - summaryHeight - wordsHeight - footHeight;

  // Case No | Description | No. of Case | Per Case | Quantity | Rate | Per | Amount
  const colX = [left, 30, 88, 100, splitX, 138, 158, amountX, right];

  const font = (size: number, style: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
  };
  const center = (i: number) => (colX[i] + colX[i + 1]) / 2;

  const drawHeader = () => {
    doc.setDrawColor(0, 0, 0);
    doc.setTextColor(0, 0, 0);
    doc.setLineWidth(0.3);

    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.text('ESTIMATED BILL', left + width / 2, 9.5, { align: 'center' });
    font(8, 'bold');
    doc.text('DUPLICATE', right - 6, 9.5, { align: 'right' });

    doc.rect(left, boxTop, width, boxBottom - boxTop);

    // Letterhead
    let hasLogo = false;
    if (business.logoUrl) {
      try {
        const { width: w, height: h, fileType } = doc.getImageProperties(business.logoUrl);
        const scale = 22 / Math.max(w, h);
        // Alias embeds the image once; FAST compresses it to keep the PDF small
        doc.addImage(business.logoUrl, fileType, left + 3, boxTop + 3, w * scale, h * scale, 'shop-logo', 'FAST');
        hasLogo = true;
      } catch (err) {
        console.warn('Shop logo could not be added to the bill:', err);
      }
    }
    const textLeft = hasLogo ? left + 28 : left;
    const textCenter = (textLeft + right) / 2;
    const textWidth = right - textLeft - 4;

    const name = business.shopName.toUpperCase();
    font(20, 'bold');
    const nameWidth = doc.getTextWidth(name);
    if (nameWidth > textWidth) doc.setFontSize((20 * textWidth) / nameWidth);
    doc.text(name, textCenter, 20.5, { align: 'center' });

    const cityPin = [business.city, business.pincode].filter(Boolean).join(' - ');
    const address = [business.addressLine1, business.addressLine2, cityPin, business.state]
      .filter(Boolean)
      .join(', ')
      .toUpperCase();
    font(8.5, 'bold');
    const addressLines: string[] = doc.splitTextToSize(address, textWidth).slice(0, 2);
    let y = 26;
    for (const line of addressLines) {
      doc.text(line, textCenter, y, { align: 'center' });
      y += 3.8;
    }
    if (business.gstin) {
      font(10, 'bold');
      doc.text(`GSTIN : ${business.gstin}`, textCenter, y + 0.8, { align: 'center' });
      y += 4.8;
    }
    const phones = [
      business.mobile && `Mobile : ${business.mobile}`,
      business.phone && `Phone : ${business.phone}`
    ].filter(Boolean).join('    ');
    font(8);
    doc.text(phones, textCenter, y + 0.5, { align: 'center' });

    // Party details (left) and bill details (right)
    doc.line(left, 40, right, 40);
    doc.line(splitX, 40, splitX, tableTop);

    const c = invoice.customer;
    font(7);
    doc.text('To', left + 2, 44);
    font(9, 'bold');
    doc.text(c.name ? `M/S. ${c.name.toUpperCase()}` : '', left + 7, 45);
    font(8.5);
    let py = 49.5;
    for (const line of [c.addressLine1, c.addressLine2, c.city].filter(Boolean) as string[]) {
      doc.text(doc.splitTextToSize(line.toUpperCase(), splitX - left - 10)[0], left + 7, py);
      py += 4;
    }
    if (c.mobile) doc.text(`Mobile : ${c.mobile}`, left + 7, py);
    doc.text(`GSTIN : ${c.gstin || ''}`, left + 7, 67.5);
    if (c.agentName) doc.text(`Agent : ${c.agentName}`, splitX - 3, 67.5, { align: 'right' });

    const details: [string, string][] = [
      ['Bill No.', String(invoice.invoiceNumber)],
      ['Bill Date', invoice.invoiceDate],
      ['Transport Name', invoice.transport || ''],
      ['Despatched To', (c.city || '').toUpperCase()],
      ['HSN Code', business.hsnCode || '3604']
    ];
    details.forEach(([label, value], i) => {
      const dy = 45 + i * 5.4;
      font(8.5);
      doc.text(label, splitX + 3, dy);
      doc.text(':', splitX + 32, dy);
      font(i === 0 ? 10.5 : 8.5, i === 0 ? 'bold' : 'normal');
      doc.text(value, splitX + 36, dy);
    });

    // Table heading
    doc.line(left, tableTop, right, tableTop);
    doc.line(left, rowsTop, right, rowsTop);
    font(7.5, 'bold');
    const headings = [
      ['Case No.'], ['Description of Goods'], ['No.of', 'Case'], ['Per', 'Case'],
      ['Quantity'], ['Rate (Rs)'], ['Per'], ['Amount (Rs)']
    ];
    headings.forEach((lines, i) => {
      doc.text(lines, center(i), lines.length > 1 ? 73.5 : 75.5, { align: 'center' });
    });
  };

  const drawColumnLines = (bottom: number) => {
    for (let i = 1; i < colX.length - 1; i++) doc.line(colX[i], tableTop, colX[i], bottom);
  };

  // "5 Box" when the item is sold singly ("1 Box"); otherwise just the number
  const withUnit = (value: number, item: InvoiceItem) => {
    const unit = /^1\s+(.+)$/.exec(item.per || '')?.[1];
    return unit ? `${value} ${unit}` : String(value);
  };

  drawHeader();
  let y = rowsTop + 1;

  for (const item of invoice.items) {
    font(8, item.isDiscountable ? 'normal' : 'bold');
    const name = item.isDiscountable ? item.productName : `* ${item.productName}`;
    const nameLines: string[] = doc.splitTextToSize(name, colX[2] - colX[1] - 4);
    const caseLines: string[] = doc.splitTextToSize(item.caseNo || '', colX[1] - colX[0] - 2);
    const rowHeight = Math.max(nameLines.length, caseLines.length) * 3.5 + 2;

    if (y + rowHeight > boxBottom) {
      drawColumnLines(boxBottom);
      doc.addPage();
      drawHeader();
      y = rowsTop + 1;
      font(8, item.isDiscountable ? 'normal' : 'bold');
    }

    const ty = y + 3.8;
    doc.text(nameLines, colX[1] + 2, ty);
    font(8);
    doc.text(caseLines, colX[0] + 1.5, ty);
    if (item.noOfCases) doc.text(String(item.noOfCases), colX[3] - 2, ty, { align: 'right' });
    if (item.perCase) doc.text(withUnit(item.perCase, item), colX[4] - 2, ty, { align: 'right' });
    doc.text(withUnit(item.quantity, item), colX[5] - 2, ty, { align: 'right' });
    doc.text(Number(item.rate).toFixed(2), colX[6] - 2, ty, { align: 'right' });
    // A case rate is "per 20 Box", as on the printed wholesale bill
    const rateUnit = item.ratePerCase && item.perCase ? withUnit(item.perCase, item) : item.per || '1 Box';
    doc.text(rateUnit, center(6), ty, { align: 'center' });
    doc.text(Number(item.amount).toFixed(2), colX[8] - 2, ty, { align: 'right' });
    y += rowHeight;
  }

  if (y > summaryTop) {
    drawColumnLines(boxBottom);
    doc.addPage();
    drawHeader();
  }
  drawColumnLines(summaryTop);

  // ---------------------------------------------------------------- Summary
  const totals = invoice.totals;
  const wordsTop = summaryTop + summaryHeight;
  const netTop = wordsTop - 9;

  doc.line(left, summaryTop, right, summaryTop);
  doc.line(splitX, summaryTop, splitX, wordsTop);
  doc.line(amountX, summaryTop, amountX, wordsTop);

  const rows: [string, string, number][] = [['GOODS VALUE', '', totals.goodsValue]];
  const addRow = (label: string, percent: number, amount: number) =>
    rows.push([label, percent ? `@ ${percent}%` : '', amount]);
  if (totals.discountAmount > 0) addRow('LESS DISCOUNT', totals.discountPercent, -totals.discountAmount);
  if (totals.packingAmount > 0) addRow('PACKING', totals.packingPercent, totals.packingAmount);
  if (totals.transportCharges > 0) addRow('TRANSPORT', 0, totals.transportCharges);
  // A tax left off the bill is not printed
  if (totals.cgstPercent > 0) addRow('CGST', totals.cgstPercent, totals.cgstAmount);
  if (totals.sgstPercent > 0) addRow('SGST', totals.sgstPercent, totals.sgstAmount);
  if (totals.igstAmount > 0) addRow('IGST', totals.igstPercent, totals.igstAmount);
  if (totals.roundOff !== 0) addRow('ROUND OFF', 0, totals.roundOff);

  font(8.5);
  rows.forEach(([label, percent, amount], i) => {
    const ry = summaryTop + 4.5 + i * 4.1;
    doc.text(label, splitX + 3, ry);
    doc.text(percent, splitX + 36, ry);
    doc.text(amount.toFixed(2), right - 2, ry, { align: 'right' });
  });

  doc.line(splitX, netTop, right, netTop);
  font(11, 'bold');
  doc.text('NET AMOUNT', splitX + 3, netTop + 6);
  doc.text(totals.netAmount.toFixed(2), right - 2, netTop + 6, { align: 'right' });

  // Packing detail, bank details and payment QR
  const cases = totals.totalCases || invoice.items.reduce((sum, i) => sum + (i.noOfCases || 0), 0);
  font(9, 'bold');
  doc.text(`PACKING DETAIL : ${cases} CASES`, left + 2, summaryTop + 6.5);
  const bankTop = summaryTop + 10;
  doc.line(left, bankTop, splitX, bankTop);

  const bank: [string, string | undefined][] = [
    ['BANK NAME', business.bankName],
    ['ACCOUNT NO', business.bankAccountNo],
    ['IFSC', business.bankIfsc]
  ];
  if (bank.some(([, value]) => value)) {
    font(8.5, 'bold');
    doc.text('OUR BANK DETAILS :', left + 2, bankTop + 7.5);
    font(8.5);
    bank.forEach(([label, value], i) => {
      const by = bankTop + 15 + i * 5.5;
      doc.text(label, left + 2, by);
      doc.text(`:  ${value || ''}`, left + 27, by);
    });
  }

  const upiId = business.upiId || '9159017999@okbizaxis';
  // Boxed payment QR to the right of the bank details
  const qrBox = { x: 76, y: bankTop + 2, size: 30 };
  const qrCenter = qrBox.x + qrBox.size / 2;
  const qrSize = 26;
  const qrX = qrBox.x + 2;
  const qrY = qrBox.y + 2;
  doc.rect(qrBox.x, qrBox.y, qrBox.size, qrBox.size);

  if (invoice.paymentStatus === 'paid') {
    doc.setDrawColor(5, 150, 105);
    doc.setTextColor(4, 120, 87);
    doc.setLineWidth(0.6);
    doc.rect(qrBox.x + 2, qrBox.y + 4, qrBox.size - 4, 22);
    font(13, 'bold');
    doc.text('PAID', qrCenter, qrY + 12, { align: 'center' });
    font(7, 'bold');
    doc.text(`Rs. ${totals.netAmount.toFixed(2)}`, qrCenter, qrY + 18.5, { align: 'center' });
    doc.setDrawColor(0, 0, 0);
    doc.setTextColor(0, 0, 0);
    doc.setLineWidth(0.3);
  } else {
    try {
      const payee = encodeURIComponent(business.shopName);
      const note = encodeURIComponent(`Bill_${invoice.invoiceNumber}`);
      const url = `upi://pay?pa=${upiId}&pn=${payee}&am=${totals.netAmount.toFixed(2)}&cu=INR&tn=${note}`;
      const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
      const cell = qrSize / qr.modules.size;
      doc.setFillColor(0, 0, 0);
      for (let r = 0; r < qr.modules.size; r++) {
        for (let col = 0; col < qr.modules.size; col++) {
          if (qr.modules.get(r, col)) doc.rect(qrX + col * cell, qrY + r * cell, cell, cell, 'F');
        }
      }
    } catch (err) {
      console.error('Failed to generate UPI QR Code:', err);
    }
  }

  // ---------------------------------------------------------------- Words, notes, signature
  const footTop = wordsTop + wordsHeight;
  doc.line(left, wordsTop, right, wordsTop);
  doc.line(left, footTop, right, footTop);
  doc.line(splitX, footTop, splitX, boxBottom);

  font(9);
  doc.text(`Rupees ${totals.amountInWords}`, left + 2, wordsTop + 4.8);

  if (business.interestNote) {
    font(8);
    doc.text(doc.splitTextToSize(business.interestNote, splitX - left - 4), left + 2, footTop + 5);
  }
  font(7.5);
  doc.text('E.&O.E', left + 2, boxBottom - 2);

  const signCenter = (splitX + right) / 2;
  font(9, 'bold');
  doc.text(`For ${business.shopName.toUpperCase()}`, signCenter, footTop + 5, { align: 'center' });

  // Footers are drawn last, once the page count is known
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    font(8, 'bold');
    if (business.email) doc.text(`E-Mail : ${business.email}`, left, 288);
    doc.text(`Page :   ${page}   of   ${pages}`, right - 2, 288, { align: 'right' });
  }

  return doc;
}
