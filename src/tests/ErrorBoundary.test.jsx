import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ErrorBoundary from '../ErrorBoundary';

function Bomb() {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  test('renders children normally when nothing throws', () => {
    render(<ErrorBoundary><div>All good</div></ErrorBoundary>);
    expect(screen.getByText('All good')).toBeInTheDocument();
  });

  test('renders a recoverable fallback instead of crashing when a child throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/Reload the app/i)).toBeInTheDocument();
    spy.mockRestore();
  });
});
