// Mock Service providing offline data persistence and automatic signin bypass
const STORAGE_PREFIX = 'solarpro_mock_';

const initialData = {
  organization: {
    id: 'org_default',
    name: '',
    status: 'active',
    trialEndsAt: null,
    phone: '',
    email: '',
    gstNumber: '',
    billingAddress: '',
    state: '',
    bankName: '',
    bankAccountNo: '',
    bankIfsc: '',
    accountHolderName: '',
    notes: '',
    logoUrl: '',
    signatureUrl: ''
  },
  user: {
    id: '',
    name: '',
    email: '',
    role: ''
  },
  users: [],
  customers: [],
  jobs: [],
  stock: [],
  invoices: [],
  team: [],
  organizations: [],
  admins: [
    {
      id: 'admin_solarpro',
      name: 'Platform Admin',
      email: 'admin@solarpro',
      password: '152634485967',
      role: 'platform_admin',
      createdAt: '2026-01-01T00:00:00.000Z'
    }
  ]
};

export function initBypassSession() {
  // Ensure admins store exists in localStorage
  const existingAdmins = localStorage.getItem(STORAGE_PREFIX + 'admins');
  if (!existingAdmins) {
    localStorage.setItem(STORAGE_PREFIX + 'admins', JSON.stringify(initialData.admins));
  } else {
    try {
      const parsed = JSON.parse(existingAdmins);
      if (!Array.isArray(parsed) || !parsed.some(a => a.email === 'admin@solarpro')) {
        const merged = Array.isArray(parsed) ? parsed : [];
        merged.push(initialData.admins[0]);
        localStorage.setItem(STORAGE_PREFIX + 'admins', JSON.stringify(merged));
      }
    } catch {
      localStorage.setItem(STORAGE_PREFIX + 'admins', JSON.stringify(initialData.admins));
    }
  }

  // Purge any old seeded sample records and fake demo sessions from browser localStorage
  if (!localStorage.getItem('solarpro_db_deployed_clean_v1')) {
    const collections = ['customers', 'jobs', 'stock', 'invoices', 'team', 'organizations', 'users'];
    collections.forEach(col => {
      localStorage.setItem(STORAGE_PREFIX + col, JSON.stringify([]));
    });
    
    // Purge fake demo credentials from user session
    const currentOrg = JSON.parse(localStorage.getItem('organization') || '{}');
    if (!currentOrg.name || currentOrg.name === 'Apex Solar Solutions' || currentOrg.name === 'SHIVAM ENTERPRISE' || currentOrg.email === 'shivamenterprise.solar@gmail.com') {
      currentOrg.name = '';
      currentOrg.billingAddress = '';
      currentOrg.phone = '';
      currentOrg.email = '';
      currentOrg.gstNumber = '';
      currentOrg.state = '';
      currentOrg.bankName = '';
      currentOrg.bankAccountNo = '';
      currentOrg.bankIfsc = '';
      currentOrg.accountHolderName = '';
      localStorage.setItem('organization', JSON.stringify(currentOrg));
    } else if (currentOrg.bankName === 'BANK OF BARODA, ADIPUR' || currentOrg.bankAccountNo === '71590200001409') {
      currentOrg.bankName = '';
      currentOrg.bankAccountNo = '';
      currentOrg.bankIfsc = '';
      currentOrg.accountHolderName = '';
      localStorage.setItem('organization', JSON.stringify(currentOrg));
    }
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    if (currentUser.email === 'admin@solarpro' || currentUser.email === 'admin@solarpro.com') {
      localStorage.removeItem('user');
      localStorage.removeItem('hasSession');
    }
    localStorage.setItem('solarpro_db_deployed_clean_v1', 'true');
  }
}

function getStore(key) {
  const raw = localStorage.getItem(STORAGE_PREFIX + key);
  let list = [];
  if (!raw) {
    list = initialData[key] || [];
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(list));
  } else {
    try {
      list = JSON.parse(raw);
    } catch {
      list = initialData[key] || [];
    }
  }

  // Safety patch: ensure all organization records always have required fields & count object
  if (key === 'organizations' && Array.isArray(list)) {
    return list.map(o => ({
      ...o,
      slug: o.slug || o.name?.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'tenant',
      licenseKey: o.licenseKey || 'SP-LIC-' + (o.id || 'DEMO'),
      createdAt: o.createdAt || new Date().toISOString(),
      _count: o._count || {
        users: o.users?.length || 1,
        customers: 0,
        jobs: 0,
        invoices: 0
      }
    }));
  }

  return list;
}

function setStore(key, data) {
  localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(data));
}

let mockIdSeq = 1;
function generateId(prefix = '') {
  return `${prefix}${Date.now()}_${mockIdSeq++}_${Math.random().toString(36).substring(2, 6)}`;
}

function deductStockForJob(job, stockList) {
  let updatedStock = stockList.map(item => ({ ...item, qty: parseInt(item.qty, 10) || 0 }));
  const systemSize = parseFloat(job.systemSize) || 0;
  const panelsNeeded = systemSize > 0 ? Math.max(1, Math.round(systemSize * 1.85)) : 0;
  let remainingPanels = panelsNeeded;
  let remainingInverters = systemSize > 0 ? 1 : 0;
  const deductedRecords = [];

  // 1. Deduct Panels
  if (remainingPanels > 0) {
    for (let item of updatedStock) {
      const isPanel = (item.category && item.category.toLowerCase().includes('panel')) ||
                      (item.name && item.name.toLowerCase().includes('panel'));
      if (isPanel && item.qty > 0) {
        const take = Math.min(item.qty, remainingPanels);
        item.qty -= take;
        remainingPanels -= take;
        deductedRecords.push({
          id: item.id,
          name: item.name,
          category: item.category,
          qty: take
        });
        if (remainingPanels <= 0) break;
      }
    }
  }

  // 2. Deduct 1 Inverter
  if (remainingInverters > 0) {
    for (let item of updatedStock) {
      const isInverter = (item.category && item.category.toLowerCase().includes('inverter')) ||
                         (item.name && item.name.toLowerCase().includes('inverter'));
      if (isInverter && item.qty > 0) {
        item.qty -= 1;
        remainingInverters -= 1;
        deductedRecords.push({
          id: item.id,
          name: item.name,
          category: item.category,
          qty: 1
        });
        break;
      }
    }
  }

  return { updatedStock, deductedRecords };
}

function restoreStockForJob(deductedRecords, stockList) {
  if (!Array.isArray(deductedRecords) || deductedRecords.length === 0) return stockList;
  let updatedStock = stockList.map(item => ({ ...item, qty: parseInt(item.qty, 10) || 0 }));
  for (const record of deductedRecords) {
    const item = updatedStock.find(s => s.id === record.id);
    if (item) {
      item.qty += (parseInt(record.qty, 10) || 0);
    }
  }
  return updatedStock;
}

/**
 * Reconcile customer stage and systemKw from all jobs belonging to that customer
 */
function reconcileCustomerFromJobs(customerId, { systemSize = null, onJobDelete = false, excludedJobId = null } = {}) {
  if (!customerId) return;
  const jobs = getStore('jobs').filter(
    j => j.id !== excludedJobId && String(j.customerId) === String(customerId)
  );
  let customers = getStore('customers');
  const targetCustomer = customers.find(c => String(c.id) === String(customerId));
  if (!targetCustomer) return;

  let newStage = targetCustomer.stage;
  if (jobs.some(j => j.status === 'Done')) {
    newStage = 'Installed';
  } else if (jobs.some(j => j.status === 'In progress' || j.status === 'Scheduled' || j.status === 'Pending')) {
    newStage = 'In progress';
  } else if (targetCustomer.stage === 'Installed' || (onJobDelete && targetCustomer.stage === 'In progress')) {
    newStage = 'Quotation sent';
  }

  let nextKw = targetCustomer.systemKw;
  const parsedSize = parseFloat(systemSize);
  if (!Number.isNaN(parsedSize) && parsedSize > 0 && Math.abs((parseFloat(targetCustomer.systemKw) || 0) - parsedSize) > 0.01) {
    nextKw = parsedSize;
  }

  if (newStage !== targetCustomer.stage || nextKw !== targetCustomer.systemKw) {
    customers = customers.map(c =>
      String(c.id) === String(customerId) ? { ...c, stage: newStage, systemKw: nextKw } : c
    );
    setStore('customers', customers);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('solarpro_customer_updated', { detail: { customerId, stage: newStage } }));
  }
}

/**
 * Synchronize jobs and warehouse inventory when a customer stage changes
 */
function syncJobsFromCustomerStage(customerId, newStage) {
  if (!customerId || !newStage) return;
  let jobs = getStore('jobs');
  let custJobs = jobs.filter(j => String(j.customerId) === String(customerId));
  let stockList = getStore('stock');
  let stockChanged = false;
  let jobsChanged = false;

  if (custJobs.length === 0) {
    if (newStage === 'In progress' || newStage === 'Installed') {
      const customers = getStore('customers');
      const cust = customers.find(c => String(c.id) === String(customerId));
      const newJob = {
        id: generateId('job_'),
        customerId: customerId,
        customer: cust ? { name: cust.name } : { name: 'Customer' },
        techName: 'Lead Tech',
        systemSize: parseFloat(cust?.systemKw) || 5,
        startDate: new Date().toISOString(),
        status: newStage === 'Installed' ? 'Done' : 'In progress',
        stockDeducted: false,
        deductedStock: [],
        notes: `Installation job synced for ${cust?.name || 'customer'}`
      };
      if (newJob.status === 'Done') {
        const { updatedStock, deductedRecords } = deductStockForJob(newJob, stockList);
        stockList = updatedStock;
        stockChanged = true;
        newJob.stockDeducted = true;
        newJob.deductedStock = deductedRecords;
      }
      jobs.unshift(newJob);
      setStore('jobs', jobs);
      jobsChanged = true;
    }
  } else {
    if (newStage === 'Installed') {
      let updatedJobs = jobs.map(j => {
        if (String(j.customerId) === String(customerId) && j.status !== 'Done') {
          const { updatedStock, deductedRecords } = deductStockForJob(j, stockList);
          stockList = updatedStock;
          stockChanged = true;
          jobsChanged = true;
          return {
            ...j,
            status: 'Done',
            stockDeducted: true,
            deductedStock: deductedRecords
          };
        }
        return j;
      });
      if (jobsChanged) {
        setStore('jobs', updatedJobs);
      }
    } else if (newStage === 'In progress') {
      let updatedJobs = jobs.map(j => {
        if (String(j.customerId) === String(customerId)) {
          if (j.status === 'Done') {
            if (j.stockDeducted && Array.isArray(j.deductedStock) && j.deductedStock.length > 0) {
              stockList = restoreStockForJob(j.deductedStock, stockList);
              stockChanged = true;
            }
            jobsChanged = true;
            return {
              ...j,
              status: 'In progress',
              stockDeducted: false,
              deductedStock: []
            };
          } else if (j.status !== 'In progress') {
            jobsChanged = true;
            return { ...j, status: 'In progress' };
          }
        }
        return j;
      });
      if (jobsChanged) {
        setStore('jobs', updatedJobs);
      }
    } else if (newStage === 'Lead' || newStage === 'Quotation sent') {
      let updatedJobs = jobs.map(j => {
        if (String(j.customerId) === String(customerId) && j.status === 'Done') {
          if (j.stockDeducted && Array.isArray(j.deductedStock) && j.deductedStock.length > 0) {
            stockList = restoreStockForJob(j.deductedStock, stockList);
            stockChanged = true;
          }
          jobsChanged = true;
          return {
            ...j,
            status: 'Pending',
            stockDeducted: false,
            deductedStock: []
          };
        }
        return j;
      });
      if (jobsChanged) {
        setStore('jobs', updatedJobs);
      }
    }
  }

  if (stockChanged) {
    setStore('stock', stockList);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('solarpro_stock_updated', { detail: { customerId } }));
    }
  }

  if (jobsChanged && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('solarpro_jobs_updated', { detail: { customerId } }));
  }
}

export function handleMockRequest(method, url, data) {
  const normUrl = url.replace(/^\/api/, '').replace(/^\//, '');
  const parts = normUrl.split('/').filter(Boolean);
  const baseRoute = parts[0] || '';
  const id = parts[1] || '';

  if (baseRoute === 'customers') {
    let list = getStore('customers');
    if (method === 'get') {
      return { data: list };
    }
    if (method === 'post') {
      const newItem = { ...data, id: generateId('cust_') };
      list.unshift(newItem);
      setStore('customers', list);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_customer_updated', { detail: { customerId: newItem.id } }));
        window.dispatchEvent(new CustomEvent('solarpro_jobs_updated', { detail: { customerId: newItem.id } }));
      }
      return { data: newItem };
    }
    if (method === 'put' && id) {
      const existing = list.find(c => String(c.id) === String(id));
      const oldStage = existing?.stage;
      const newStage = data?.stage !== undefined ? data.stage : oldStage;
      list = list.map(c => (String(c.id) === String(id) ? { ...c, ...data } : c));
      setStore('customers', list);
      const updated = list.find(c => String(c.id) === String(id));

      // Synchronize customer name & systemKw into existing jobs
      let jobs = getStore('jobs');
      let jobsChanged = false;
      let stockList = getStore('stock');
      let stockChanged = false;

      jobs = jobs.map(j => {
        if (String(j.customerId) === String(id)) {
          let updatedJ = { ...j };
          if (data.name && j.customer?.name !== data.name) {
            updatedJ.customer = { name: data.name };
            jobsChanged = true;
          }
          if (data.systemKw !== undefined && parseFloat(data.systemKw) !== parseFloat(j.systemSize)) {
            const oldSize = parseFloat(j.systemSize) || 0;
            const newSize = parseFloat(data.systemKw) || 0;
            updatedJ.systemSize = newSize;
            jobsChanged = true;
            if (j.status === 'Done' && j.stockDeducted) {
              const restoredStock = restoreStockForJob(j.deductedStock, stockList);
              const { updatedStock, deductedRecords } = deductStockForJob(updatedJ, restoredStock);
              stockList = updatedStock;
              stockChanged = true;
              updatedJ.deductedStock = deductedRecords;
            }
          }
          return updatedJ;
        }
        return j;
      });

      if (jobsChanged) {
        setStore('jobs', jobs);
      }
      if (stockChanged) {
        setStore('stock', stockList);
      }

      if (newStage && newStage !== oldStage) {
        syncJobsFromCustomerStage(id, newStage);
      }

      // Sync updated customer details into existing invoice snapshots
      let invoices = getStore('invoices');
      let invoicesChanged = false;
      invoices = invoices.map(inv => {
        if (String(inv.customerId) === String(id)) {
          invoicesChanged = true;
          return { ...inv, customer: updated };
        }
        return inv;
      });
      if (invoicesChanged) {
        setStore('invoices', invoices);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_customer_updated', { detail: { customerId: id } }));
        window.dispatchEvent(new CustomEvent('solarpro_jobs_updated', { detail: { customerId: id } }));
        window.dispatchEvent(new CustomEvent('solarpro_invoices_updated', { detail: { customerId: id } }));
      }
      return { data: updated };
    }
    if (method === 'delete' && id) {
      list = list.filter(c => String(c.id) !== String(id));
      setStore('customers', list);

      // Reconcile and refund any stock deducted from jobs belonging to this customer
      let jobs = getStore('jobs');
      let custJobs = jobs.filter(j => String(j.customerId) === String(id));
      let stockList = getStore('stock');
      let stockChanged = false;
      for (const j of custJobs) {
        if (j.status === 'Done' && j.stockDeducted && Array.isArray(j.deductedStock) && j.deductedStock.length > 0) {
          stockList = restoreStockForJob(j.deductedStock, stockList);
          stockChanged = true;
        }
      }
      if (stockChanged) {
        setStore('stock', stockList);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('solarpro_stock_updated', { detail: { customerId: id } }));
        }
      }
      jobs = jobs.filter(j => String(j.customerId) !== String(id));
      setStore('jobs', jobs);
      let invoices = getStore('invoices');
      invoices = invoices.filter(inv => String(inv.customerId) !== String(id));
      setStore('invoices', invoices);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_customer_updated', { detail: { customerId: id } }));
        window.dispatchEvent(new CustomEvent('solarpro_jobs_updated', { detail: { customerId: id } }));
        window.dispatchEvent(new CustomEvent('solarpro_invoices_updated', { detail: { customerId: id } }));
      }
      return { data: { success: true } };
    }
  }

  if (baseRoute === 'jobs') {
    let list = getStore('jobs');
    const customers = getStore('customers');
    if (method === 'get') {
      return { data: list };
    }
    if (method === 'post') {
      const cust = customers.find(c => String(c.id) === String(data.customerId));
      let newItem = {
        ...data,
        id: generateId('job_'),
        customer: cust ? { name: cust.name } : { name: 'Customer' },
        stockDeducted: false,
        deductedStock: []
      };

      let syncMessage = null;
      if (newItem.status === 'Done') {
        let stockList = getStore('stock');
        const { updatedStock, deductedRecords } = deductStockForJob(newItem, stockList);
        setStore('stock', updatedStock);
        newItem.stockDeducted = true;
        newItem.deductedStock = deductedRecords;
        if (deductedRecords.length > 0) {
          const summary = deductedRecords.map(d => `${d.qty}x ${d.name}`).join(', ');
          syncMessage = `Job marked Done: Deducted ${summary} from warehouse inventory.`;
        } else {
          syncMessage = `Job marked Done.`;
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('solarpro_stock_updated', { detail: { job: newItem } }));
        }
      }

      list.unshift(newItem);
      setStore('jobs', list);

      // Synchronize customer stage and systemKw with the new job
      if (newItem.customerId) {
        reconcileCustomerFromJobs(newItem.customerId, { systemSize: newItem.systemSize });
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_jobs_updated', { detail: { job: newItem } }));
      }

      return { data: { ...newItem, syncMessage } };
    }
    if (method === 'put' && id) {
      const existingJob = list.find(j => j.id === id);
      if (!existingJob) {
        return { data: null };
      }

      let syncMessage = null;
      let stockList = getStore('stock');
      const wasDone = existingJob.status === 'Done';
      const isDone = (data.status !== undefined ? data.status : existingJob.status) === 'Done';
      const cust = data.customerId ? customers.find(c => String(c.id) === String(data.customerId)) : existingJob.customer;

      let updatedJob = {
        ...existingJob,
        ...data,
        customer: cust ? { name: cust.name } : existingJob.customer
      };

      if (!wasDone && isDone) {
        // Transitioned to Done: deduct stock
        const { updatedStock, deductedRecords } = deductStockForJob(updatedJob, stockList);
        setStore('stock', updatedStock);
        updatedJob.stockDeducted = true;
        updatedJob.deductedStock = deductedRecords;
        if (deductedRecords.length > 0) {
          const summary = deductedRecords.map(d => `${d.qty}x ${d.name}`).join(', ');
          syncMessage = `Job marked Done: Deducted ${summary} from warehouse inventory.`;
        } else {
          syncMessage = `Job marked Done.`;
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('solarpro_stock_updated', { detail: { job: updatedJob } }));
        }
      } else if (wasDone && !isDone) {
        // Transitioned from Done to another status: restore stock
        if (existingJob.stockDeducted && Array.isArray(existingJob.deductedStock) && existingJob.deductedStock.length > 0) {
          const restoredStock = restoreStockForJob(existingJob.deductedStock, stockList);
          setStore('stock', restoredStock);
          const summary = existingJob.deductedStock.map(d => `${d.qty}x ${d.name}`).join(', ');
          syncMessage = `Job status changed: Restored ${summary} back to inventory.`;
        }
        updatedJob.stockDeducted = false;
        updatedJob.deductedStock = [];
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('solarpro_stock_updated', { detail: { job: updatedJob } }));
        }
      } else if (wasDone && isDone && existingJob.stockDeducted) {
        // Remained Done: adjust deduction if systemSize changed
        const oldSize = parseFloat(existingJob.systemSize) || 0;
        const newSize = parseFloat(updatedJob.systemSize) || 0;
        if (Math.abs(oldSize - newSize) > 0.01) {
          const restoredStock = restoreStockForJob(existingJob.deductedStock, stockList);
          const { updatedStock, deductedRecords } = deductStockForJob(updatedJob, restoredStock);
          setStore('stock', updatedStock);
          updatedJob.deductedStock = deductedRecords;
          const summary = deductedRecords.map(d => `${d.qty}x ${d.name}`).join(', ');
          syncMessage = `Job size updated: Adjusted stock deduction to ${summary}.`;
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('solarpro_stock_updated', { detail: { job: updatedJob } }));
          }
        }
      }

      list = list.map(j => (j.id === id ? updatedJob : j));
      setStore('jobs', list);

      // Synchronize old/new customer stage and systemKw
      if (existingJob.customerId && updatedJob.customerId && String(existingJob.customerId) !== String(updatedJob.customerId)) {
        reconcileCustomerFromJobs(existingJob.customerId, { onJobDelete: true });
      }
      if (updatedJob.customerId) {
        reconcileCustomerFromJobs(updatedJob.customerId, { systemSize: updatedJob.systemSize });
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_jobs_updated', { detail: { job: updatedJob } }));
      }

      return { data: { ...updatedJob, syncMessage } };
    }
    if (method === 'delete' && id) {
      const existingJob = list.find(j => j.id === id);
      let syncMessage = 'Job deleted.';
      if (existingJob && existingJob.status === 'Done' && existingJob.stockDeducted && Array.isArray(existingJob.deductedStock) && existingJob.deductedStock.length > 0) {
        let stockList = getStore('stock');
        const restoredStock = restoreStockForJob(existingJob.deductedStock, stockList);
        setStore('stock', restoredStock);
        const summary = existingJob.deductedStock.map(d => `${d.qty}x ${d.name}`).join(', ');
        syncMessage = `Job deleted: Restored ${summary} back to warehouse inventory.`;
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('solarpro_stock_updated', { detail: { job: existingJob } }));
        }
      }
      list = list.filter(j => j.id !== id);
      setStore('jobs', list);

      // Reconcile customer stage when job is deleted
      if (existingJob?.customerId) {
        reconcileCustomerFromJobs(existingJob.customerId, { onJobDelete: true, excludedJobId: id });
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_jobs_updated', { detail: { jobId: id } }));
      }

      return { data: { success: true, syncMessage } };
    }
  }

  if (baseRoute === 'stock') {
    let list = getStore('stock');
    if (method === 'get') {
      return { data: list };
    }
    if (method === 'post') {
      const newItem = { ...data, id: generateId('stock_') };
      list.unshift(newItem);
      setStore('stock', list);
      return { data: newItem };
    }
    if (method === 'put' && id) {
      list = list.map(s => (s.id === id ? { ...s, ...data } : s));
      setStore('stock', list);
      const updated = list.find(s => s.id === id);
      return { data: updated };
    }
    if (method === 'delete' && id) {
      list = list.filter(s => s.id !== id);
      setStore('stock', list);
      return { data: { success: true } };
    }
  }

  if (baseRoute === 'invoices') {
    let list = getStore('invoices');
    if (method === 'get') {
      return { data: list };
    }
    if (method === 'post') {
      const newItem = {
        ...data,
        id: generateId('inv_'),
        invoiceNo: data.invoiceNo || 'INV-' + (list.length + 1).toString().padStart(4, '0')
      };
      list.unshift(newItem);
      setStore('invoices', list);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_invoices_updated', { detail: { id: newItem.id } }));
      }
      return { data: newItem };
    }
    if (method === 'put' && id) {
      list = list.map(inv => (inv.id === id ? { ...inv, ...data } : inv));
      setStore('invoices', list);
      const updated = list.find(inv => inv.id === id);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_invoices_updated', { detail: { id } }));
      }
      return { data: updated };
    }
    if (method === 'delete' && id) {
      list = list.filter(inv => inv.id !== id);
      setStore('invoices', list);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('solarpro_invoices_updated', { detail: { id } }));
      }
      return { data: { success: true } };
    }
  }

  if (baseRoute === 'team') {
    let list = getStore('team');
    if (method === 'get') {
      return { data: list };
    }
    if (method === 'post') {
      const newItem = { ...data, id: generateId('team_') };
      list.unshift(newItem);
      setStore('team', list);
      return { data: newItem };
    }
    if (method === 'delete' && id) {
      list = list.filter(t => t.id !== id);
      setStore('team', list);
      return { data: { success: true } };
    }
  }

  if (baseRoute === 'settings') {
    let org = JSON.parse(localStorage.getItem('organization') || JSON.stringify(initialData.organization));
    if (org && (org.bankName === 'BANK OF BARODA, ADIPUR' || org.bankAccountNo === '71590200001409')) {
      org.bankName = '';
      org.bankAccountNo = '';
      org.bankIfsc = '';
      org.accountHolderName = '';
      localStorage.setItem('organization', JSON.stringify(org));
    }
    if (org && (org.billingAddress === 'Office No.4, TRX - 70, Nr Bank Of Baroda, Post Office Road Adipur-Kutch.' || org.gstNumber === '24AFIPJ1607A1Z6' || org.email === 'shivamenterprise.solar@gmail.com')) {
      if (org.name === 'SHIVAM ENTERPRISE') org.name = '';
      org.billingAddress = '';
      if (org.phone === '8200387424') org.phone = '';
      if (org.email === 'shivamenterprise.solar@gmail.com') org.email = '';
      org.gstNumber = '';
      if (org.state === '24-Gujarat') org.state = '';
      localStorage.setItem('organization', JSON.stringify(org));
    }
    if (normUrl.includes('settings/logo')) {
      if (data?.logoUrl !== undefined) {
        org.logoUrl = data.logoUrl;
        localStorage.setItem('organization', JSON.stringify(org));
      }
      return { data: { logoUrl: org.logoUrl || '' } };
    }
    if (method === 'get') {
      return { data: org };
    }
    if (method === 'put' || method === 'post') {
      org = { ...org, ...(data || {}) };
      localStorage.setItem('organization', JSON.stringify(org));
      return { data: org };
    }
  }

  if (baseRoute === 'admin' || normUrl.includes('admin/')) {
    let orgs = getStore('organizations');
    const orgIdx = parts.indexOf('organizations');
    const targetOrgId = orgIdx !== -1 && parts.length > orgIdx + 1 ? parts[orgIdx + 1] : id;

    if (normUrl.includes('admin/login')) {
      const email = (data?.email || '').trim().toLowerCase();
      const password = (data?.password || '').trim();

      const admins = getStore('admins');
      const matched = admins.find(a => 
        a.email?.toLowerCase() === email ||
        (email === 'admin@solarpro' && a.email?.toLowerCase() === 'admin@solarpro.com') ||
        (email === 'admin@solarpro.com' && a.email?.toLowerCase() === 'admin@solarpro')
      );

      if (matched && matched.password === password) {
        return {
          data: {
            admin: {
              id: matched.id || 'admin_solarpro',
              name: matched.name || 'Platform Admin',
              email: matched.email || 'admin@solarpro',
              role: 'platform_admin'
            },
            token: 'admin-token-' + (matched.id || 'solarpro')
          }
        };
      }

      // Check if credentials match a registered licensee owner or user
      let users = getStore('users');
      let matchedUser = users.find(u => u.email?.toLowerCase() === email);
      if (matchedUser && matchedUser.password === password) {
        let userOrg = (orgs || []).find(o => String(o.id) === String(matchedUser?.organizationId));
        if (!userOrg) {
          userOrg = JSON.parse(localStorage.getItem('organization') || JSON.stringify(initialData.organization));
        }
        if (userOrg.status === 'suspended' || userOrg.status === 'cancelled') {
          const err = new Error(`License is ${userOrg.status}. Please contact administrator.`);
          err.response = { status: 403, data: { error: `License is ${userOrg.status}. Please contact administrator.` } };
          throw err;
        }
        return {
          data: {
            userType: 'licensee',
            user: { id: matchedUser.id, name: matchedUser.name, email: matchedUser.email, role: matchedUser.role },
            token: 'user-token-' + matchedUser.id,
            organization: userOrg
          }
        };
      }

      const err = new Error('Invalid email or password');
      err.response = { status: 401, data: { error: 'Invalid email or password' } };
      throw err;
    }
    if (normUrl.includes('admin/logout')) {
      return { data: { success: true } };
    }
    if (normUrl.includes('rotate-key') && method === 'post') {
      const parts = normUrl.split('/');
      const orgId = parts[parts.indexOf('organizations') + 1] || targetOrgId;
      const newKey = 'SP-ROT-' + Math.random().toString(36).substring(2, 10).toUpperCase();
      orgs = orgs.map(o => (String(o.id) === String(orgId) ? { ...o, licenseKey: newKey } : o));
      setStore('organizations', orgs);
      return { data: { licenseKey: newKey, success: true } };
    }
    if (normUrl.endsWith('organizations') && method === 'get') {
      return { data: orgs };
    }
    if (normUrl.endsWith('organizations') && method === 'post') {
      const newOrgId = Date.now().toString();
      const cleanEmail = (data.ownerEmail || '').trim().toLowerCase();
      const cleanPassword = (data.ownerPassword || '').trim();
      const cleanOrgName = (data.orgName || '').trim();
      const cleanOwnerName = (data.ownerName || '').trim();

      const newOrg = {
        id: newOrgId,
        name: cleanOrgName,
        slug: cleanOrgName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
        licenseKey: 'SP-KEY-' + Math.random().toString(36).substring(2, 10).toUpperCase(),
        status: data.status || 'trial',
        trialEndsAt: new Date(Date.now() + (data.trialDays || 14) * 86400000).toISOString(),
        expiresAt: data.status === 'active' ? new Date(Date.now() + 365 * 86400000).toISOString() : null,
        phone: (data.phone || '').trim(),
        email: cleanEmail,
        ownerPassword: cleanPassword,
        gstNumber: (data.gstNumber || '').trim(),
        billingAddress: (data.billingAddress || '').trim(),
        notes: `Owner: ${cleanOwnerName}`,
        createdAt: new Date().toISOString(),
        users: [
          { id: 'usr_' + Date.now(), name: cleanOwnerName, email: cleanEmail, role: 'owner', password: cleanPassword }
        ],
        _count: { users: 1, customers: 0, jobs: 0, invoices: 0 }
      };
      orgs.unshift(newOrg);
      setStore('organizations', orgs);

      // Register owner in users store with their password for login
      let usersList = getStore('users');
      usersList = usersList.filter(u => u.email?.toLowerCase() !== cleanEmail);
      usersList.push({
        id: 'usr_' + Date.now(),
        name: cleanOwnerName,
        email: cleanEmail,
        password: cleanPassword,
        role: 'owner',
        organizationId: newOrgId,
        active: true
      });
      setStore('users', usersList);

      return { data: newOrg };
    }
    if (method === 'put' && targetOrgId && targetOrgId !== 'organizations') {
      orgs = orgs.map(o => (String(o.id) === String(targetOrgId) ? { ...o, ...data } : o));
      setStore('organizations', orgs);
      return { data: orgs.find(o => String(o.id) === String(targetOrgId)) };
    }
    if (method === 'delete' && targetOrgId && targetOrgId !== 'organizations') {
      const deletedOrg = orgs.find(o => String(o.id) === String(targetOrgId));
      orgs = orgs.filter(o => String(o.id) !== String(targetOrgId));
      setStore('organizations', orgs);

      // Remove associated users from users store
      let usersList = getStore('users');
      usersList = usersList.filter(u => 
        String(u.organizationId) !== String(targetOrgId) &&
        u.email?.toLowerCase() !== deletedOrg?.email?.toLowerCase() &&
        u.email?.toLowerCase() !== deletedOrg?.users?.[0]?.email?.toLowerCase()
      );
      setStore('users', usersList);

      try {
        const currentOrg = JSON.parse(localStorage.getItem('organization') || '{}');
        if (String(currentOrg.id) === String(targetOrgId)) {
          localStorage.setItem('organization', JSON.stringify(initialData.organization));
        }
      } catch {}

      return { data: { success: true } };
    }
  }

  if (baseRoute === 'users') {
    let list = getStore('users');
    if (method === 'get') {
      return { data: list };
    }
    if (method === 'post') {
      const cleanEmail = (data?.email || '').trim().toLowerCase();
      const cleanPassword = (data?.password || '').trim();
      const cleanName = (data?.name || '').trim();
      const newItem = {
        id: generateId('usr_'),
        ...data,
        name: cleanName,
        email: cleanEmail,
        password: cleanPassword,
        role: data?.role || 'technician',
        active: true
      };
      list = list.filter(u => u.email?.toLowerCase() !== cleanEmail);
      list.push(newItem);
      setStore('users', list);
      return { data: newItem };
    }
    if (method === 'delete' && id) {
      list = list.filter(u => String(u.id) !== String(id) && u.email?.toLowerCase() !== String(id).toLowerCase());
      setStore('users', list);
      return { data: { success: true } };
    }
  }

  if (baseRoute === 'auth') {
    if (normUrl.includes('login')) {
      const email = (data?.email || '').trim().toLowerCase();
      const password = (data?.password || '').trim();

      // Strictly disallow admin account from logging into user dashboard
      if (email === 'admin@solarpro' || email === 'admin@solarpro.com') {
        const err = new Error('This admin account is restricted to the Admin Dashboard. Please switch to the Admin Dashboard tab.');
        err.response = {
          status: 403,
          data: { error: 'This admin account is restricted to the Admin Dashboard. Please switch to the Admin Dashboard tab.' }
        };
        throw err;
      }

      let users = getStore('users');
      let matched = users.find(u => u.email?.toLowerCase() === email);

      if (!matched || (matched.password && matched.password !== password)) {
        const err = new Error('Invalid email or password');
        err.response = { status: 401, data: { error: 'Invalid email or password' } };
        throw err;
      }

      let orgs = getStore('organizations');
      let userOrg = (orgs || []).find(o => String(o.id) === String(matched?.organizationId));
      if (!userOrg) {
        userOrg = JSON.parse(localStorage.getItem('organization') || JSON.stringify(initialData.organization));
      }

      if (userOrg.status === 'suspended' || userOrg.status === 'cancelled') {
        const err = new Error(`License is ${userOrg.status}. Please contact administrator.`);
        err.response = { status: 403, data: { error: `License is ${userOrg.status}. Please contact administrator.` } };
        throw err;
      }

      return {
        data: {
          user: { id: matched.id, name: matched.name, email: matched.email, role: matched.role },
          token: 'user-token-' + matched.id,
          organization: userOrg
        }
      };
    }
    if (normUrl.includes('logout')) {
      return { data: { success: true } };
    }
    if (normUrl.includes('invite')) {
      let userList = getStore('users');
      const newUser = { id: Date.now().toString(), ...data };
      userList.push(newUser);
      setStore('users', userList);
      return { data: { success: true, user: newUser } };
    }
  }

  return { data: [] };
}
