export interface Product {
  id: string; // Unique internal ID (e.g. "selvi_w_1")
  displayId: string; // Original displayed ID (e.g. "1")
  name: string; // Product name
  category: string; // Category name (e.g. "ONE SOUND CRACKERS", "BOMBS")
  rate: number | null; // Primary selling rate (wholesale rate)
  wholesaleRate?: number | null; // Explicit wholesale rate
  retailRate?: number | null; // Explicit retail rate
  unit: string; // Billing unit (e.g. "1 Pkt", "1 Box", "1 Bag")
  caseQty?: string; // Reference case quantity
  isDiscountable: boolean; // True for discount eligible, false for net-rate items
}

export type ProductInput = Omit<Product, 'id'> & { id?: string };
