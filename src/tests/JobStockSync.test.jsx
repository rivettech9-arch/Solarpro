import { describe, it, expect, beforeEach } from 'vitest';
import { handleMockRequest } from '../mockService';

describe('Job and Stock Synchronization', () => {
  beforeEach(() => {
    localStorage.clear();
    // Seed initial stock items
    handleMockRequest('post', '/stock', {
      name: 'Mono Perc Solar Panel 540W',
      category: 'Panels',
      qty: 50,
      minQty: 10,
      unitPrice: 9200
    });
    handleMockRequest('post', '/stock', {
      name: 'Solar Grid-Tie Inverter 5kW',
      category: 'Inverters',
      qty: 10,
      minQty: 2,
      unitPrice: 42000
    });
  });

  it('deducts panels and inverters when a job is created with status Done', () => {
    // 5 kW system requires approx Math.round(5 * 1.85) = 9 panels, 1 inverter
    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: 'cust_1',
      techName: 'David R.',
      systemSize: 5,
      status: 'Done'
    });

    expect(jobRes.data.stockDeducted).toBe(true);
    expect(jobRes.data.deductedStock.length).toBe(2);
    expect(jobRes.data.syncMessage).toContain('Deducted');

    // Verify stock counts
    const stockRes = handleMockRequest('get', '/stock');
    const panel = stockRes.data.find(s => s.category === 'Panels');
    const inverter = stockRes.data.find(s => s.category === 'Inverters');

    expect(panel.qty).toBe(41); // 50 - 9 = 41
    expect(inverter.qty).toBe(9); // 10 - 1 = 9
  });

  it('deducts stock when a job status transitions from Scheduled to Done', () => {
    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: 'cust_1',
      techName: 'David R.',
      systemSize: 3, // approx Math.round(3 * 1.85) = 6 panels
      status: 'Scheduled'
    });

    const jobId = jobRes.data.id;
    // Initial stock unchanged
    let stockRes = handleMockRequest('get', '/stock');
    expect(stockRes.data.find(s => s.category === 'Panels').qty).toBe(50);

    // Update status to Done
    const updateRes = handleMockRequest('put', `/jobs/${jobId}`, { status: 'Done' });
    expect(updateRes.data.stockDeducted).toBe(true);
    expect(updateRes.data.syncMessage).toContain('Deducted 6x Mono Perc Solar Panel 540W');

    stockRes = handleMockRequest('get', '/stock');
    expect(stockRes.data.find(s => s.category === 'Panels').qty).toBe(44); // 50 - 6 = 44
    expect(stockRes.data.find(s => s.category === 'Inverters').qty).toBe(9); // 10 - 1 = 9
  });

  it('restores stock when a job status transitions back from Done to In progress', () => {
    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: 'cust_1',
      techName: 'David R.',
      systemSize: 4, // approx Math.round(4 * 1.85) = 7 panels
      status: 'Done'
    });
    const jobId = jobRes.data.id;

    // Check stock was deducted
    let stockRes = handleMockRequest('get', '/stock');
    expect(stockRes.data.find(s => s.category === 'Panels').qty).toBe(43); // 50 - 7 = 43

    // Change status from Done to In progress
    const revertRes = handleMockRequest('put', `/jobs/${jobId}`, { status: 'In progress' });
    expect(revertRes.data.stockDeducted).toBe(false);
    expect(revertRes.data.syncMessage).toContain('Restored');

    // Stock should be restored back to original
    stockRes = handleMockRequest('get', '/stock');
    expect(stockRes.data.find(s => s.category === 'Panels').qty).toBe(50);
    expect(stockRes.data.find(s => s.category === 'Inverters').qty).toBe(10);
  });

  it('restores stock when a completed job is deleted', () => {
    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: 'cust_1',
      techName: 'David R.',
      systemSize: 5,
      status: 'Done'
    });
    const jobId = jobRes.data.id;

    let stockRes = handleMockRequest('get', '/stock');
    expect(stockRes.data.find(s => s.category === 'Panels').qty).toBe(41);

    // Delete job
    const delRes = handleMockRequest('delete', `/jobs/${jobId}`);
    expect(delRes.data.syncMessage).toContain('Restored');

    stockRes = handleMockRequest('get', '/stock');
    expect(stockRes.data.find(s => s.category === 'Panels').qty).toBe(50);
    expect(stockRes.data.find(s => s.category === 'Inverters').qty).toBe(10);
  });

  it('does not double deduct when editing a job that is already Done', () => {
    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: 'cust_1',
      techName: 'David R.',
      systemSize: 5,
      status: 'Done'
    });
    const jobId = jobRes.data.id;

    // Update notes or techName without changing status or systemSize
    handleMockRequest('put', `/jobs/${jobId}`, { techName: 'Sarah K.' });

    const stockRes = handleMockRequest('get', '/stock');
    expect(stockRes.data.find(s => s.category === 'Panels').qty).toBe(41); // Still 41, not double deducted
  });

  it('adjusts deduction when system size is changed on a Done job', () => {
    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: 'cust_1',
      techName: 'David R.',
      systemSize: 5, // 9 panels
      status: 'Done'
    });
    const jobId = jobRes.data.id;

    // Change systemSize from 5 kW to 10 kW (approx 19 panels)
    handleMockRequest('put', `/jobs/${jobId}`, { systemSize: 10 });

    const stockRes = handleMockRequest('get', '/stock');
    expect(stockRes.data.find(s => s.category === 'Panels').qty).toBe(31); // 50 - 19 = 31
  });

  it('updates customer stage to Installed when job is marked Done', () => {
    const custRes = handleMockRequest('post', '/customers', {
      name: 'Ramesh Patel',
      phone: '9876543210',
      stage: 'In progress',
      systemKw: 5
    });
    const custId = custRes.data.id;

    // Create job as Scheduled
    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: custId,
      techName: 'David R.',
      systemSize: 5,
      status: 'Scheduled'
    });
    const jobId = jobRes.data.id;

    // Mark job Done
    handleMockRequest('put', `/jobs/${jobId}`, { status: 'Done' });

    // Customer stage should be Installed
    const customers = handleMockRequest('get', '/customers').data;
    const cust = customers.find(c => c.id === custId);
    expect(cust.stage).toBe('Installed');
  });

  it('reverts customer stage to In progress when job is moved back from Done to In progress', () => {
    const custRes = handleMockRequest('post', '/customers', {
      name: 'Priya Sharma',
      phone: '9876543211',
      stage: 'In progress',
      systemKw: 5
    });
    const custId = custRes.data.id;

    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: custId,
      techName: 'David R.',
      systemSize: 5,
      status: 'Done'
    });
    const jobId = jobRes.data.id;

    expect(handleMockRequest('get', '/customers').data.find(c => c.id === custId).stage).toBe('Installed');

    // Move job back to In progress
    handleMockRequest('put', `/jobs/${jobId}`, { status: 'In progress' });

    expect(handleMockRequest('get', '/customers').data.find(c => c.id === custId).stage).toBe('In progress');
  });

  it('updates active job to Done and deducts stock when customer stage is changed to Installed', () => {
    const custRes = handleMockRequest('post', '/customers', {
      name: 'Anil Kumar',
      phone: '9876543212',
      stage: 'In progress',
      systemKw: 5
    });
    const custId = custRes.data.id;

    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: custId,
      techName: 'David R.',
      systemSize: 5,
      status: 'In progress'
    });
    const jobId = jobRes.data.id;

    // Change customer stage to Installed
    handleMockRequest('put', `/customers/${custId}`, { stage: 'Installed' });

    // Job should be Done
    const job = handleMockRequest('get', '/jobs').data.find(j => j.id === jobId);
    expect(job.status).toBe('Done');
    expect(job.stockDeducted).toBe(true);

    // Stock should be deducted (50 - 9 = 41)
    const panel = handleMockRequest('get', '/stock').data.find(s => s.category === 'Panels');
    expect(panel.qty).toBe(41);
  });

  it('reverts job to In progress and restores stock when customer stage transitions from Installed to In progress', () => {
    const custRes = handleMockRequest('post', '/customers', {
      name: 'Sunita Verma',
      phone: '9876543213',
      stage: 'Installed',
      systemKw: 5
    });
    const custId = custRes.data.id;

    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: custId,
      techName: 'David R.',
      systemSize: 5,
      status: 'Done'
    });
    const jobId = jobRes.data.id;

    expect(handleMockRequest('get', '/stock').data.find(s => s.category === 'Panels').qty).toBe(41);

    // Move customer stage back to In progress
    handleMockRequest('put', `/customers/${custId}`, { stage: 'In progress' });

    // Job should be In progress
    const job = handleMockRequest('get', '/jobs').data.find(j => j.id === jobId);
    expect(job.status).toBe('In progress');
    expect(job.stockDeducted).toBe(false);

    // Stock restored to 50
    expect(handleMockRequest('get', '/stock').data.find(s => s.category === 'Panels').qty).toBe(50);
  });

  it('auto-creates an installation job when a customer transitions to In progress stage', () => {
    const custRes = handleMockRequest('post', '/customers', {
      name: 'Rohan Sharma',
      phone: '9876543220',
      stage: 'Lead',
      systemKw: 6
    });
    const custId = custRes.data.id;

    handleMockRequest('put', `/customers/${custId}`, { stage: 'In progress' });

    const allJobs = handleMockRequest('get', '/jobs').data;
    const syncedJob = allJobs.find(j => String(j.customerId) === String(custId));

    expect(syncedJob).toBeDefined();
    expect(syncedJob.status).toBe('In progress');
    expect(syncedJob.systemSize).toBe(6);
    expect(syncedJob.customer.name).toBe('Rohan Sharma');
  });

  it('auto-creates a job and deducts stock when customer stage transitions to Installed without existing job', () => {
    const custRes = handleMockRequest('post', '/customers', {
      name: 'Meera Patel',
      phone: '9876543221',
      stage: 'Lead',
      systemKw: 5
    });
    const custId = custRes.data.id;

    // Transition directly to Installed
    handleMockRequest('put', `/customers/${custId}`, { stage: 'Installed' });

    const allJobs = handleMockRequest('get', '/jobs').data;
    const syncedJob = allJobs.find(j => String(j.customerId) === String(custId));

    expect(syncedJob).toBeDefined();
    expect(syncedJob.status).toBe('Done');
    expect(syncedJob.stockDeducted).toBe(true);

    // Stock deducted for 5 kW (50 - 9 = 41)
    const panel = handleMockRequest('get', '/stock').data.find(s => s.category === 'Panels');
    expect(panel.qty).toBe(41);
  });

  it('syncs customer name and system size to existing job when customer is updated', () => {
    const custRes = handleMockRequest('post', '/customers', {
      name: 'Vikram Singh',
      phone: '9876543222',
      stage: 'Lead',
      systemKw: 4
    });
    const custId = custRes.data.id;

    const jobRes = handleMockRequest('post', '/jobs', {
      customerId: custId,
      techName: 'David R.',
      systemSize: 4,
      status: 'In progress'
    });
    const jobId = jobRes.data.id;

    // Update customer name and systemKw
    handleMockRequest('put', `/customers/${custId}`, {
      name: 'Vikramaditya Singh',
      systemKw: 8
    });

    const job = handleMockRequest('get', '/jobs').data.find(j => j.id === jobId);
    expect(job.customer.name).toBe('Vikramaditya Singh');
    expect(job.systemSize).toBe(8);
  });
});
