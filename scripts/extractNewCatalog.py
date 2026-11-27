import pdfplumber
import re
import json

pdf_path = r'C:/Users/ELCOT/.gemini/antigravity/brain/832dfda5-90ab-415e-938f-eb5d38d98157/.user_uploaded/media_1795612025577_8066e2e9.pdf'

products = []
current_category = 'ONE SOUND CRACKERS'

with pdfplumber.open(pdf_path) as pdf:
    for page_idx, page in enumerate(pdf.pages):
        table = page.extract_tables()
        for t in table:
            for row in t:
                cells = [c.strip() if c else '' for c in row]
                if len(cells) < 4:
                    continue
                code_raw = cells[0].replace('.', '').replace(',', '').strip()
                name = cells[1].strip()
                rate_str = cells[2].strip()
                per = cells[3].strip()
                
                # Check 114 special case
                if '114.' in cells[0]:
                    m = re.match(r'(\d+)\.\s*(.+?)\s+([\d\.]+)\s+(1 Box)', cells[0])
                    if m:
                        code_raw = m.group(1)
                        name = m.group(2)
                        rate_str = m.group(3)
                        per = m.group(4)
                
                if 'PRODUCTS NAME' in name or 'Code' in cells[0] or 'BANK DETAILS' in name:
                    continue
                    
                if re.match(r'^\d+$', code_raw):
                    rate = float(rate_str.replace(',', '')) if rate_str and re.match(r'^\d+(\.\d+)?$', rate_str.replace(',', '')) else None
                    # Normalize whitespace in name
                    name = re.sub(r'\s+', ' ', name)
                    # Clean per
                    per = re.sub(r'\s+', ' ', per)
                    products.append({
                        'code': int(code_raw),
                        'displayId': code_raw,
                        'name': name,
                        'category': current_category,
                        'wholesaleRate': rate,
                        'rate': rate,
                        'unit': per,
                        'caseQty': per,
                        'isDiscountable': True
                    })
                elif name and not rate_str and not per:
                    current_category = re.sub(r'\s+', ' ', name)
                elif name and any(k in name for k in ['CRACKERS', 'BOMBS', 'CHAKKERS', 'POTS', 'NOVELTIES', 'ROCKET', 'SHOTS', 'FANCY', 'SPARKLERS', 'CAPS', 'MATCHES', 'GIFT']):
                    current_category = re.sub(r'\s+', ' ', name)

print(f"Extracted {len(products)} products.")
with open('scripts/extracted_products.json', 'w', encoding='utf-8') as f:
    json.dump(products, f, indent=2)
print("Saved to scripts/extracted_products.json")
