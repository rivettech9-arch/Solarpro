import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Accounts, {
  numberToIndianWords,
  fmtTaxMoney,
  fmtBillDate,
  InvoicePrintModal,
  RecordPaymentModal,
  DEFAULT_ORG
} from '../pages/Accounts';
import api from '../api';

describe('Tax Invoice & Sample Bill Format', () => {
  it('converts numbers to Indian currency words matching the sample bill', () => {
    expect(numberToIndianWords(34500)).toBe('Thirty Four Thousand Five Hundred Rupees only');
    expect(numberToIndianWords(100000)).toBe('One Lakh Rupees only');
    expect(numberToIndianWords(34500.50)).toBe('Thirty Four Thousand Five Hundred Rupees and Fifty Paise only');
    expect(numberToIndianWords(0)).toBe('Zero Rupees only');
    expect(numberToIndianWords(524300)).toBe('Five Lakh Twenty Four Thousand Three Hundred Rupees only');
  });

  it('formats currency numbers with exact 3-decimal precision matching the sample bill', () => {
    expect(fmtTaxMoney(32857.143)).toBe('₹ 32,857.143');
    expect(fmtTaxMoney(1642.857)).toBe('₹ 1,642.857');
    expect(fmtTaxMoney(34500)).toBe('₹ 34,500.000');
    expect(fmtTaxMoney(821.429)).toBe('₹ 821.429');
  });

  it('formats dates in DD-MM-YYYY format with dashes matching the sample bill', () => {
    expect(fmtBillDate('2026-09-28')).toBe('28-09-2026');
  });

  it('calculates 5% GST split into 2.5% SGST and 2.5% CGST for intra-state supply', () => {
    const qty = 1;
    const price = 32857.143;
    const gstRate = 5;

    const taxable = qty * price;
    const totalGst = taxable * (gstRate / 100);
    const sgst = totalGst / 2;
    const cgst = totalGst / 2;
    const total = taxable + totalGst;

    expect(Number(taxable.toFixed(3))).toBe(32857.143);
    expect(Number(totalGst.toFixed(3))).toBe(1642.857);
    expect(Number(sgst.toFixed(3))).toBe(821.429);
    expect(Number(cgst.toFixed(3))).toBe(821.429);
    expect(Math.round(total)).toBe(34500);
  });

  it('renders all sections and fields of the sample bill in InvoicePrintModal', () => {
    const sampleInvoice = {
      id: 'inv_33',
      invoiceNo: '33',
      customerId: 'cust_niraj',
      customer: {
        name: 'NIRAJ ATARA',
        phone: '9909978801',
        address: 'PL NO - 46 , LS 75 , BHOOMI RESIDENCY GALPADAR',
        state: '24-Gujarat'
      },
      date: '2026-09-28',
      placeOfSupply: '24-Gujarat',
      items: [
        {
          desc: 'SUDARSHANSAUR 250LPD',
          hsn: '8419',
          qty: 1,
          unit: 'Nos',
          price: 32857.143,
          gstRate: 5
        }
      ],
      subtotal: 32857.143,
      gstRate: 5,
      total: 34500,
      paidAmount: 34500,
      status: 'Paid',
      paymentMode: 'Bank Transfer',
      bankName: 'BANK OF BARODA, ADIPUR',
      bankAccountNo: '71590200001409',
      bankIfsc: 'BARB0DBADIP',
      accountHolderName: 'SHIVAM ENTERPRISE'
    };

    localStorage.setItem('organization', JSON.stringify({
      name: 'SHIVAM ENTERPRISE',
      billingAddress: 'Office No.4, TRX - 70, Nr Bank Of Baroda, Post Office Road Adipur-Kutch.',
      phone: '8200387424',
      email: 'shivamenterprise.solar@gmail.com',
      gstNumber: '24AFIPJ1607A1Z6',
      state: '24-Gujarat'
    }));

    render(
      <InvoicePrintModal
        inv={sampleInvoice}
        customers={[sampleInvoice.customer]}
        onClose={vi.fn()}
      />
    );

    // Header company name
    expect(screen.getAllByText('SHIVAM ENTERPRISE').length).toBeGreaterThan(0);
    expect(screen.getByText('Tax Invoice')).toBeInTheDocument();

    // Bill To Customer details
    expect(screen.getByText('Bill To')).toBeInTheDocument();
    expect(screen.getByText('NIRAJ ATARA')).toBeInTheDocument();
    expect(screen.getByText('PL NO - 46 , LS 75 , BHOOMI RESIDENCY GALPADAR')).toBeInTheDocument();
    expect(screen.getByText(/9909978801/)).toBeInTheDocument();

    // Invoice Details
    expect(screen.getByText('Invoice Details')).toBeInTheDocument();
    expect(screen.getByText('33')).toBeInTheDocument();
    expect(screen.getByText(/28-09-2026/)).toBeInTheDocument();
    expect(screen.getByText(/Place of supply:\s*24-Gujarat/)).toBeInTheDocument();

    // Line Item Table (without HSN/SAC or GST columns)
    expect(screen.getByText('Item name')).toBeInTheDocument();
    expect(screen.getByText('SUDARSHANSAUR 250LPD')).toBeInTheDocument();
    expect(screen.queryByText('HSN/ SAC')).toBeNull();
    expect(screen.queryByText('8419')).toBeNull();
    expect(screen.getByText('Nos')).toBeInTheDocument();

    // Words & Breakdown (no SGST/CGST rows)
    expect(screen.getByText('Thirty Four Thousand Five Hundred Rupees only')).toBeInTheDocument();
    expect(screen.getByText('Sub Total')).toBeInTheDocument();
    expect(screen.queryByText('SGST@2.5%')).toBeNull();
    expect(screen.queryByText('CGST@2.5%')).toBeNull();

    // Pay To Bank Details
    expect(screen.getByText('Pay To:')).toBeInTheDocument();
    expect(screen.getByText(/BANK OF BARODA, ADIPUR/)).toBeInTheDocument();
    expect(screen.getByText(/71590200001409/)).toBeInTheDocument();
    expect(screen.getByText(/BARB0DBADIP/)).toBeInTheDocument();

    // Signatory
    expect(screen.getByText('Authorized Signatory')).toBeInTheDocument();

    // Top Right Company Logo (Not SE)
    expect(screen.getByText(/Upload Company Logo/i)).toBeInTheDocument();
  });

  it('renders custom uploaded company logo on top right of the tax invoice', () => {
    const customOrg = {
      name: 'Acme Solar Tech',
      logoUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    };
    localStorage.setItem('organization', JSON.stringify(customOrg));

    const sampleInvoice = {
      id: 'inv_33',
      invoiceNo: '33',
      items: [{ desc: 'Panel', qty: 1, price: 1000, gstRate: 5 }],
      total: 1050
    };

    render(
      <InvoicePrintModal
        inv={sampleInvoice}
        customers={[]}
        onClose={vi.fn()}
      />
    );

    const logoImg = screen.getByAltText('Acme Solar Tech');
    expect(logoImg).toBeInTheDocument();
    expect(logoImg).toHaveAttribute('src', customOrg.logoUrl);
  });

  it('opens new invoice form with completely empty fields and no placeholder example data in light font', async () => {
    await vi.waitFor(() => {
      render(<Accounts />);
    });
    const generateBtn = screen.getByText('+ Generate Tax Invoice');
    fireEvent.click(generateBtn);

    expect(screen.getByText('Generate Tax Invoice')).toBeInTheDocument();

    const invoiceNoLabel = screen.getByText('Invoice Number');
    const invoiceNoInput = invoiceNoLabel.nextElementSibling;
    expect(invoiceNoInput.value).toBe('');
    expect(invoiceNoInput.getAttribute('placeholder')).toBeNull();

    const placeLabel = screen.getByText('Place of Supply');
    const placeInput = placeLabel.nextElementSibling;
    expect(placeInput.value).toBe('');
    expect(placeInput.getAttribute('placeholder')).toBeNull();

    const notesLabel = screen.getByText('Notes / Payment Terms');
    const notesInput = notesLabel.nextElementSibling;
    expect(notesInput.value).toBe('');
    expect(notesInput.getAttribute('placeholder')).toBeNull();

    // Verify all text inputs have no placeholder
    const textInputs = screen.getAllByRole('textbox');
    textInputs.forEach(input => {
      expect(input.getAttribute('placeholder')).toBeNull();
    });
  });

  it('provides payment status options and calculates pending balance in invoice form', async () => {
    await vi.waitFor(() => {
      render(<Accounts />);
    });
    const generateBtn = screen.getByText('+ Generate Tax Invoice');
    fireEvent.click(generateBtn);

    const statusLabel = screen.getByText('Payment Status *');
    const paymentStatusSelect = statusLabel.nextElementSibling;
    expect(paymentStatusSelect.value).toBe('Pending');
    expect(screen.getByText(/Full payment pending/i)).toBeInTheDocument();

    // Select Partially Paid
    fireEvent.change(paymentStatusSelect, { target: { value: 'Partially Paid' } });
    expect(screen.getByText(/Amount Paid \(₹\) \*/i)).toBeInTheDocument();

    // Select Paid
    fireEvent.change(paymentStatusSelect, { target: { value: 'Paid' } });
    expect(screen.getByText(/Full cleared/i)).toBeInTheDocument();
  });

  it('renders RecordPaymentModal with outstanding pending balance and quick-pay button', async () => {
    const putSpy = vi.spyOn(api, 'put').mockResolvedValue({ data: { success: true } });
    const onClose = vi.fn();
    const onSaved = vi.fn();

    const pendingInvoice = {
      id: 'inv_pending_1',
      invoiceNo: '101',
      customer: { name: 'RAHUL SHARMA', phone: '9876543210' },
      total: 50000,
      paidAmount: 20000,
      status: 'Partially Paid',
      paymentMode: 'UPI'
    };

    render(
      <RecordPaymentModal
        inv={pendingInvoice}
        customers={[pendingInvoice.customer]}
        onClose={onClose}
        onSaved={onSaved}
      />
    );

    expect(screen.getByRole('heading', { name: 'Record Payment' })).toBeInTheDocument();
    expect(screen.getByText(/RAHUL SHARMA/)).toBeInTheDocument();
    expect(screen.getAllByText('₹50,000').length).toBeGreaterThan(0);
    expect(screen.getByText('₹20,000')).toBeInTheDocument();
    expect(screen.getAllByText('₹30,000').length).toBeGreaterThan(0);

    const quickPayBtn = screen.getByText(/Pay Full Balance \(₹30,000\)/i);
    expect(quickPayBtn).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: 'Record Payment' });
    fireEvent.click(submitBtn);

    await vi.waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/invoices/inv_pending_1',
        expect.objectContaining({
          paidAmount: 50000,
          status: 'Paid'
        })
      );
      expect(onSaved).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });

    putSpy.mockRestore();
  });

  it('displays Received Amount and Balance Due on unpaid invoices in bill view', () => {
    const partiallyPaidInvoice = {
      id: 'inv_partial',
      invoiceNo: '45',
      customer: { name: 'AJAY MEHTA', phone: '9898000000', state: '24-Gujarat' },
      items: [{ desc: 'Solar Inverter', qty: 1, price: 20000, gstRate: 0 }],
      total: 20000,
      paidAmount: 5000,
      status: 'Partially Paid'
    };

    render(
      <InvoicePrintModal
        inv={partiallyPaidInvoice}
        customers={[partiallyPaidInvoice.customer]}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('Received Amount')).toBeInTheDocument();
    expect(screen.getByText('Balance Due')).toBeInTheDocument();
    expect(screen.getByText('₹ 5,000.000')).toBeInTheDocument();
    expect(screen.getByText('₹ 15,000.000')).toBeInTheDocument();
  });

  it('does not prefill default company data or dummy signature when organization is unconfigured', () => {
    localStorage.clear();
    const blankInvoice = {
      id: 'inv_blank',
      invoiceNo: '99',
      items: [{ desc: 'Solar Panel', qty: 1, price: 1000 }],
      total: 1000
    };

    render(
      <InvoicePrintModal
        inv={blankInvoice}
        customers={[]}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByText('SHIVAM ENTERPRISE')).toBeNull();
    expect(screen.queryByText('shivamenterprise.solar@gmail.com')).toBeNull();
    expect(screen.queryByText('24AFIPJ1607A1Z6')).toBeNull();
    expect(screen.queryByText('Office No.4, TRX - 70, Nr Bank Of Baroda, Post Office Road Adipur-Kutch.')).toBeNull();
    expect(screen.queryByText('Pay To:')).toBeNull();
  });
});
