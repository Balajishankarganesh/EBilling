import json

with open('scripts/extracted_products.json', 'r', encoding='utf-8') as f:
    products = json.load(f)

lines = []
lines.append("import { Product } from '../types/product';")
lines.append("")
lines.append("/**")
lines.append(" * SELVI CRACKERS BAZAR & FIREWORKS INDUSTRIES")
lines.append(" * 151 PRODUCTS FROM WHOLESALE PRICE LIST 2026")
lines.append(" * With both Wholesale and Retail pricing support.")
lines.append(" */")
lines.append("export const DEFAULT_PRODUCTS: Product[] = [")

current_category = None
for p in products:
    cat = p['category']
    if cat != current_category:
        current_category = cat
        lines.append(f"  // === {cat} ===")
    
    w_rate = p['wholesaleRate']
    w_str = f"{w_rate:.2f}" if w_rate is not None else "null"
    # 30% default retail markup rounded to nearest rupee
    r_rate = round(w_rate * 1.30) if w_rate is not None else None
    r_str = f"{r_rate:.2f}" if r_rate is not None else "null"
    
    # Escape quotes in name
    clean_name = p['name'].replace("'", "\\'")
    clean_unit = p['unit'].replace("'", "\\'")
    
    line = (
        f"  {{ id: 'selvi_w_{p['code']}', displayId: '{p['code']}', name: '{clean_name}', "
        f"category: '{cat}', rate: {w_str}, wholesaleRate: {w_str}, retailRate: {r_str}, "
        f"unit: '{clean_unit}', caseQty: '{clean_unit}', isDiscountable: true }},"
    )
    lines.append(line)

lines.append("];")
lines.append("")

with open('src/db/defaultCatalog.ts', 'w', encoding='utf-8') as f:
    f.write("\n".join(lines))

print("Successfully written 151 products to src/db/defaultCatalog.ts")
