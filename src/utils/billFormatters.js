export const DEFAULT_ORG = {
  name: 'SHIVAM ENTERPRISE',
  billingAddress: 'Office No.4, TRX - 70, Nr Bank Of Baroda, Post Office Road Adipur-Kutch.',
  phone: '8200387424',
  email: 'shivamenterprise.solar@gmail.com',
  gstNumber: '24AFIPJ1607A1Z6',
  state: '24-Gujarat',
  bankName: '',
  bankAccountNo: '',
  bankIfsc: '',
  accountHolderName: ''
};

export const PAYMENT_MODES = ['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Card', 'Other'];

export function fmtMoney(v) {
  const num = Number(v) || 0;
  if (num < 0) return `-₹${Math.abs(num).toLocaleString('en-IN')}`;
  return `₹${num.toLocaleString('en-IN')}`;
}

export function fmtTaxMoney(v, decimals = 3) {
  const num = Number(v) || 0;
  return '₹ ' + num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

export function fmtBillDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  if (isNaN(date.getTime())) return String(d);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

export function numberToIndianWords(num) {
  if (num === null || num === undefined || isNaN(num)) return '';
  const rounded = Math.round(Number(num) * 100) / 100;
  const integerPart = Math.floor(Math.abs(rounded));
  const decimalPart = Math.round((Math.abs(rounded) - integerPart) * 100);

  if (integerPart === 0 && decimalPart === 0) return 'Zero Rupees only';

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertTwoDigits(v) {
    if (v < 20) return ones[v];
    const t = tens[Math.floor(v / 10)];
    const o = ones[v % 10];
    return o ? `${t} ${o}` : t;
  }

  function convertThreeDigits(v) {
    const h = Math.floor(v / 100);
    const r = v % 100;
    let s = '';
    if (h > 0) s += `${ones[h]} Hundred`;
    if (r > 0) s += (s ? ' ' : '') + convertTwoDigits(r);
    return s;
  }

  let n = integerPart;
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = n;

  const parts = [];
  if (crore > 0) parts.push(`${convertThreeDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${convertTwoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${convertTwoDigits(thousand)} Thousand`);
  if (hundred > 0) parts.push(convertThreeDigits(hundred));

  let res = (rounded < 0 ? 'Minus ' : '');
  if (parts.length > 0) {
    res += parts.join(' ').trim() + ' Rupees';
  }
  if (decimalPart > 0) {
    res += (parts.length > 0 ? ' and ' : '') + convertTwoDigits(decimalPart) + ' Paise';
  }
  return res.trim() + ' only';
}
