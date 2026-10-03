import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';

describe('Session Lifecycle and Tab Expiration', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('redirects to /login when sessionStorage has no active session', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(await screen.findByText('Sign In to Users Dashboard')).toBeDefined();
  });

  it('redirects admin route to /login when sessionStorage has no admin session', async () => {
    window.history.pushState({}, '', '/admin');
    render(<App />);
    expect(await screen.findByText('Sign In to Users Dashboard')).toBeDefined();
  });

  it('disregards legacy persistent localStorage and requires re-signin in a new tab', async () => {
    localStorage.setItem('hasSession', 'true');
    localStorage.setItem('user', JSON.stringify({ email: 'user@solarpro', role: 'user' }));

    window.history.pushState({}, '', '/');
    render(<App />);
    expect(await screen.findByText('Sign In to Users Dashboard')).toBeDefined();
  });
});
