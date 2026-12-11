# Crackers Billing – Lightweight Offline Mobile & Desktop Billing Software

A high-performance, offline-first Progressive Web Application (PWA) designed specifically for fireworks and cracker shops. Built with **React.js, TypeScript, Vite, Tailwind CSS, IndexedDB, and jsPDF**.

Designed for commercial single-device installation with zero cloud dependencies, zero subscription overhead, and instant invoice generation.

---

## 🌟 Key Highlights & Features

- **4-Screen Architecture**:
  1. **Billing** (Rapid S.No entry bar, instant live calculations, Wholesale & Retail mode switch, UPI payment QR code, one-click bill reset)
  2. **Sales & Customer History** (Complete purchase records, customer profiles, total spend & balance metrics, 1-click payment status update, reprint/share)
  3. **Products** (View, search, category filter, wholesale/retail pricing, add/edit/delete, CSV import/export)
  4. **Settings** (Business profile, logo upload, UPI ID for QR code, tax & packing defaults, full JSON backup & restore)
- **Dynamic UPI Payment QR Code**: Synchronously generated vector QR code below `HSNCODE : 3604` for the exact payable amount; automatically transforms into an official emerald `[ PAID IN FULL ]` receipt stamp once paid.
- **Customer Purchase History**: Grouped customer records with order count, total spend, payment breakdown, and direct invoice reprint/WhatsApp sharing.
- **Offline PWA & 1-Click Desktop Launcher**: Runs completely offline. Includes `Crackers_Billing.bat` for instant 1-click startup from Windows Desktop.
- **Wholesale Estimated Bill**: Wholesale mode prints an `ESTIMATED BILL (DUPLICATE)` with case-wise packing columns, bank details and a UPI QR code. The PDF layout described below is the retail invoice.
- **Pixel-Perfect PDF Generation**: A4 portrait invoice based on the `KOVAI SENTHIL 1.pdf` layout, with table rows only for listed products, expanding to multiple pages for 100+ items.
- **Complete Extracted Catalogue**: Pre-loaded with all 151 items from the 2026 Wholesale Price List.
- **Exact Accounting Logic**: Integer paise precision calculations covering Goods Value, Discount %, Packing % (default 3%), SGST/CGST/IGST, Round Off, and Indian Currency Amount in Words.

---

## 🏗️ Technical Stack

| Layer | Technology |
|---|---|
| Frontend Framework | React 18 with TypeScript |
| Build Tool | Vite 6 |
| Styling | Tailwind CSS |
| Local Database | IndexedDB (via `idb`) |
| PDF Engine | `jspdf` & `jspdf-autotable` |
| Offline / PWA | `vite-plugin-pwa` (Workbox Service Worker) |
| Icons | Lucide React |

---

## 🚀 Quick Start & Local Development

### 1. Prerequisites
- Node.js v18+ (tested on Node v24.14.0)
- npm or pnpm

### 2. Install Dependencies
```bash
npm install
```

### 3. Run Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 4. Run Automated Test Suite
```bash
npm test
```
Executes automated tests validating:
- 120-item catalog extraction & duplicate ID handling
- Indian currency number-to-words
- Financial calculations for 1, 10, 32, and 100 items
- Exact reproduction of reference invoice 615 totals
- CSV export & import roundtrip
- Multi-page PDF generation without overlapping content

### 5. Build for Production
```bash
npm run build
```
Creates an optimized, production-ready PWA bundle in the `dist/` directory with service workers and web manifest ready for deployment.

---

## 📱 Mobile Installation Instructions

### Android (Google Chrome)
1. Open the hosted web application URL in Google Chrome (must be served over HTTPS or localhost).
2. Chrome will automatically display an **"Add to Home Screen"** or **"Install App"** prompt at the bottom.
3. If not shown, tap the three dots menu (⋮) in the top-right corner of Chrome.
4. Tap **"Install app"** or **"Add to Home screen"**.
5. The application icon will appear on the Android home screen and app launcher.
6. Once launched from the home screen, the app runs in full-screen standalone mode and functions 100% offline.

### iPhone / iPad (Apple Safari)
1. Open the hosted web application URL in Safari (iOS requires Safari for PWA installation).
2. Tap the **Share** button (box with an upward arrow) at the bottom toolbar.
3. Scroll down and tap **"Add to Home Screen"**.
4. Tap **"Add"** in the top-right corner.
5. The app icon will appear on your iPhone home screen. It launches without browser address bars and works offline.

---

## 🖨️ PDF Invoice Structure & Sample Recreation

The invoice layout mirrors `KOVAI SENTHIL 1.pdf`:

- **Header**:
  - `INVOICE (ORIGINAL)` banner
  - Shop name, full address, GST No, Mobile No, Phone No
  - Client Details box & Invoice Details box (Invoice No & Date)
- **Product Table**:
  - `S.No` | `ID` | `Product Name` | `Quantity` | `Rate` | `Per` | `Amount`
  - Non-discount items are marked with an asterisk (`*`)
- **Summary Section (always at the bottom of the last page)**:
  - Transport & Total Cases counter
  - Tax exemption note (`BELOW TURN-OVER LIMIT. (NO TAX COLLECTED.) {NON-TAX PAYER}.`)
  - Terms & Conditions (`SUBJECT TO SIVAKASI-JURISDICATION ONLY. GOODS ONCE SOLD CAN'T TAKEN BACK`)
  - HSN code (`3604`)
  - Tax breakdown (SGST %, CGST %, IGST %, Total Tax)
  - Discount item count and value breakdown
  - Amount in words in Indian currency (e.g. `Ten Thousand Six Hundred Sixty Nine Only`)
  - Right summary column: Goods Value, Discount %, Subtotal, Packing % (3%), Total Tax, Round Off, Net Amount
  - Authorized signature block (`For <Shop Name>`)

---

## 💾 Data Safety & Backup

Because this software is built for single-device offline independence without a recurring cloud fee:
- All data resides strictly inside the browser's IndexedDB.
- **Regular Backups**: Go to **Settings → Export Full Backup (JSON)**. This downloads a complete backup containing your business profile, next invoice counter, and custom product catalog.
- **Restoration**: On any new phone or after browser cache resets, go to **Settings → Restore Backup** to restore all records instantly.

---

## ⚖️ License & Commercial Deployment

Designed for commercial sale to individual shop owners. Each shop receives an independent, local installation configured for their business identity.
