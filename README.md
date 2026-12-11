# Crackers Billing

Offline billing software for fireworks and cracker shops. It runs in the browser on a computer, tablet or phone, keeps all data on the device, and needs no server or subscription.

Built with React, TypeScript, Vite, Tailwind CSS, IndexedDB and jsPDF.

## Features

### Billing
- Choose **Wholesale** or **Retail** when the app opens.
- Add products by S.No or name using only the keyboard.
- **Wholesale:** No. of Case, Per Case, unit (Pkt, Unit, Box, Piece, Bag) and a typed rate per unit. Quantity is cases × per case.
- **Retail:** retail rates are filled in automatically.
- Discount, packing charge, transport, total cases and round off.
- An unfinished bill is kept if the page is reloaded or closed.

### Bills (A4 PDF)
| Type | Layout |
|---|---|
| **Wholesale** | "Estimated Bill" marked DUPLICATE, with case-wise columns, optional CGST and SGST, bank details and a UPI QR code |
| **Retail** | Retail invoice with a UPI QR code, or a "Paid in full" stamp |

Bills can be previewed, printed, downloaded, shared, or sent through **WhatsApp Web** to the customer's number.

### Payments
- Mark a bill paid or unpaid.
- Retail bills can take **part payments**. The balance is shown in History, and the QR code asks only for what is still due.

### History and customers
- History shows only the type you are working in (wholesale or retail), with search, date and status filters.
- The **Customers** page lists past buyers and the products in each of their orders.
- Export invoices or customer details to Excel.

### Sales dashboard
- Today, last 7 days and last 30 days, with comparisons.
- Views by date, week, month, year or a custom range.
- A rough estimate of the next 7 days' sales. It does not predict festival rushes such as Deepavali.
- Top products, category share, and PDF or Excel reports.

### Products and settings
- 151 products from the 2026 wholesale price list, with add, edit, delete and CSV import and export.
- Shop details, logo, UPI ID, bank details, tax rates and bill notes.
- Full backup and restore as a JSON file.

## Getting started

You need [Node.js](https://nodejs.org) 18 or later.

```bash
git clone https://github.com/Balajishankarganesh/EBilling.git
cd EBilling
npm install
npm run dev
```

Open `http://localhost:5173`. On first run, enter your shop details.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server |
| `npm test` | Runs the automated tests (calculations, amount in words, CSV, PDF) |
| `npm run build` | Type-checks and builds the app into `dist/` |
| `npm run preview` | Serves the built app locally |

`Crackers_Billing.bat` starts the app on Windows by double-click. Edit the folder path inside it to match where you cloned the project.

## Before first use

Check these in **Settings**. The code ships with sample shop values that must not appear on your bills.

- Shop name, address, GSTIN and phone numbers
- **UPI ID**, which receives the money from the QR code
- **Bank name, account number and IFSC** (printed on wholesale bills)
- CGST and SGST rates. Charge tax only if your business is registered to collect it.

## Using it on a phone

The layout adapts to phones and tablets.

- **Quick try on the same Wi-Fi:** run `npm run dev -- --host` and open the "Network" address on the phone. Anyone on that network can open it while it runs.
- **Everyday use:** host the `dist/` folder at an `https` address, then use **Install app** (Android Chrome) or **Share → Add to Home Screen** (iPhone Safari).

Each device keeps its own data. To copy it across, use **Export Full Backup** on one and **Restore Backup** on the other.

## Your data

- Everything is stored in the browser on that device. Nothing is uploaded.
- Clearing the browser's site data deletes it, so **export a backup regularly**.
- Restoring a backup replaces the current settings, products and bills.

## Limitations

- No syncing between devices and no user accounts or passwords.
- No stock or inventory tracking.
- WhatsApp Web cannot be given a file by a website: the PDF downloads and you attach it in the chat.
- Click **Save & Next Bill** after each sale. Otherwise the next bill reuses the same number and replaces the earlier one.

## Project structure

```
src/
  components/   Screens and UI parts
  db/           IndexedDB storage and the product catalogue
  types/        TypeScript types
  utils/        Calculations, PDFs, exports, payments and sales figures
  test/         Automated tests
```

## Maintainer

Maintained by [balaji00370](https://github.com/balaji00370).
