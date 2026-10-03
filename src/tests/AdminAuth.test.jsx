import { describe, it, expect, beforeEach } from 'vitest';
import { handleMockRequest, initBypassSession } from '../mockService';

describe('Admin Authentication Constraints', () => {
  beforeEach(() => {
    localStorage.clear();
    initBypassSession();
  });

  it('allows admin@solarpro with password 152634485967 to log in to /admin/login', () => {
    const res = handleMockRequest('post', '/admin/login', {
      email: 'admin@solarpro',
      password: '152634485967',
    });

    expect(res).toBeDefined();
    expect(res.data.admin).toBeDefined();
    expect(res.data.admin.email).toBe('admin@solarpro');
    expect(res.data.admin.role).toBe('platform_admin');
  });

  it('rejects admin@solarpro with incorrect password on /admin/login', () => {
    expect(() => {
      handleMockRequest('post', '/admin/login', {
        email: 'admin@solarpro',
        password: 'wrong_password',
      });
    }).toThrow('Invalid email or password');
  });

  it('strictly blocks admin@solarpro from logging into the user dashboard (/auth/login)', () => {
    expect(() => {
      handleMockRequest('post', '/auth/login', {
        email: 'admin@solarpro',
        password: '152634485967',
      });
    }).toThrow('This admin account is restricted to the Admin Dashboard. Please switch to the Admin Dashboard tab.');
  });

  it('strictly blocks admin@solarpro.com alias from logging into the user dashboard (/auth/login)', () => {
    expect(() => {
      handleMockRequest('post', '/auth/login', {
        email: 'admin@solarpro.com',
        password: '152634485967',
      });
    }).toThrow('This admin account is restricted to the Admin Dashboard. Please switch to the Admin Dashboard tab.');
  });
});
