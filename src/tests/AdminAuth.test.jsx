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

  it('allows a newly created licensee to log in via /auth/login and /admin/login, and cleans up on removal', () => {
    // 1. Create new licensee organization in admin
    const createRes = handleMockRequest('post', '/admin/organizations', {
      orgName: 'SunPower Solutions',
      ownerName: 'Sunil Kumar',
      ownerEmail: 'sunil@sunpower.com',
      ownerPassword: 'securePassword123',
      status: 'active',
    });

    expect(createRes.data).toBeDefined();
    expect(createRes.data.name).toBe('SunPower Solutions');
    const orgId = createRes.data.id;

    // 2. Licensee owner logs into user dashboard (/auth/login)
    const userLoginRes = handleMockRequest('post', '/auth/login', {
      email: 'sunil@sunpower.com',
      password: 'securePassword123',
    });

    expect(userLoginRes.data.user).toBeDefined();
    expect(userLoginRes.data.user.email).toBe('sunil@sunpower.com');
    expect(userLoginRes.data.organization.name).toBe('SunPower Solutions');

    // 3. Licensee owner logs in even if they are on /admin/login tab
    const adminLoginRes = handleMockRequest('post', '/admin/login', {
      email: 'sunil@sunpower.com',
      password: 'securePassword123',
    });

    expect(adminLoginRes.data.userType).toBe('licensee');
    expect(adminLoginRes.data.user.email).toBe('sunil@sunpower.com');
    expect(adminLoginRes.data.organization.name).toBe('SunPower Solutions');

    // 4. Remove licensee organization
    const delRes = handleMockRequest('delete', `/admin/organizations/${orgId}`);
    expect(delRes.data.success).toBe(true);

    // Verify organization is gone from admin listing
    const orgsList = handleMockRequest('get', '/admin/organizations');
    expect(orgsList.data.find(o => String(o.id) === String(orgId))).toBeUndefined();

    // Verify licensee credentials can no longer log in
    expect(() => {
      handleMockRequest('post', '/auth/login', {
        email: 'sunil@sunpower.com',
        password: 'securePassword123',
      });
    }).toThrow('Invalid email or password');
  });

  it('allows creating and deleting standard users', () => {
    // Create user
    const newUser = handleMockRequest('post', '/users', {
      name: 'Ravi Tech',
      email: 'ravi@example.com',
      password: 'technicianPass',
      role: 'technician',
    });

    expect(newUser.data.email).toBe('ravi@example.com');
    const userId = newUser.data.id;

    // Can log in
    const login = handleMockRequest('post', '/auth/login', {
      email: 'ravi@example.com',
      password: 'technicianPass',
    });
    expect(login.data.user.name).toBe('Ravi Tech');

    // Delete user
    const del = handleMockRequest('delete', `/users/${userId}`);
    expect(del.data.success).toBe(true);

    // Deleted user can no longer log in
    expect(() => {
      handleMockRequest('post', '/auth/login', {
        email: 'ravi@example.com',
        password: 'technicianPass',
      });
    }).toThrow('Invalid email or password');
  });
});
