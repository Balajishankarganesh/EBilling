import { Product } from '../types/product';

export function exportProductsToCSV(products: Product[]): string {
  const headers = ['Internal ID', 'Display ID', 'Product Name', 'Category', 'Wholesale Rate', 'Retail Rate', 'Billing Unit', 'Case Qty', 'Discount Eligible'];
  const rows = products.map(p => [
    p.id,
    p.displayId,
    `"${p.name.replace(/"/g, '""')}"`,
    `"${p.category.replace(/"/g, '""')}"`,
    p.wholesaleRate !== null && p.wholesaleRate !== undefined ? p.wholesaleRate : (p.rate ?? ''),
    p.retailRate !== null && p.retailRate !== undefined ? p.retailRate : '',
    `"${p.unit.replace(/"/g, '""')}"`,
    `"${(p.caseQty || '').replace(/"/g, '""')}"`,
    p.isDiscountable ? 'YES' : 'NO'
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
}

export function parseCSVToProducts(csvText: string): Product[] {
  const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length <= 1) return [];

  const parseLine = (line: string): string[] => {
    const result: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === ',' && !inQuotes) {
        result.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    result.push(cur.trim());
    return result;
  };

  const parsedProducts: Product[] = [];
  // Skip header line
  for (let i = 1; i < lines.length; i++) {
    const cols = parseLine(lines[i]);
    if (cols.length >= 4) {
      const id = cols[0] || `custom_${Date.now()}_${i}`;
      const displayId = cols[1] || `${i}`;
      const name = cols[2] || '';
      const category = cols[3] || 'GENERAL';
      
      let wholesaleRate: number | null = null;
      let retailRate: number | null = null;
      let unit = '1 Box';
      let caseQty = '';
      let isDiscountable = true;

      // Check if 9 columns (has both wholesale and retail) or 8 columns
      if (cols.length >= 9) {
        wholesaleRate = cols[4] !== '' && !isNaN(Number(cols[4])) ? Number(cols[4]) : null;
        retailRate = cols[5] !== '' && !isNaN(Number(cols[5])) ? Number(cols[5]) : null;
        unit = cols[6] || '1 Box';
        caseQty = cols[7] || '';
        const discountEligibleStr = (cols[8] || '').toUpperCase();
        isDiscountable = discountEligibleStr !== 'NO' && discountEligibleStr !== 'FALSE';
      } else {
        const rateStr = cols[4];
        wholesaleRate = rateStr !== '' && !isNaN(Number(rateStr)) ? Number(rateStr) : null;
        retailRate = wholesaleRate ? Math.round(wholesaleRate * 1.30) : null;
        unit = cols[5] || '1 Box';
        caseQty = cols[6] || '';
        const discountEligibleStr = (cols[7] || '').toUpperCase();
        isDiscountable = discountEligibleStr !== 'NO' && discountEligibleStr !== 'FALSE';
      }

      if (name) {
        parsedProducts.push({
          id,
          displayId,
          name,
          category,
          rate: wholesaleRate,
          wholesaleRate,
          retailRate,
          unit,
          caseQty,
          isDiscountable
        });
      }
    }
  }

  return parsedProducts;
}

export function downloadCSV(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
