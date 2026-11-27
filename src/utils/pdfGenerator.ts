import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { InvoiceData } from '../types/invoice';
import { BusinessSettings } from '../types/business';

export function generateInvoicePDF(invoice: InvoiceData, business: BusinessSettings): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const left = 10;
  const right = 200;
  const contentWidth = 190;
  const splitX = 120; // Divider for client/invoice details and summary left/right

  // Column X positions for product table
  // S.No: 10-20 (10mm)
  // ID: 20-32 (12mm)
  // Product Name: 32-108 (76mm)
  // Quantity: 108-124 (16mm)
  // Rate: 124-144 (20mm)
  // Per: 144-164 (20mm)
  // Amount: 164-200 (36mm)
  const colX = [10, 20, 32, 108, 124, 144, 164, 200];

  // Helper: Draw Header (Identical on every page, just like KOVAI SENTHIL 1.pdf)
  const drawPageHeader = (pdf: jsPDF) => {
    // 1. Top INVOICE bar (y: 10 to 18)
    pdf.setFillColor(235, 235, 235);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.3);
    pdf.rect(left, 10, contentWidth, 8, 'FD');

    const isRetail = invoice.billingMode === 'retail';
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(0, 0, 0);
    pdf.text(isRetail ? 'RETAIL INVOICE' : 'INVOICE', left + contentWidth / 2, 15.5, { align: 'center' });
    pdf.setFontSize(9.5);
    pdf.text('(ORIGINAL)', right - 4, 15.5, { align: 'right' });

    // 2. Shop Details (y: 18 to 38)
    pdf.rect(left, 18, contentWidth, 20);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.text(business.shopName.toUpperCase(), left + contentWidth / 2, 23.5, { align: 'center' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    let curY = 27.5;
    if (business.addressLine1) {
      pdf.text(business.addressLine1.toUpperCase(), left + contentWidth / 2, curY, { align: 'center' });
      curY += 3.8;
    }
    if (business.addressLine2) {
      pdf.text(business.addressLine2.toUpperCase(), left + contentWidth / 2, curY, { align: 'center' });
      curY += 3.8;
    }
    const cityPin = `${business.city.toUpperCase()}${business.pincode ? ' - ' + business.pincode : ''}`;
    pdf.text(cityPin, left + contentWidth / 2, curY, { align: 'center' });

    // 3. GST & Contact Bar (y: 38 to 44)
    pdf.rect(left, 38, contentWidth, 6);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text(`GST No : ${business.gstin || ''}`, left + 2, 42.2);
    pdf.text(`Mobile No :  ${business.mobile || ''}`, left + 65, 42.2);
    if (business.phone) {
      pdf.text(`Phone No :  ${business.phone}`, right - 3, 42.2, { align: 'right' });
    }

    // 4. Client Details & Invoice Details Box (y: 44 to 74)
    pdf.rect(left, 44, contentWidth, 30);
    pdf.line(splitX, 44, splitX, 74); // Vertical split line
    pdf.line(left, 49, right, 49); // Mini header horizontal line

    // Header labels
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text('Client Details :', left + 2, 47.8);
    if (invoice.customer.agentName) {
      pdf.text(`Agent Name : ${invoice.customer.agentName}`, left + 35, 47.8);
    }
    pdf.text('Invoice Details :', splitX + 2, 47.8);

    // Left: Client data
    pdf.text('Client Name :', left + 2, 53.5);
    pdf.setFont('helvetica', 'bold');
    pdf.text(invoice.customer.name || '', left + 24, 53.5);

    pdf.setFont('helvetica', 'bold');
    pdf.text('Address 1 :', left + 2, 57.5);
    pdf.setFont('helvetica', 'normal');
    pdf.text(invoice.customer.addressLine1 || '', left + 24, 57.5);

    pdf.setFont('helvetica', 'bold');
    pdf.text('Address 2 :', left + 2, 61.5);
    pdf.setFont('helvetica', 'normal');
    pdf.text(invoice.customer.addressLine2 || '', left + 24, 61.5);

    pdf.setFont('helvetica', 'bold');
    pdf.text('City :', left + 2, 65.5);
    pdf.setFont('helvetica', 'bold');
    pdf.text(invoice.customer.city || '', left + 24, 65.5);

    // Green shaded bottom bar for Mobile & GSTIN (y: 68 to 74)
    pdf.setFillColor(220, 252, 231); // Pastel green matching reference
    pdf.rect(left + 0.1, 68, splitX - left - 0.2, 5.9, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.text('Mobile :', left + 2, 72.2);
    pdf.text(invoice.customer.mobile || '', left + 14, 72.2);
    pdf.text('GSTIN :', left + 62, 72.2);
    pdf.setFont('helvetica', 'normal');
    pdf.text(invoice.customer.gstin || '', left + 74, 72.2);

    // Right: Invoice details
    pdf.setFont('helvetica', 'bold');
    pdf.text('Invoice No :', splitX + 2, 58);
    pdf.setFontSize(11);
    pdf.text(String(invoice.invoiceNumber), splitX + 38, 58);

    pdf.setFontSize(7.5);
    pdf.text('Invoice Date :', splitX + 2, 65);
    pdf.setFontSize(8.5);
    pdf.text(invoice.invoiceDate, splitX + 38, 65);

    pdf.setFontSize(7.5);
    pdf.text('Bill Mode :', splitX + 2, 70.5);
    pdf.setFont('helvetica', 'bold');
    const payTag = invoice.paymentStatus === 'paid' ? ' (PAID)' : '';
    pdf.text(`${isRetail ? 'RETAIL' : 'WHOLESALE'}${payTag}`, splitX + 38, 70.5);

    // 5. Product Table Header (y: 74 to 81)
    pdf.rect(left, 74, contentWidth, 7);
    for (let i = 1; i < colX.length - 1; i++) {
      pdf.line(colX[i], 74, colX[i], 81);
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text('S.No', (colX[0] + colX[1]) / 2, 78.5, { align: 'center' });
    pdf.text('ID', (colX[1] + colX[2]) / 2, 78.5, { align: 'center' });
    pdf.text('Product Name', (colX[2] + colX[3]) / 2, 78.5, { align: 'center' });
    pdf.text('Quantity', (colX[3] + colX[4]) / 2, 78.5, { align: 'center' });
    pdf.text('Rate', (colX[4] + colX[5]) / 2, 78.5, { align: 'center' });
    pdf.text('Per', (colX[5] + colX[6]) / 2, 78.5, { align: 'center' });
    pdf.text('Amount', (colX[6] + colX[7]) / 2, 78.5, { align: 'center' });
  };

  // Helper: Draw Clean Footer (At absolute bottom, strictly outside invoice borders)
  const drawPageFooter = (pdf: jsPDF, pageNum: number, totalPages: number) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(0, 0, 0);
    pdf.text(`E-Mail : ${business.email || ''}`, left, 288);
    pdf.text(`Page :   ${pageNum}   of   ${totalPages}`, right - 2, 288, { align: 'right' });
  };

  // Wholesale Cracker Invoice Structure:
  // Page 1: Items up to 32 (with grid lines filling Page 1)
  // Page 2: Continuation lines (if any) or 5 empty grid rows, followed by the complete Summary Section exactly matching Image 2!
  const itemsPerPage = 32;
  const totalItemPages = Math.max(1, Math.ceil(invoice.items.length / itemsPerPage));
  // Total pages: If items fit on Page 1, Page 2 is the Settlement / Summary page (exactly 2 pages, matching reference KOVAI SENTHIL 1.pdf)
  // If >32 items (e.g. 40 items), Page 1 (32 items) + Page 2 (8 items + summary) = 2 pages, or Page 3 if needed.
  let totalPages = totalItemPages + 1;
  if (invoice.items.length > itemsPerPage && (invoice.items.length % itemsPerPage) <= 12) {
    // If the last page has <= 12 items, summary can fit right below them on that same page!
    totalPages = totalItemPages;
  }

  let currentItemIdx = 0;

  // Render Page 1 (and subsequent item pages if > 32 items)
  for (let page = 1; page <= totalItemPages; page++) {
    if (page > 1) {
      doc.addPage();
    }
    drawPageHeader(doc);

    const startY = 81;
    const rowHeight = 5.8;
    const maxRowsOnPage = 33;
    let y = startY;

    const pageItemsEnd = Math.min(invoice.items.length, page * itemsPerPage);

    // Draw rows for items
    for (let r = 0; r < maxRowsOnPage; r++) {
      const nextY = y + rowHeight;
      // Draw row bottom line
      doc.line(left, nextY, right, nextY);
      // Draw vertical column dividers for this row
      for (let i = 0; i < colX.length; i++) {
        doc.line(colX[i], y, colX[i], nextY);
      }

      if (currentItemIdx < pageItemsEnd) {
        const item = invoice.items[currentItemIdx];
        const sNoStr = String(currentItemIdx + 1).padStart(2, '0');
        const isNet = !item.isDiscountable;
        const nameText = isNet ? `* ${item.productName}` : item.productName;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.text(sNoStr, (colX[0] + colX[1]) / 2, y + 4.2, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.text(item.displayId || '', (colX[1] + colX[2]) / 2, y + 4.2, { align: 'center' });

        doc.setFont('helvetica', isNet ? 'bold' : 'normal');
        doc.text(nameText, colX[2] + 2, y + 4.2);

        doc.setFont('helvetica', 'normal');
        doc.text(String(item.quantity), colX[4] - 2, y + 4.2, { align: 'right' });
        doc.text(Number(item.rate).toFixed(2), colX[5] - 2, y + 4.2, { align: 'right' });
        doc.text(item.per || '1 Box', (colX[5] + colX[6]) / 2, y + 4.2, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.text(Number(item.amount).toFixed(2), colX[7] - 2, y + 4.2, { align: 'right' });

        currentItemIdx++;
      }

      y = nextY;
    }

    drawPageFooter(doc, page, totalPages);
  }

  // Now Render Final Summary Page (EXACT Replica of Image 2!)
  doc.addPage();
  drawPageHeader(doc);

  let currentY = 81;
  const gridRowHeight = 5.6;
  const emptyGridRows = 5; // 5 empty continuation grid rows at top, matching Image 2 exactly

  for (let r = 0; r < emptyGridRows; r++) {
    const nextY = currentY + gridRowHeight;
    doc.line(left, nextY, right, nextY);
    for (let i = 0; i < colX.length; i++) {
      doc.line(colX[i], currentY, colX[i], nextY);
    }
    currentY = nextY;
  }

  // Summary Section Starts at currentY (approx 109mm)
  const summaryStartY = currentY;
  const rightColX = splitX; // 120mm
  const rightWidth = right - rightColX; // 80mm
  const leftWidth = rightColX - left; // 110mm

  // 8 calculation rows on the right
  const calcRowHeight = 7.2;
  const summaryBoxHeight = calcRowHeight * 8; // ~57.6mm
  const summaryEndY = summaryStartY + summaryBoxHeight;

  // Outer border around summary box and vertical divider
  doc.setLineWidth(0.3);
  doc.rect(left, summaryStartY, contentWidth, summaryBoxHeight);
  doc.line(rightColX, summaryStartY, rightColX, summaryEndY);

  // -------------------------------------------------------------------------
  // RIGHT COLUMN: 8 Calculation Rows (Goods Value, Discount, Sub-total, Packing, Tax, Sub-total, Round Off, Net Amount)
  // -------------------------------------------------------------------------
  const calcRows = [
    { label: 'Goods Value :', val: invoice.totals.goodsValue.toFixed(2), pct: '' },
    {
      label: 'Discount % :',
      pct: invoice.totals.discountPercent > 0 ? invoice.totals.discountPercent.toFixed(2) : '.00',
      val: invoice.totals.discountAmount > 0 ? invoice.totals.discountAmount.toFixed(2) : '.00'
    },
    { label: 'Sub-Total :', val: invoice.totals.subTotalAfterDiscount.toFixed(2), pct: '' },
    {
      label: 'Packing % :',
      pct: invoice.totals.packingPercent > 0 ? invoice.totals.packingPercent.toFixed(2) : '3.00',
      val: invoice.totals.packingAmount.toFixed(2)
    },
    { label: 'Total Tax :', val: invoice.totals.totalTax > 0 ? invoice.totals.totalTax.toFixed(2) : '.00', pct: '' },
    { label: 'Sub-Total :', val: invoice.totals.subTotalWithTaxAndPacking.toFixed(2), pct: '' },
    {
      label: 'Round Off :',
      val: invoice.totals.roundOff === 0
        ? '.00'
        : invoice.totals.roundOff > 0
        ? `.${Math.round(invoice.totals.roundOff * 100)}`
        : `-.${Math.round(Math.abs(invoice.totals.roundOff) * 100)}`,
      pct: ''
    },
    {
      label: 'Net Amount :',
      val: invoice.totals.netAmount.toFixed(2),
      pct: '',
      isNet: true
    }
  ];

  calcRows.forEach((row, i) => {
    const rowTop = summaryStartY + i * calcRowHeight;

    if (i > 0) {
      doc.line(rightColX, rowTop, right, rowTop);
    }

    if (row.isNet) {
      // Grey background for Net Amount row matching Image 2!
      doc.setFillColor(235, 235, 235);
      doc.rect(rightColX + 0.1, rowTop + 0.1, rightWidth - 0.2, calcRowHeight - 0.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
    }

    doc.text(row.label, rightColX + 2, rowTop + 5);

    if (row.pct) {
      doc.text(row.pct, rightColX + 36, rowTop + 5, { align: 'center' });
    }

    doc.text(row.val, right - 3, rowTop + 5, { align: 'right' });
  });

  // -------------------------------------------------------------------------
  // LEFT COLUMN: Transport, Cases, Tax Declaration, HSN, Tax breakdown, Discount Items Summary
  // -------------------------------------------------------------------------
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);

  // Line 1: Transport & Cases
  let lY = summaryStartY + 4.8;
  doc.setFont('helvetica', 'bold');
  doc.text(`Transport :  ${invoice.transport || ''}`, left + 2, lY);
  doc.text(`Total No.Of.Cases : ${invoice.totals.totalCases || 0}`, rightColX - 3, lY, { align: 'right' });

  // Line 2: Turn-over tax notice
  lY += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(
    business.taxExemptionNote || 'BELOW TURN-OVER LIMIT. (NO TAX COLLECTED.) {NON-TAX PAYER}.',
    left + 2,
    lY
  );

  // Line 3: Terms and Conditions
  lY += 3.8;
  doc.setFontSize(6.2);
  doc.text(
    business.termsAndConditions || "TERMS :SUBJECT TO SIVAKASI-JURISDICATION ONLY.GOODS ONCE SOLD CAN'T TAKEN BACK",
    left + 2,
    lY
  );

  // Line 4: HSNCODE inside a neat centered bordered rectangle
  lY += 6.5;
  const hsnBoxW = 42;
  const hsnBoxH = 6;
  const hsnBoxX = left + (leftWidth - hsnBoxW) / 2;
  doc.rect(hsnBoxX, lY - 4.5, hsnBoxW, hsnBoxH);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`HSNCODE : ${business.hsnCode || '3604'}`, hsnBoxX + hsnBoxW / 2, lY, { align: 'center' });

  // -------------------------------------------------------------------------
  // BELOW HSNCODE: DYNAMIC UPI PAYMENT QR CODE / PAID CONFIRMATION STAMP
  // -------------------------------------------------------------------------
  const isPaid = invoice.paymentStatus === 'paid';
  if (isPaid) {
    const stampX = left + 8;
    const stampY = summaryStartY + 23.5;
    const stampW = leftWidth - 16; // 94mm
    const stampH = 26; // 26mm

    // Light emerald green background
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(5, 150, 105);
    doc.setLineWidth(0.6);
    doc.rect(stampX, stampY, stampW, stampH, 'FD');

    // Inner dashed border for authentic receipt stamp look
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.3);
    doc.rect(stampX + 1.2, stampY + 1.2, stampW - 2.4, stampH - 2.4);

    // Big bold PAID stamp
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(4, 120, 87);
    doc.text('[ PAID IN FULL ]', stampX + stampW / 2, stampY + 8, { align: 'center' });

    // Amount
    doc.setFontSize(9.5);
    doc.setTextColor(6, 78, 59);
    doc.text(`AMOUNT PAID: Rs. ${invoice.totals.netAmount.toFixed(2)}`, stampX + stampW / 2, stampY + 14, { align: 'center' });

    // Mode & Date
    doc.setFontSize(7.5);
    doc.setTextColor(5, 150, 105);
    const methodText = (invoice.paymentMethod || 'UPI / Cash').toUpperCase();
    doc.text(`Payment Mode: ${methodText}  |  Date: ${invoice.invoiceDate}`, stampX + stampW / 2, stampY + 18.5, { align: 'center' });
    doc.setFontSize(6.5);
    doc.text('PAYMENT VERIFIED & RECEIVED WITH THANKS', stampX + stampW / 2, stampY + 22.5, { align: 'center' });

    // Reset styles
    doc.setTextColor(0, 0, 0);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
  } else {
    // UNPAID: Generate dynamic UPI payment QR code for the exact total amount!
    try {
      const upiId = business.upiId || '9159017999@okbizaxis';
      const upiPayee = encodeURIComponent(business.shopName || 'Selvi Crackers');
      const upiAmount = invoice.totals.netAmount.toFixed(2);
      const upiNote = encodeURIComponent(`Invoice_${invoice.invoiceNumber}`);
      const upiUrl = `upi://pay?pa=${upiId}&pn=${upiPayee}&am=${upiAmount}&cu=INR&tn=${upiNote}`;

      const qr = QRCode.create(upiUrl, { errorCorrectionLevel: 'M' });
      const modulesCount = qr.modules.size;
      const qrSize = 22; // 22mm x 22mm
      const cellSize = qrSize / modulesCount;
      const qrX = left + 8;
      const qrY = summaryStartY + 25.5;

      // Draw QR Code modules
      doc.setFillColor(0, 0, 0);
      for (let r = 0; r < modulesCount; r++) {
        for (let c = 0; c < modulesCount; c++) {
          if (qr.modules.get(r, c)) {
            doc.rect(qrX + c * cellSize, qrY + r * cellSize, cellSize, cellSize, 'F');
          }
        }
      }

      // Details next to QR code
      const infoX = qrX + qrSize + 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(217, 119, 6); // Orange
      doc.text('SCAN & PAY WITH UPI', infoX, qrY + 4.5);

      doc.setFontSize(10);
      doc.setTextColor(180, 83, 9);
      doc.text(`Rs. ${invoice.totals.netAmount.toFixed(2)}`, infoX, qrY + 9.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(50, 50, 50);
      doc.text(`UPI ID : ${upiId}`, infoX, qrY + 14);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.text('GPay • PhonePe • Paytm • BHIM', infoX, qrY + 17.5);
      doc.text(`Ref : Invoice #${invoice.invoiceNumber}`, infoX, qrY + 21);

      // Label under QR code
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(100, 100, 100);
      doc.text('SCAN WITH ANY APP', qrX + qrSize / 2, qrY + qrSize + 3, { align: 'center' });

      // Reset color
      doc.setTextColor(0, 0, 0);
    } catch (e) {
      console.error('Failed to generate UPI QR Code:', e);
    }
  }

  // -------------------------------------------------------------------------
  // ROW BELOW SUMMARY: Rupees In Words
  // -------------------------------------------------------------------------
  const wordsRowY = summaryEndY;
  const wordsRowH = 8.5;
  doc.line(left, wordsRowY, right, wordsRowY);
  doc.line(left, wordsRowY + wordsRowH, right, wordsRowY + wordsRowH);
  doc.line(left, wordsRowY, left, wordsRowY + wordsRowH);
  doc.line(right, wordsRowY, right, wordsRowY + wordsRowH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('(Rupees In Words : )', left + 2, wordsRowY + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.text(invoice.totals.amountInWords, left + 35, wordsRowY + 5.5);

  // -------------------------------------------------------------------------
  // SIGNATURE SECTION
  // -------------------------------------------------------------------------
  const sigRowY = wordsRowY + wordsRowH;

  // Only the right side has a signature box in Image 2!
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`For ${business.shopName}`, rightColX + rightWidth / 2, sigRowY + 7, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(business.signatureText || 'Authorized Signature', rightColX + rightWidth / 2, sigRowY + 19, {
    align: 'center'
  });

  // Draw Page 2 Footer
  drawPageFooter(doc, totalPages, totalPages);

  return doc;
}
