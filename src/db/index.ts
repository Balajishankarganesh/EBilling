import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Product } from '../types/product';
import { BusinessSettings, DEFAULT_BUSINESS_SETTINGS } from '../types/business';
import { InvoiceData } from '../types/invoice';
import { DEFAULT_PRODUCTS } from './defaultCatalog';

interface CrackerBillDB extends DBSchema {
  settings: {
    key: string;
    value: any;
  };
  products: {
    key: string;
    value: Product;
    indexes: {
      'by-display-id': string;
      'by-category': string;
      'by-name': string;
    };
  };
  counters: {
    key: string;
    value: number;
  };
  invoices: {
    key: number;
    value: InvoiceData;
    indexes: {
      'by-customer-mobile': string;
      'by-customer-name': string;
      'by-date': string;
    };
  };
}

const DB_NAME = 'CrackersBillingDB';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<CrackerBillDB>> | null = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<CrackerBillDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
        if (!db.objectStoreNames.contains('products')) {
          const productStore = db.createObjectStore('products', { keyPath: 'id' });
          productStore.createIndex('by-display-id', 'displayId');
          productStore.createIndex('by-category', 'category');
          productStore.createIndex('by-name', 'name');
        }
        if (!db.objectStoreNames.contains('counters')) {
          db.createObjectStore('counters');
        }
        if (!db.objectStoreNames.contains('invoices')) {
          const invoiceStore = db.createObjectStore('invoices', { keyPath: 'invoiceNumber' });
          invoiceStore.createIndex('by-customer-mobile', 'customer.mobile');
          invoiceStore.createIndex('by-customer-name', 'customer.name');
          invoiceStore.createIndex('by-date', 'invoiceDate');
        }
      },
    });
  }
  return dbPromise;
}

export async function isFirstTimeSetup(): Promise<boolean> {
  const db = await getDB();
  const setupDone = await db.get('settings', 'is_setup_completed');
  return !setupDone;
}

export async function completeFirstTimeSetup(settings: BusinessSettings): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['settings', 'counters', 'products'], 'readwrite');
  await tx.objectStore('settings').put(settings, 'business_settings');
  await tx.objectStore('settings').put(true, 'is_setup_completed');
  await tx.objectStore('counters').put(settings.nextInvoiceNumber || 1, 'next_invoice_number');
  
  // Seed default products if empty
  const count = await tx.objectStore('products').count();
  if (count === 0) {
    for (const p of DEFAULT_PRODUCTS) {
      await tx.objectStore('products').put(p);
    }
  }
  await tx.done;
}

export async function getSettings(): Promise<BusinessSettings> {
  const db = await getDB();
  const settings = await db.get('settings', 'business_settings');
  if (!settings) {
    return DEFAULT_BUSINESS_SETTINGS;
  }
  const nextNum = await db.get('counters', 'next_invoice_number');
  // Settings saved before the bank details were known hold three blank fields
  const hasBank = settings.bankName || settings.bankAccountNo || settings.bankIfsc;
  const { bankName, bankAccountNo, bankIfsc } = DEFAULT_BUSINESS_SETTINGS;
  return {
    ...DEFAULT_BUSINESS_SETTINGS,
    ...settings,
    ...(hasBank ? {} : { bankName, bankAccountNo, bankIfsc }),
    nextInvoiceNumber: typeof nextNum === 'number' ? nextNum : (settings.nextInvoiceNumber || 1)
  };
}

export async function saveSettings(settings: BusinessSettings): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['settings', 'counters'], 'readwrite');
  await tx.objectStore('settings').put(settings, 'business_settings');
  if (settings.nextInvoiceNumber !== undefined) {
    await tx.objectStore('counters').put(settings.nextInvoiceNumber, 'next_invoice_number');
  }
  await tx.done;
}

export async function getNextInvoiceNumber(): Promise<number> {
  const db = await getDB();
  const num = await db.get('counters', 'next_invoice_number');
  return typeof num === 'number' ? num : 1;
}

/**
 * Increment invoice number atomically in a local transaction
 * Only called when invoice is successfully finalized
 */
export async function finalizeAndIncrementInvoiceNumber(): Promise<number> {
  const db = await getDB();
  const tx = db.transaction('counters', 'readwrite');
  const store = tx.objectStore('counters');
  const current = (await store.get('next_invoice_number')) ?? 1;
  const next = current + 1;
  await store.put(next, 'next_invoice_number');
  await tx.done;
  return current;
}

export async function getAllProducts(): Promise<Product[]> {
  const db = await getDB();
  const count = await db.count('products');
  if (count === 0) {
    // Initial load
    const tx = db.transaction('products', 'readwrite');
    for (const p of DEFAULT_PRODUCTS) {
      await tx.store.put(p);
    }
    await tx.done;
    return DEFAULT_PRODUCTS;
  }

  // Automatic upgrade: If store contains the old bulk list (count < 150 or old id 'selvi_1'),
  // upgrade to the complete 151 wholesale price list.
  const oldSample = await db.get('products', 'selvi_1');
  if (oldSample || count < 150) {
    const tx = db.transaction('products', 'readwrite');
    await tx.store.clear();
    for (const p of DEFAULT_PRODUCTS) {
      await tx.store.put(p);
    }
    await tx.done;
    return DEFAULT_PRODUCTS;
  }

  return db.getAll('products');
}

export async function saveProduct(product: Product): Promise<void> {
  const db = await getDB();
  await db.put('products', product);
}

export async function deleteProduct(productId: string): Promise<void> {
  const db = await getDB();
  await db.delete('products', productId);
}

export async function bulkUpsertProducts(products: Product[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('products', 'readwrite');
  for (const product of products) {
    await tx.store.put(product);
  }
  await tx.done;
}

export async function resetProductsToDemo(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('products', 'readwrite');
  await tx.store.clear();
  for (const product of DEFAULT_PRODUCTS) {
    await tx.store.put(product);
  }
  await tx.done;
}

// ==========================================
// INVOICE & CUSTOMER HISTORY STORAGE
// ==========================================

export async function saveInvoice(invoice: InvoiceData): Promise<void> {
  const db = await getDB();
  const existing = await db.get('invoices', invoice.invoiceNumber);
  const toSave: InvoiceData = {
    ...invoice,
    createdAt: existing?.createdAt || invoice.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  await db.put('invoices', toSave);
}

export async function getAllInvoices(): Promise<InvoiceData[]> {
  const db = await getDB();
  const invoices = await db.getAll('invoices');
  // Sort descending by invoiceNumber (newest invoices first)
  return invoices.sort((a, b) => b.invoiceNumber - a.invoiceNumber);
}

export async function getInvoiceByNumber(invoiceNumber: number): Promise<InvoiceData | undefined> {
  const db = await getDB();
  return db.get('invoices', invoiceNumber);
}

export async function deleteInvoice(invoiceNumber: number): Promise<void> {
  const db = await getDB();
  await db.delete('invoices', invoiceNumber);
}

export async function updateInvoicePaymentStatus(
  invoiceNumber: number,
  status: 'paid' | 'unpaid',
  method?: 'upi' | 'cash' | 'gpay' | 'phonepe' | 'card'
): Promise<InvoiceData | undefined> {
  const db = await getDB();
  const inv = await db.get('invoices', invoiceNumber);
  if (!inv) return undefined;
  const updated: InvoiceData = {
    ...inv,
    paymentStatus: status,
    paymentMethod: status === 'paid' ? (method || inv.paymentMethod || 'upi') : undefined,
    // Marking a bill unpaid also forgets any part payments recorded on it
    payments: status === 'paid' ? inv.payments : undefined,
    updatedAt: new Date().toISOString()
  };
  await db.put('invoices', updated);
  return updated;
}

export interface BackupData {
  version: number;
  exportedAt: string;
  settings: BusinessSettings;
  nextInvoiceNumber: number;
  products: Product[];
  invoices?: InvoiceData[];
}

export async function exportBackupData(): Promise<BackupData> {
  const settings = await getSettings();
  const nextInvoiceNumber = await getNextInvoiceNumber();
  const products = await getAllProducts();
  const invoices = await getAllInvoices();
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings,
    nextInvoiceNumber,
    products,
    invoices
  };
}

export async function restoreBackupData(backup: BackupData): Promise<void> {
  if (!backup || !backup.settings || !Array.isArray(backup.products)) {
    throw new Error('Invalid backup file format');
  }
  const db = await getDB();
  const tx = db.transaction(['settings', 'counters', 'products', 'invoices'], 'readwrite');
  await tx.objectStore('settings').put(backup.settings, 'business_settings');
  await tx.objectStore('settings').put(true, 'is_setup_completed');
  await tx.objectStore('counters').put(backup.nextInvoiceNumber ?? 1, 'next_invoice_number');
  
  await tx.objectStore('products').clear();
  for (const p of backup.products) {
    await tx.objectStore('products').put(p);
  }

  if (Array.isArray(backup.invoices)) {
    await tx.objectStore('invoices').clear();
    for (const inv of backup.invoices) {
      await tx.objectStore('invoices').put(inv);
    }
  }

  await tx.done;
}
