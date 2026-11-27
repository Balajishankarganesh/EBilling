import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotals } from '../utils/calculations';
import { InvoiceItem } from '../types/invoice';

describe('Invoice Calculations', () => {
  it('accurately reproduces reference invoice 615 totals', () => {
    // 32 sample items totaling 10358.00
    const items: InvoiceItem[] = [
      { id: '1', displayId: '12', productName: '100 Crackers', quantity: 2, rate: 60.0, per: '1 Box', amount: 120.0, isDiscountable: true },
      { id: '2', displayId: '13', productName: '300 Crackers', quantity: 1, rate: 140.0, per: '1 Box', amount: 140.0, isDiscountable: true },
      { id: '3', displayId: '15', productName: '1K', quantity: 1, rate: 340.0, per: '1 Box', amount: 340.0, isDiscountable: true },
      { id: '4', displayId: '20', productName: '56 Giant', quantity: 1, rate: 64.0, per: '1 Pkt', amount: 64.0, isDiscountable: true },
      { id: '5', displayId: '22', productName: 'Hydro Bomb Green', quantity: 2, rate: 60.0, per: '1 Box', amount: 120.0, isDiscountable: true },
      { id: '6', displayId: '25', productName: 'Nuclear Bomb', quantity: 1, rate: 190.0, per: '1 Box', amount: 190.0, isDiscountable: true },
      { id: '7', displayId: '30', productName: 'Ground Chakkar Deluxe', quantity: 1, rate: 120.0, per: '1 Box', amount: 120.0, isDiscountable: true },
      { id: '8', displayId: '32', productName: '5G Giant Wheel Multi Color', quantity: 1, rate: 135.0, per: '1 Box', amount: 135.0, isDiscountable: true },
      { id: '9', displayId: '38', productName: 'Flower Pots Giant', quantity: 1, rate: 150.0, per: '1 Box', amount: 150.0, isDiscountable: true },
      { id: '10', displayId: '39', productName: 'Flower Pots Deluxe (5 Pcs/Box)', quantity: 1, rate: 185.0, per: '1 Box', amount: 185.0, isDiscountable: true },
      { id: '11', displayId: '48', productName: 'Rocket Bomb', quantity: 1, rate: 65.0, per: '1 Box', amount: 65.0, isDiscountable: true },
      { id: '12', displayId: '49', productName: 'Lunik Express', quantity: 1, rate: 115.0, per: '1 Box', amount: 115.0, isDiscountable: true },
      { id: '13', displayId: '53', productName: 'Whistling Rocket (10 Pcs)', quantity: 1, rate: 200.0, per: '1 Box', amount: 200.0, isDiscountable: true },
      { id: '14', displayId: '56', productName: 'Avrora Red & Green (3 Pcs / Box)', quantity: 1, rate: 330.0, per: '1 Box', amount: 330.0, isDiscountable: true },
      { id: '15', displayId: '58', productName: 'Silver White (3 Pcs / Box)', quantity: 1, rate: 330.0, per: '1 Box', amount: 330.0, isDiscountable: true },
      { id: '16', displayId: '64', productName: 'Strike (Multi Colour)', quantity: 1, rate: 120.0, per: '1 Box', amount: 120.0, isDiscountable: true },
      { id: '17', displayId: '66', productName: 'Casino (Gold)', quantity: 1, rate: 120.0, per: '1 Box', amount: 120.0, isDiscountable: true },
      { id: '18', displayId: '70', productName: 'Sun Set (Yellow)', quantity: 1, rate: 220.0, per: '1 Box', amount: 220.0, isDiscountable: true },
      { id: '19', displayId: '72', productName: '916 Gold (Gold) (1 Pcs / Box)', quantity: 1, rate: 265.0, per: '1 Box', amount: 265.0, isDiscountable: true },
      { id: '20', displayId: '75', productName: 'City Light (Red) (1 Pce)', quantity: 1, rate: 265.0, per: '1 Box', amount: 265.0, isDiscountable: true },
      { id: '21', displayId: '78', productName: 'Nayagara Falls Tiger (1 Pcs / Box)', quantity: 1, rate: 310.0, per: '1 Box', amount: 310.0, isDiscountable: true },
      { id: '22', displayId: '80', productName: 'God of War (2 Pcs / Box)', quantity: 1, rate: 525.0, per: '1 Box', amount: 525.0, isDiscountable: true },
      { id: '23', displayId: '82', productName: 'GTA (2 Pcs / Box)', quantity: 1, rate: 525.0, per: '1 Box', amount: 525.0, isDiscountable: true },
      { id: '24', displayId: '84', productName: 'Divinity Original Sin (Red) (1 Pcs / Box)', quantity: 1, rate: 340.0, per: '1 Box', amount: 340.0, isDiscountable: true },
      { id: '25', displayId: '85', productName: 'Splash (Green) (1 Pcs / Box)', quantity: 1, rate: 340.0, per: '1 Box', amount: 340.0, isDiscountable: true },
      { id: '26', displayId: '86', productName: 'Bingo Keno (silver / White) (1 Pcs / Box)', quantity: 1, rate: 340.0, per: '1 Box', amount: 340.0, isDiscountable: true },
      { id: '27', displayId: '87', productName: 'Katy Perry (Yellow)', quantity: 1, rate: 340.0, per: '1 Box', amount: 340.0, isDiscountable: true },
      { id: '28', displayId: '88', productName: 'Drools (Red & Green)', quantity: 1, rate: 340.0, per: '1 Box', amount: 340.0, isDiscountable: true },
      { id: '29', displayId: '102', productName: 'Helicopter (5Pcs)', quantity: 1, rate: 150.0, per: '1 Box', amount: 150.0, isDiscountable: true },
      { id: '30', displayId: '119', productName: '240 Shot Big Fun', quantity: 1, rate: 3280.0, per: '1 Box', amount: 3280.0, isDiscountable: true },
      { id: '31', displayId: '136', productName: '30 cm Electric Sparklers (5 Pcs / Box)', quantity: 2, rate: 42.0, per: '1 Box', amount: 84.0, isDiscountable: true },
      { id: '32', displayId: '140', productName: '50 cm Electric Sparklers (5 Pcs / Box)', quantity: 1, rate: 190.0, per: '1 Box', amount: 190.0, isDiscountable: true }
    ];

    const totals = calculateInvoiceTotals({
      items,
      discountPercent: 0,
      packingPercent: 3.0,
      transportCharges: 0,
      totalCases: 0,
      sgstPercent: 0,
      cgstPercent: 0,
      igstPercent: 0
    });

    expect(totals.goodsValue).toBe(10358.00);
    expect(totals.discountAmount).toBe(0.00);
    expect(totals.subTotalAfterDiscount).toBe(10358.00);
    expect(totals.packingPercent).toBe(3.0);
    expect(totals.packingAmount).toBe(310.74);
    expect(totals.subTotalWithTaxAndPacking).toBe(10668.74);
    expect(totals.roundOff).toBe(0.26);
    expect(totals.netAmount).toBe(10669.00);
    expect(totals.amountInWords).toBe('Ten Thousand Six Hundred Sixty Nine Only');
    expect(totals.discountItemsCount).toBe(32);
    expect(totals.nonDiscountItemsCount).toBe(0);
  });

  it('handles discount and tax calculations correctly', () => {
    const items: InvoiceItem[] = [
      { id: '1', displayId: '1', productName: 'Discount Item', quantity: 2, rate: 500, per: 'Box', amount: 1000, isDiscountable: true },
      { id: '2', displayId: '2', productName: 'Net Rate Item', quantity: 1, rate: 500, per: 'Box', amount: 500, isDiscountable: false }
    ];

    const totals = calculateInvoiceTotals({
      items,
      discountPercent: 10, // 10% on 1000 = 100
      packingPercent: 3.0,
      transportCharges: 100,
      sgstPercent: 2.5,
      cgstPercent: 2.5,
      igstPercent: 0
    });

    // Goods value: 1500
    expect(totals.goodsValue).toBe(1500);
    // Discount on 1000 = 100
    expect(totals.discountAmount).toBe(100);
    // Subtotal after discount: 1400
    expect(totals.subTotalAfterDiscount).toBe(1400);
    // Packing: 3% of 1400 = 42
    expect(totals.packingAmount).toBe(42);
    // Taxable base: 1400 + 42 + 100 (transport) = 1542
    // SGST 2.5% of 1542 = 38.55, CGST 2.5% of 1542 = 38.55 -> Total Tax = 77.10
    expect(totals.sgstAmount).toBe(38.55);
    expect(totals.cgstAmount).toBe(38.55);
    expect(totals.totalTax).toBe(77.10);
    // Subtotal with tax & packing: 1542 + 77.10 = 1619.10
    expect(totals.subTotalWithTaxAndPacking).toBe(1619.10);
    // Net: 1619, Round Off: -0.10
    expect(totals.netAmount).toBe(1619);
    expect(totals.roundOff).toBe(-0.10);
  });
});
