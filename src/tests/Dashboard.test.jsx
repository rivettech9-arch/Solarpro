import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Dashboard from '../pages/Dashboard';

vi.mock('../api', () => ({
  default: {
    get: vi.fn((url) => {
      if (url === '/customers') return Promise.resolve({ data: [{ id: '1', name: 'John Doe', phone: '9876543210', stage: 'Installed' }] });
      if (url === '/jobs') return Promise.resolve({ data: [{ id: '1', customerId: '1', techName: 'Tech 1', status: 'In progress' }] });
      if (url === '/stock') return Promise.resolve({ data: [{ id: '1', name: 'Panel 540W', qty: 10, minQty: 5 }] });
      if (url === '/invoices') return Promise.resolve({ data: [{ id: '1', total: 250000, paidAmount: 150000, status: 'Partially Paid' }] });
      return Promise.resolve({ data: [] });
    }),
  },
}));

describe('Dashboard Component', () => {
  it('renders dashboard overview title and stat cards after loading', async () => {
    render(<Dashboard />);
    const heading = await screen.findByText('Dashboard Overview');
    expect(heading).toBeDefined();

    expect(await screen.findByText('Total customers')).toBeDefined();
    expect(await screen.findByText('Active jobs')).toBeDefined();
    expect(await screen.findByText('Total revenue')).toBeDefined();
    expect(await screen.findByText('₹2,50,000')).toBeDefined();
    expect(await screen.findByText('₹1,50,000 collected')).toBeDefined();
    expect(await screen.findByText('₹1,00,000 pending collection')).toBeDefined();
    expect(await screen.findByText('Low stock alerts')).toBeDefined();
  });
});
