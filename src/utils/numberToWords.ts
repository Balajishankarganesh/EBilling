const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];

const TENS = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
];

function convertThreeDigits(num: number): string {
  let result = '';
  if (num >= 100) {
    result += ONES[Math.floor(num / 100)] + ' Hundred ';
    num %= 100;
  }
  if (num > 0) {
    if (num < 20) {
      result += ONES[num] + ' ';
    } else {
      result += TENS[Math.floor(num / 10)] + ' ';
      if (num % 10 > 0) {
        result += ONES[num % 10] + ' ';
      }
    }
  }
  return result.trim();
}

/**
 * Converts Indian Currency Number to Words
 * e.g., 10669 -> "Ten Thousand Six Hundred Sixty Nine Only"
 */
export function numberToWords(amount: number): string {
  if (amount === 0) return 'Zero Rupees Only';
  if (amount < 0) return 'Minus ' + numberToWords(Math.abs(amount));

  const totalPaise = Math.round(amount * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;

  let words = '';

  // Crores (1,00,00,000)
  const crores = Math.floor(rupees / 10000000);
  let rem = rupees % 10000000;

  // Lakhs (1,00,000)
  const lakhs = Math.floor(rem / 100000);
  rem %= 100000;

  // Thousands (1,000)
  const thousands = Math.floor(rem / 1000);
  rem %= 1000;

  // Hundreds & Below
  const hundreds = rem;

  if (crores > 0) {
    words += convertThreeDigits(crores) + ' Crore ';
  }
  if (lakhs > 0) {
    words += convertThreeDigits(lakhs) + ' Lakh ';
  }
  if (thousands > 0) {
    words += convertThreeDigits(thousands) + ' Thousand ';
  }
  if (hundreds > 0) {
    words += convertThreeDigits(hundreds) + ' ';
  }

  words = words.trim();

  if (paise > 0) {
    const paiseWords = convertThreeDigits(paise);
    return `${words} Rupees and ${paiseWords} Paise Only`.replace(/\s+/g, ' ');
  }

  return `${words} Only`.replace(/\s+/g, ' ');
}
