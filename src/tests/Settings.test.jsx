import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import Settings from '../pages/Settings';
import api from '../api';

describe('Settings Page - Bank & Payment Details (Pay To)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.setItem('user', JSON.stringify({ role: 'admin' }));
  });

  it('renders Bank & Payment Details (Pay To) with completely empty fields and no placeholder example data', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        name: 'My Company',
        bankName: '',
        bankAccountNo: '',
        bankIfsc: '',
        accountHolderName: ''
      }
    });

    render(<Settings />);

    await waitFor(() => {
      expect(screen.getByText('💳 Bank & Payment Details (Pay To)')).toBeInTheDocument();
    });

    const bankNameLabel = screen.getByText('Bank name');
    const bankNameInput = bankNameLabel.nextElementSibling;
    expect(bankNameInput.value).toBe('');
    expect(bankNameInput.getAttribute('placeholder')).toBeNull();

    const accountNoLabel = screen.getByText('Bank account number');
    const accountNoInput = accountNoLabel.nextElementSibling;
    expect(accountNoInput.value).toBe('');
    expect(accountNoInput.getAttribute('placeholder')).toBeNull();

    const ifscLabel = screen.getByText('Bank IFSC code');
    const ifscInput = ifscLabel.nextElementSibling;
    expect(ifscInput.value).toBe('');
    expect(ifscInput.getAttribute('placeholder')).toBeNull();

    const holderLabel = screen.getByText("Account holder's name");
    const holderInput = holderLabel.nextElementSibling;
    expect(holderInput.value).toBe('');
    expect(holderInput.getAttribute('placeholder')).toBeNull();
  });

  it('does not prefill legacy example data even if backend returns sample bank details', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        name: 'My Company',
        bankName: 'BANK OF BARODA, ADIPUR',
        bankAccountNo: '71590200001409',
        bankIfsc: 'BARB0DBADIP',
        accountHolderName: 'SHIVAM ENTERPRISE'
      }
    });

    render(<Settings />);

    await waitFor(() => {
      expect(screen.getByText('💳 Bank & Payment Details (Pay To)')).toBeInTheDocument();
    });

    const bankNameInput = screen.getByText('Bank name').nextElementSibling;
    expect(bankNameInput.value).toBe('');

    const accountNoInput = screen.getByText('Bank account number').nextElementSibling;
    expect(accountNoInput.value).toBe('');

    const ifscInput = screen.getByText('Bank IFSC code').nextElementSibling;
    expect(ifscInput.value).toBe('');

    const holderInput = screen.getByText("Account holder's name").nextElementSibling;
    expect(holderInput.value).toBe('');
  });
});
