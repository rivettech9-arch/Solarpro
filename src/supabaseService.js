import {
  supabaseUser,
  supabaseAdmin,
  setSupabaseSessionToken,
  clearSupabaseSessionTokens,
} from './supabase';

let idSeq = 1;
function generateId(prefix = '') {
  return `${prefix}${Date.now()}_${idSeq++}_${Math.random().toString(36).substring(2, 6)}`;
}

function makeError(message, status = 400) {
  const err = new Error(message);
  err.response = { status, data: { error: message } };
  return err;
}

function getActiveOrganizationId() {
  try {
    const user = JSON.parse(sessionStorage.getItem('user') || '{}');
    if (user?.organizationId) return user.organizationId;
    const org = JSON.parse(localStorage.getItem('organization') || '{}');
    if (org?.id && org.id !== 'org_default') return org.id;
  } catch {}
  return null;
}

function mapOrgFromDb(row, users = [], counts = null) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || '',
    slug: row.slug || '',
    licenseKey: row.license_key || '',
    status: row.status || 'trial',
    trialEndsAt: row.trial_ends_at || null,
    expiresAt: row.expires_at || null,
    phone: row.phone || '',
    email: row.email || '',
    gstNumber: row.gst_number || '',
    billingAddress: row.billing_address || '',
    state: row.state || '',
    bankName: row.bank_name || '',
    bankAccountNo: row.bank_account_no || '',
    bankIfsc: row.bank_ifsc || '',
    accountHolderName: row.account_holder_name || '',
    notes: row.notes || '',
    logoUrl: row.logo_url || '',
    signatureUrl: row.signature_url || '',
    createdAt: row.created_at,
    users,
    _count: counts || { users: users.length || 1, customers: 0, jobs: 0, invoices: 0 },
  };
}

function mapOrgToDb(data) {
  const out = {};
  if (data.name !== undefined) out.name = data.name;
  if (data.slug !== undefined) out.slug = data.slug;
  if (data.licenseKey !== undefined) out.license_key = data.licenseKey;
  if (data.status !== undefined) out.status = data.status;
  if (data.trialEndsAt !== undefined) out.trial_ends_at = data.trialEndsAt;
  if (data.expiresAt !== undefined) out.expires_at = data.expiresAt;
  if (data.phone !== undefined) out.phone = data.phone;
  if (data.email !== undefined) out.email = data.email;
  if (data.gstNumber !== undefined) out.gst_number = data.gstNumber;
  if (data.billingAddress !== undefined) out.billing_address = data.billingAddress;
  if (data.state !== undefined) out.state = data.state;
  if (data.bankName !== undefined) out.bank_name = data.bankName;
  if (data.bankAccountNo !== undefined) out.bank_account_no = data.bankAccountNo;
  if (data.bankIfsc !== undefined) out.bank_ifsc = data.bankIfsc;
  if (data.accountHolderName !== undefined) out.account_holder_name = data.accountHolderName;
  if (data.notes !== undefined) out.notes = data.notes;
  if (data.logoUrl !== undefined) out.logo_url = data.logoUrl;
  if (data.signatureUrl !== undefined) out.signature_url = data.signatureUrl;
  out.updated_at = new Date().toISOString();
  return out;
}

function mapCustomerFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone || '',
    address: row.address || '',
    state: row.state || '',
    stage: row.stage || 'Lead',
    systemKw: Number(row.system_kw) || 0,
    notes: row.notes || '',
    createdAt: row.created_at,
  };
}

function mapJobFromDb(row) {
  return {
    id: row.id,
    customerId: row.customer_id || '',
    customer: { name: row.customer_name || 'Customer' },
    techName: row.tech_name || '',
    systemSize: Number(row.system_size) || 0,
    startDate: row.start_date || '',
    status: row.status || 'Scheduled',
    stockDeducted: Boolean(row.stock_deducted),
    deductedStock: Array.isArray(row.deducted_stock) ? row.deducted_stock : [],
    notes: row.notes || '',
    createdAt: row.created_at,
  };
}

function mapStockFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category || 'Panels',
    qty: Number(row.qty) || 0,
    minQty: Number(row.min_qty) || 0,
    unitPrice: Number(row.unit_price) || 0,
  };
}

function mapInvoiceFromDb(row) {
  return {
    id: row.id,
    customerId: row.customer_id || '',
    invoiceNo: row.invoice_no,
    customer: row.customer || null,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Number(row.subtotal) || 0,
    discountRate: Number(row.discount_rate) || 0,
    discount: Number(row.discount) || 0,
    gstRate: Number(row.gst_rate) || 0,
    total: Number(row.total) || 0,
    paidAmount: Number(row.paid_amount) || 0,
    status: row.status || 'Pending',
    date: row.date || '',
    dueDate: row.due_date || null,
    placeOfSupply: row.place_of_supply || '',
    paymentMode: row.payment_mode || '',
    notes: row.notes || '',
    bankName: row.bank_name || '',
    bankAccountNo: row.bank_account_no || '',
    bankIfsc: row.bank_ifsc || '',
    accountHolderName: row.account_holder_name || '',
  };
}

function emitEvent(name, detail) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }
}

async function fetchStock(client) {
  const { data, error } = await client.from('stock').select('*').order('created_at', { ascending: false });
  if (error) throw makeError(error.message, 400);
  return (data || []).map(mapStockFromDb);
}

async function persistStockChanges(client, updatedStock, originalStock) {
  for (const item of updatedStock) {
    const orig = originalStock.find((s) => s.id === item.id);
    if (orig && orig.qty !== item.qty) {
      await client.from('stock').update({ qty: item.qty }).eq('id', item.id);
    }
  }
}

function computeStockDeduction(job, stockList) {
  const updatedStock = stockList.map((item) => ({ ...item, qty: parseInt(item.qty, 10) || 0 }));
  const systemSize = parseFloat(job.systemSize) || 0;
  let remainingPanels = systemSize > 0 ? Math.max(1, Math.round(systemSize * 1.85)) : 0;
  let remainingInverters = systemSize > 0 ? 1 : 0;
  const deductedRecords = [];

  if (remainingPanels > 0) {
    for (const item of updatedStock) {
      const isPanel =
        item.category?.toLowerCase().includes('panel') ||
        item.name?.toLowerCase().includes('panel');
      if (isPanel && item.qty > 0) {
        const take = Math.min(item.qty, remainingPanels);
        item.qty -= take;
        remainingPanels -= take;
        deductedRecords.push({ id: item.id, name: item.name, category: item.category, qty: take });
        if (remainingPanels <= 0) break;
      }
    }
  }

  if (remainingInverters > 0) {
    for (const item of updatedStock) {
      const isInverter =
        item.category?.toLowerCase().includes('inverter') ||
        item.name?.toLowerCase().includes('inverter');
      if (isInverter && item.qty > 0) {
        item.qty -= 1;
        remainingInverters -= 1;
        deductedRecords.push({ id: item.id, name: item.name, category: item.category, qty: 1 });
        break;
      }
    }
  }

  return { updatedStock, deductedRecords };
}

function computeStockRestoration(deductedRecords, stockList) {
  if (!Array.isArray(deductedRecords) || deductedRecords.length === 0) return stockList;
  const updatedStock = stockList.map((item) => ({ ...item, qty: parseInt(item.qty, 10) || 0 }));
  for (const record of deductedRecords) {
    const item = updatedStock.find((s) => s.id === record.id);
    if (item) {
      item.qty += parseInt(record.qty, 10) || 0;
    }
  }
  return updatedStock;
}

async function reconcileCustomerFromJobs(client, customerId, { systemSize = null, onJobDelete = false } = {}) {
  if (!customerId) return;
  const [{ data: jobRows }, { data: cust }] = await Promise.all([
    client.from('jobs').select('status').eq('customer_id', customerId),
    client.from('customers').select('*').eq('id', customerId).maybeSingle(),
  ]);
  if (!cust) return;

  const jobs = jobRows || [];
  let newStage = cust.stage;
  if (jobs.some((j) => j.status === 'Done')) {
    newStage = 'Installed';
  } else if (jobs.some((j) => ['In progress', 'Scheduled', 'Pending'].includes(j.status))) {
    newStage = 'In progress';
  } else if (cust.stage === 'Installed' || (onJobDelete && cust.stage === 'In progress')) {
    newStage = 'Quotation sent';
  }

  const patch = {};
  if (newStage !== cust.stage) {
    patch.stage = newStage;
  }
  const parsedSize = parseFloat(systemSize);
  if (!Number.isNaN(parsedSize) && parsedSize > 0 && Math.abs((Number(cust.system_kw) || 0) - parsedSize) > 0.01) {
    patch.system_kw = parsedSize;
  }

  if (Object.keys(patch).length > 0) {
    await client.from('customers').update(patch).eq('id', customerId);
  }
  emitEvent('solarpro_customer_updated', { customerId, stage: newStage });
}

async function syncJobsFromCustomerStage(client, orgId, customer, newStage) {
  if (!customer?.id || !newStage) return;
  const { data: jobRows } = await client.from('jobs').select('*').eq('customer_id', customer.id);
  const custJobs = (jobRows || []).map(mapJobFromDb);
  const origStock = await fetchStock(client);
  let workingStock = origStock;
  let stockChanged = false;
  let jobsChanged = false;

  if (custJobs.length === 0) {
    if (newStage === 'In progress' || newStage === 'Installed') {
      const status = newStage === 'Installed' ? 'Done' : 'In progress';
      let stockDeducted = false;
      let deductedStock = [];

      if (status === 'Done') {
        const res = computeStockDeduction({ systemSize: customer.systemKw || 5 }, workingStock);
        workingStock = res.updatedStock;
        deductedStock = res.deductedRecords;
        stockDeducted = true;
        stockChanged = true;
      }

      await client.from('jobs').insert({
        id: generateId('job_'),
        organization_id: orgId,
        customer_id: customer.id,
        customer_name: customer.name || 'Customer',
        tech_name: 'Lead Tech',
        system_size: parseFloat(customer.systemKw) || 5,
        start_date: new Date().toISOString(),
        status,
        stock_deducted: stockDeducted,
        deducted_stock: deductedStock,
        notes: `Installation job synced for ${customer.name || 'customer'}`,
      });
      jobsChanged = true;
    }
  } else if (newStage === 'Installed') {
    for (const j of custJobs) {
      if (j.status !== 'Done') {
        const res = computeStockDeduction(j, workingStock);
        workingStock = res.updatedStock;
        stockChanged = true;
        jobsChanged = true;
        await client
          .from('jobs')
          .update({ status: 'Done', stock_deducted: true, deducted_stock: res.deductedRecords })
          .eq('id', j.id);
      }
    }
  } else if (newStage === 'In progress') {
    for (const j of custJobs) {
      if (j.status === 'Done') {
        if (j.stockDeducted && j.deductedStock.length > 0) {
          workingStock = computeStockRestoration(j.deductedStock, workingStock);
          stockChanged = true;
        }
        jobsChanged = true;
        await client
          .from('jobs')
          .update({ status: 'In progress', stock_deducted: false, deducted_stock: [] })
          .eq('id', j.id);
      } else if (j.status !== 'In progress') {
        jobsChanged = true;
        await client.from('jobs').update({ status: 'In progress' }).eq('id', j.id);
      }
    }
  } else if (newStage === 'Lead' || newStage === 'Quotation sent') {
    for (const j of custJobs) {
      if (j.status === 'Done') {
        if (j.stockDeducted && j.deductedStock.length > 0) {
          workingStock = computeStockRestoration(j.deductedStock, workingStock);
          stockChanged = true;
        }
        jobsChanged = true;
        await client
          .from('jobs')
          .update({ status: 'Pending', stock_deducted: false, deducted_stock: [] })
          .eq('id', j.id);
      }
    }
  }

  if (stockChanged) {
    await persistStockChanges(client, workingStock, origStock);
    emitEvent('solarpro_stock_updated', { customerId: customer.id });
  }
  if (jobsChanged) {
    emitEvent('solarpro_jobs_updated', { customerId: customer.id });
  }
}

export async function handleSupabaseRequest(method, url, data = {}) {
  const normUrl = (url || '').replace(/^\/api/, '').replace(/^\//, '');
  const parts = normUrl.split('/').filter(Boolean);
  const baseRoute = parts[0] || '';
  const id = parts[1] || '';

  // AUTH
  if (baseRoute === 'auth') {
    if (normUrl.includes('login')) {
      const email = (data?.email || '').trim().toLowerCase();
      const password = (data?.password || '').trim();
      if (email === 'admin@solarpro' || email === 'admin@solarpro.com') {
        throw makeError(
          'This admin account is restricted to the Admin Dashboard. Please switch to the Admin Dashboard tab.',
          403
        );
      }
      const { data: res, error } = await supabaseUser.rpc('rpc_login', {
        p_email: email,
        p_password: password,
        p_target: 'user',
      });
      if (error) {
        throw makeError(error.message || 'Invalid email or password', 401);
      }
      setSupabaseSessionToken(res.token, 'user');
      return { data: res };
    }
    if (normUrl.includes('logout')) {
      await supabaseUser.rpc('rpc_logout').catch(() => {});
      clearSupabaseSessionTokens();
      return { data: { success: true } };
    }
  }

  // ADMIN
  if (baseRoute === 'admin' || normUrl.includes('admin/')) {
    if (normUrl.includes('admin/login')) {
      const email = (data?.email || '').trim().toLowerCase();
      const password = (data?.password || '').trim();
      const { data: res, error } = await supabaseAdmin.rpc('rpc_login', {
        p_email: email,
        p_password: password,
        p_target: 'admin',
      });
      if (error) {
        const status = error.message?.includes('License is') ? 403 : 401;
        throw makeError(error.message || 'Invalid email or password', status);
      }
      if (res?.kind === 'admin') {
        setSupabaseSessionToken(res.token, 'admin');
        return { data: { admin: res.admin, token: res.token } };
      }
      setSupabaseSessionToken(res.token, 'user');
      return {
        data: {
          userType: 'licensee',
          user: res.user,
          token: res.token,
          organization: res.organization,
        },
      };
    }

    if (normUrl.includes('admin/logout')) {
      await supabaseAdmin.rpc('rpc_logout').catch(() => {});
      clearSupabaseSessionTokens();
      return { data: { success: true } };
    }

    const orgIdx = parts.indexOf('organizations');
    const targetOrgId = orgIdx !== -1 && parts.length > orgIdx + 1 ? parts[orgIdx + 1] : id;

    if (normUrl.endsWith('organizations') && method === 'get') {
      const [{ data: orgRows, error }, { data: userRows }, { data: custRows }, { data: jobRows }, { data: invRows }] =
        await Promise.all([
          supabaseAdmin.from('organizations').select('*').order('created_at', { ascending: false }),
          supabaseAdmin.from('app_users').select('id, organization_id, name, email, role'),
          supabaseAdmin.from('customers').select('id, organization_id'),
          supabaseAdmin.from('jobs').select('id, organization_id'),
          supabaseAdmin.from('invoices').select('id, organization_id'),
        ]);
      if (error) throw makeError(error.message, 400);

      const mapped = (orgRows || []).map((o) => {
        const orgUsers = (userRows || []).filter((u) => u.organization_id === o.id);
        const counts = {
          users: orgUsers.length,
          customers: (custRows || []).filter((c) => c.organization_id === o.id).length,
          jobs: (jobRows || []).filter((j) => j.organization_id === o.id).length,
          invoices: (invRows || []).filter((i) => i.organization_id === o.id).length,
        };
        return mapOrgFromDb(o, orgUsers, counts);
      });
      return { data: mapped };
    }

    if (normUrl.endsWith('organizations') && method === 'post') {
      const { data: created, error } = await supabaseAdmin.rpc('rpc_create_organization', {
        p_org_name: data.orgName || '',
        p_owner_name: data.ownerName || '',
        p_owner_email: data.ownerEmail || '',
        p_owner_password: data.ownerPassword || '',
        p_status: data.status || 'trial',
        p_trial_days: parseInt(data.trialDays, 10) || 14,
        p_phone: data.phone || '',
        p_gst_number: data.gstNumber || '',
        p_billing_address: data.billingAddress || '',
      });
      if (error) throw makeError(error.message, 400);
      return { data: created };
    }

    if (normUrl.includes('rotate-key') && method === 'post' && targetOrgId) {
      const newKey = 'SP-ROT-' + Math.random().toString(36).substring(2, 10).toUpperCase();
      const { error } = await supabaseAdmin
        .from('organizations')
        .update({ license_key: newKey, updated_at: new Date().toISOString() })
        .eq('id', targetOrgId);
      if (error) throw makeError(error.message, 400);
      return { data: { licenseKey: newKey, success: true } };
    }

    if (method === 'put' && targetOrgId && targetOrgId !== 'organizations') {
      const { data: updated, error } = await supabaseAdmin
        .from('organizations')
        .update(mapOrgToDb(data || {}))
        .eq('id', targetOrgId)
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      return { data: mapOrgFromDb(updated) };
    }

    if (method === 'delete' && targetOrgId && targetOrgId !== 'organizations') {
      const { error } = await supabaseAdmin.rpc('rpc_delete_organization', {
        p_org_id: targetOrgId,
      });
      if (error) throw makeError(error.message, 400);
      return { data: { success: true } };
    }
  }

  // Tenant routes require active user organization
  const orgId = getActiveOrganizationId();

  // CUSTOMERS
  if (baseRoute === 'customers') {
    if (method === 'get') {
      const { data: rows, error } = await supabaseUser
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw makeError(error.message, 400);
      return { data: (rows || []).map(mapCustomerFromDb) };
    }
    if (method === 'post') {
      const { data: row, error } = await supabaseUser
        .from('customers')
        .insert({
          id: generateId('cust_'),
          organization_id: orgId,
          name: data.name || '',
          phone: data.phone || '',
          address: data.address || '',
          state: data.state || '',
          stage: data.stage || 'Lead',
          system_kw: parseFloat(data.systemKw) || 0,
          notes: data.notes || '',
        })
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      const mapped = mapCustomerFromDb(row);
      emitEvent('solarpro_customer_updated', { customerId: mapped.id });
      emitEvent('solarpro_jobs_updated', { customerId: mapped.id });
      return { data: mapped };
    }
    if (method === 'put' && id) {
      const { data: existing } = await supabaseUser
        .from('customers')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      const oldStage = existing?.stage;
      const newStage = data?.stage !== undefined ? data.stage : oldStage;

      const patch = {};
      if (data.name !== undefined) patch.name = data.name;
      if (data.phone !== undefined) patch.phone = data.phone;
      if (data.address !== undefined) patch.address = data.address;
      if (data.state !== undefined) patch.state = data.state;
      if (data.stage !== undefined) patch.stage = data.stage;
      if (data.systemKw !== undefined) patch.system_kw = parseFloat(data.systemKw) || 0;
      if (data.notes !== undefined) patch.notes = data.notes;

      const { data: updatedRow, error } = await supabaseUser
        .from('customers')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      const updated = mapCustomerFromDb(updatedRow);

      // Sync customer name & systemKw into existing jobs
      const { data: jobRows } = await supabaseUser.from('jobs').select('*').eq('customer_id', id);
      const origStock = await fetchStock(supabaseUser);
      let workingStock = origStock;
      let stockChanged = false;

      for (const jRow of jobRows || []) {
        const j = mapJobFromDb(jRow);
        const jobPatch = {};
        if (data.name && j.customer?.name !== data.name) {
          jobPatch.customer_name = data.name;
        }
        if (data.systemKw !== undefined && parseFloat(data.systemKw) !== parseFloat(j.systemSize)) {
          const newSize = parseFloat(data.systemKw) || 0;
          jobPatch.system_size = newSize;
          if (j.status === 'Done' && j.stockDeducted) {
            const restored = computeStockRestoration(j.deductedStock, workingStock);
            const res = computeStockDeduction({ ...j, systemSize: newSize }, restored);
            workingStock = res.updatedStock;
            stockChanged = true;
            jobPatch.deducted_stock = res.deductedRecords;
          }
        }
        if (Object.keys(jobPatch).length > 0) {
          await supabaseUser.from('jobs').update(jobPatch).eq('id', j.id);
        }
      }

      if (stockChanged) {
        await persistStockChanges(supabaseUser, workingStock, origStock);
      }

      if (newStage && newStage !== oldStage) {
        await syncJobsFromCustomerStage(supabaseUser, orgId, updated, newStage);
      }

      // Sync updated customer details into existing invoice snapshots
      await supabaseUser
        .from('invoices')
        .update({ customer: updated })
        .eq('customer_id', id);

      emitEvent('solarpro_customer_updated', { customerId: id });
      emitEvent('solarpro_jobs_updated', { customerId: id });
      emitEvent('solarpro_invoices_updated', { customerId: id });
      return { data: updated };
    }
    if (method === 'delete' && id) {
      const { data: jobRows } = await supabaseUser.from('jobs').select('*').eq('customer_id', id);
      const origStock = await fetchStock(supabaseUser);
      let workingStock = origStock;
      let stockChanged = false;

      for (const jRow of jobRows || []) {
        const j = mapJobFromDb(jRow);
        if (j.status === 'Done' && j.stockDeducted && j.deductedStock.length > 0) {
          workingStock = computeStockRestoration(j.deductedStock, workingStock);
          stockChanged = true;
        }
      }
      if (stockChanged) {
        await persistStockChanges(supabaseUser, workingStock, origStock);
        emitEvent('solarpro_stock_updated', { customerId: id });
      }

      await supabaseUser.from('invoices').delete().eq('customer_id', id);
      const { error } = await supabaseUser.from('customers').delete().eq('id', id);
      if (error) throw makeError(error.message, 400);
      emitEvent('solarpro_customer_updated', { customerId: id });
      emitEvent('solarpro_jobs_updated', { customerId: id });
      emitEvent('solarpro_invoices_updated', { customerId: id });
      return { data: { success: true } };
    }
  }

  // JOBS
  if (baseRoute === 'jobs') {
    if (method === 'get') {
      const { data: rows, error } = await supabaseUser
        .from('jobs')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw makeError(error.message, 400);
      return { data: (rows || []).map(mapJobFromDb) };
    }
    if (method === 'post') {
      let customerName = 'Customer';
      if (data.customerId) {
        const { data: cust } = await supabaseUser
          .from('customers')
          .select('name')
          .eq('id', data.customerId)
          .maybeSingle();
        if (cust?.name) customerName = cust.name;
      }

      const status = data.status || 'Scheduled';
      const systemSize = parseFloat(data.systemSize) || 0;
      let stockDeducted = false;
      let deductedStock = [];
      let syncMessage = null;

      if (status === 'Done') {
        const origStock = await fetchStock(supabaseUser);
        const res = computeStockDeduction({ systemSize }, origStock);
        await persistStockChanges(supabaseUser, res.updatedStock, origStock);
        stockDeducted = true;
        deductedStock = res.deductedRecords;
        syncMessage =
          deductedStock.length > 0
            ? `Job marked Done: Deducted ${deductedStock.map((d) => `${d.qty}x ${d.name}`).join(', ')} from warehouse inventory.`
            : 'Job marked Done.';
      }

      const { data: row, error } = await supabaseUser
        .from('jobs')
        .insert({
          id: generateId('job_'),
          organization_id: orgId,
          customer_id: data.customerId || null,
          customer_name: customerName,
          tech_name: data.techName || '',
          system_size: systemSize,
          start_date: data.startDate || null,
          status,
          stock_deducted: stockDeducted,
          deducted_stock: deductedStock,
          notes: data.notes || '',
        })
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);

      const mapped = mapJobFromDb(row);
      if (stockDeducted) emitEvent('solarpro_stock_updated', { job: mapped });
      if (mapped.customerId) {
        await reconcileCustomerFromJobs(supabaseUser, mapped.customerId, { systemSize });
      }
      emitEvent('solarpro_jobs_updated', { job: mapped });

      return { data: { ...mapped, syncMessage } };
    }
    if (method === 'put' && id) {
      const { data: existingRow } = await supabaseUser.from('jobs').select('*').eq('id', id).maybeSingle();
      if (!existingRow) return { data: null };
      const existingJob = mapJobFromDb(existingRow);

      let syncMessage = null;
      const origStock = await fetchStock(supabaseUser);
      const wasDone = existingJob.status === 'Done';
      const nextStatus = data.status !== undefined ? data.status : existingJob.status;
      const isDone = nextStatus === 'Done';

      let customerName = existingJob.customer?.name || 'Customer';
      if (data.customerId && data.customerId !== existingJob.customerId) {
        const { data: cust } = await supabaseUser
          .from('customers')
          .select('name')
          .eq('id', data.customerId)
          .maybeSingle();
        if (cust?.name) customerName = cust.name;
      }

      const nextSize = data.systemSize !== undefined ? parseFloat(data.systemSize) || 0 : existingJob.systemSize;
      let nextDeducted = existingJob.stockDeducted;
      let nextRecords = existingJob.deductedStock;

      if (!wasDone && isDone) {
        const res = computeStockDeduction({ systemSize: nextSize }, origStock);
        await persistStockChanges(supabaseUser, res.updatedStock, origStock);
        nextDeducted = true;
        nextRecords = res.deductedRecords;
        syncMessage =
          nextRecords.length > 0
            ? `Job marked Done: Deducted ${nextRecords.map((d) => `${d.qty}x ${d.name}`).join(', ')} from warehouse inventory.`
            : 'Job marked Done.';
        emitEvent('solarpro_stock_updated', { jobId: id });
      } else if (wasDone && !isDone) {
        if (existingJob.stockDeducted && existingJob.deductedStock.length > 0) {
          const restored = computeStockRestoration(existingJob.deductedStock, origStock);
          await persistStockChanges(supabaseUser, restored, origStock);
          syncMessage = `Job status changed: Restored ${existingJob.deductedStock.map((d) => `${d.qty}x ${d.name}`).join(', ')} back to inventory.`;
        }
        nextDeducted = false;
        nextRecords = [];
        emitEvent('solarpro_stock_updated', { jobId: id });
      } else if (wasDone && isDone && existingJob.stockDeducted) {
        if (Math.abs((parseFloat(existingJob.systemSize) || 0) - nextSize) > 0.01) {
          const restored = computeStockRestoration(existingJob.deductedStock, origStock);
          const res = computeStockDeduction({ systemSize: nextSize }, restored);
          await persistStockChanges(supabaseUser, res.updatedStock, origStock);
          nextRecords = res.deductedRecords;
          syncMessage = `Job size updated: Adjusted stock deduction to ${nextRecords.map((d) => `${d.qty}x ${d.name}`).join(', ')}.`;
          emitEvent('solarpro_stock_updated', { jobId: id });
        }
      }

      const patch = {
        customer_id: data.customerId !== undefined ? data.customerId || null : existingJob.customerId || null,
        customer_name: customerName,
        tech_name: data.techName !== undefined ? data.techName : existingJob.techName,
        system_size: nextSize,
        start_date: data.startDate !== undefined ? data.startDate || null : existingJob.startDate || null,
        status: nextStatus,
        stock_deducted: nextDeducted,
        deducted_stock: nextRecords,
        notes: data.notes !== undefined ? data.notes : existingJob.notes,
      };

      const { data: updatedRow, error } = await supabaseUser
        .from('jobs')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);

      const mapped = mapJobFromDb(updatedRow);
      if (existingJob.customerId && mapped.customerId && String(existingJob.customerId) !== String(mapped.customerId)) {
        await reconcileCustomerFromJobs(supabaseUser, existingJob.customerId, { onJobDelete: true });
      }
      if (mapped.customerId) {
        await reconcileCustomerFromJobs(supabaseUser, mapped.customerId, { systemSize: nextSize });
      }
      emitEvent('solarpro_jobs_updated', { job: mapped });

      return { data: { ...mapped, syncMessage } };
    }
    if (method === 'delete' && id) {
      const { data: existingRow } = await supabaseUser.from('jobs').select('*').eq('id', id).maybeSingle();
      const existingJob = existingRow ? mapJobFromDb(existingRow) : null;
      let syncMessage = 'Job deleted.';

      if (existingJob && existingJob.status === 'Done' && existingJob.stockDeducted && existingJob.deductedStock.length > 0) {
        const origStock = await fetchStock(supabaseUser);
        const restored = computeStockRestoration(existingJob.deductedStock, origStock);
        await persistStockChanges(supabaseUser, restored, origStock);
        syncMessage = `Job deleted: Restored ${existingJob.deductedStock.map((d) => `${d.qty}x ${d.name}`).join(', ')} back to warehouse inventory.`;
        emitEvent('solarpro_stock_updated', { jobId: id });
      }

      const { error } = await supabaseUser.from('jobs').delete().eq('id', id);
      if (error) throw makeError(error.message, 400);
      if (existingJob?.customerId) {
        await reconcileCustomerFromJobs(supabaseUser, existingJob.customerId, { onJobDelete: true });
      }
      emitEvent('solarpro_jobs_updated', { jobId: id });
      return { data: { success: true, syncMessage } };
    }
  }

  // STOCK
  if (baseRoute === 'stock') {
    if (method === 'get') {
      return { data: await fetchStock(supabaseUser) };
    }
    if (method === 'post') {
      const { data: row, error } = await supabaseUser
        .from('stock')
        .insert({
          id: generateId('stock_'),
          organization_id: orgId,
          name: data.name || '',
          category: data.category || 'Panels',
          qty: parseInt(data.qty, 10) || 0,
          min_qty: parseInt(data.minQty, 10) || 0,
          unit_price: parseFloat(data.unitPrice) || 0,
        })
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      emitEvent('solarpro_stock_updated', { id: row.id });
      return { data: mapStockFromDb(row) };
    }
    if (method === 'put' && id) {
      const patch = {};
      if (data.name !== undefined) patch.name = data.name;
      if (data.category !== undefined) patch.category = data.category;
      if (data.qty !== undefined) patch.qty = parseInt(data.qty, 10) || 0;
      if (data.minQty !== undefined) patch.min_qty = parseInt(data.minQty, 10) || 0;
      if (data.unitPrice !== undefined) patch.unit_price = parseFloat(data.unitPrice) || 0;

      const { data: row, error } = await supabaseUser
        .from('stock')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      emitEvent('solarpro_stock_updated', { id });
      return { data: mapStockFromDb(row) };
    }
    if (method === 'delete' && id) {
      const { error } = await supabaseUser.from('stock').delete().eq('id', id);
      if (error) throw makeError(error.message, 400);
      emitEvent('solarpro_stock_updated', { id });
      return { data: { success: true } };
    }
  }

  // INVOICES
  if (baseRoute === 'invoices') {
    if (method === 'get') {
      const { data: rows, error } = await supabaseUser
        .from('invoices')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw makeError(error.message, 400);
      return { data: (rows || []).map(mapInvoiceFromDb) };
    }
    if (method === 'post') {
      const { count } = await supabaseUser.from('invoices').select('id', { count: 'exact', head: true });
      const invoiceNo = data.invoiceNo || 'INV-' + String((count || 0) + 1).padStart(4, '0');
      const { data: row, error } = await supabaseUser
        .from('invoices')
        .insert({
          id: generateId('inv_'),
          organization_id: orgId,
          customer_id: data.customerId || null,
          invoice_no: invoiceNo,
          customer: data.customer || null,
          items: Array.isArray(data.items) ? data.items : [],
          subtotal: parseFloat(data.subtotal) || 0,
          discount_rate: parseFloat(data.discountRate) || 0,
          discount: parseFloat(data.discount) || 0,
          gst_rate: parseFloat(data.gstRate) || 0,
          total: parseFloat(data.total) || 0,
          paid_amount: parseFloat(data.paidAmount) || 0,
          status: data.status || 'Pending',
          date: data.date || '',
          due_date: data.dueDate || null,
          place_of_supply: data.placeOfSupply || '',
          payment_mode: data.paymentMode || '',
          notes: data.notes || '',
          bank_name: data.bankName || '',
          bank_account_no: data.bankAccountNo || '',
          bank_ifsc: data.bankIfsc || '',
          account_holder_name: data.accountHolderName || '',
        })
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      emitEvent('solarpro_invoices_updated', { id: row.id });
      return { data: mapInvoiceFromDb(row) };
    }
    if (method === 'put' && id) {
      const patch = {};
      if (data.customerId !== undefined) patch.customer_id = data.customerId || null;
      if (data.invoiceNo !== undefined) patch.invoice_no = data.invoiceNo;
      if (data.customer !== undefined) patch.customer = data.customer;
      if (data.items !== undefined) patch.items = data.items;
      if (data.subtotal !== undefined) patch.subtotal = parseFloat(data.subtotal) || 0;
      if (data.discountRate !== undefined) patch.discount_rate = parseFloat(data.discountRate) || 0;
      if (data.discount !== undefined) patch.discount = parseFloat(data.discount) || 0;
      if (data.gstRate !== undefined) patch.gst_rate = parseFloat(data.gstRate) || 0;
      if (data.total !== undefined) patch.total = parseFloat(data.total) || 0;
      if (data.paidAmount !== undefined) patch.paid_amount = parseFloat(data.paidAmount) || 0;
      if (data.status !== undefined) patch.status = data.status;
      if (data.date !== undefined) patch.date = data.date;
      if (data.dueDate !== undefined) patch.due_date = data.dueDate;
      if (data.placeOfSupply !== undefined) patch.place_of_supply = data.placeOfSupply;
      if (data.paymentMode !== undefined) patch.payment_mode = data.paymentMode;
      if (data.notes !== undefined) patch.notes = data.notes;
      if (data.bankName !== undefined) patch.bank_name = data.bankName;
      if (data.bankAccountNo !== undefined) patch.bank_account_no = data.bankAccountNo;
      if (data.bankIfsc !== undefined) patch.bank_ifsc = data.bankIfsc;
      if (data.accountHolderName !== undefined) patch.account_holder_name = data.accountHolderName;

      const { data: row, error } = await supabaseUser
        .from('invoices')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      emitEvent('solarpro_invoices_updated', { id });
      return { data: mapInvoiceFromDb(row) };
    }
    if (method === 'delete' && id) {
      const { error } = await supabaseUser.from('invoices').delete().eq('id', id);
      if (error) throw makeError(error.message, 400);
      emitEvent('solarpro_invoices_updated', { id });
      return { data: { success: true } };
    }
  }

  // TEAM
  if (baseRoute === 'team') {
    if (method === 'get') {
      const { data: rows, error } = await supabaseUser
        .from('team')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw makeError(error.message, 400);
      return { data: rows || [] };
    }
    if (method === 'post') {
      const { data: row, error } = await supabaseUser
        .from('team')
        .insert({
          id: generateId('team_'),
          organization_id: orgId,
          name: data.name || '',
          role: data.role || 'Technician',
          phone: data.phone || '',
        })
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      return { data: row };
    }
    if (method === 'delete' && id) {
      const { error } = await supabaseUser.from('team').delete().eq('id', id);
      if (error) throw makeError(error.message, 400);
      return { data: { success: true } };
    }
  }

  // SETTINGS
  if (baseRoute === 'settings') {
    if (!orgId) return { data: {} };
    if (normUrl.includes('settings/logo')) {
      if (data?.logoUrl !== undefined) {
        const { error } = await supabaseUser
          .from('organizations')
          .update({ logo_url: data.logoUrl, updated_at: new Date().toISOString() })
          .eq('id', orgId);
        if (error) throw makeError(error.message, 400);
      }
      const { data: row } = await supabaseUser
        .from('organizations')
        .select('logo_url')
        .eq('id', orgId)
        .maybeSingle();
      return { data: { logoUrl: row?.logo_url || '' } };
    }
    if (method === 'get') {
      const { data: row, error } = await supabaseUser
        .from('organizations')
        .select('*')
        .eq('id', orgId)
        .maybeSingle();
      if (error) throw makeError(error.message, 400);
      const mapped = mapOrgFromDb(row) || {};
      localStorage.setItem('organization', JSON.stringify(mapped));
      return { data: mapped };
    }
    if (method === 'put' || method === 'post') {
      const { data: row, error } = await supabaseUser
        .from('organizations')
        .update(mapOrgToDb(data || {}))
        .eq('id', orgId)
        .select('*')
        .single();
      if (error) throw makeError(error.message, 400);
      const mapped = mapOrgFromDb(row);
      localStorage.setItem('organization', JSON.stringify(mapped));
      return { data: mapped };
    }
  }

  // USERS
  if (baseRoute === 'users') {
    if (method === 'get') {
      const { data: rows, error } = await supabaseUser
        .from('app_users')
        .select('id, organization_id, name, email, role, active')
        .order('created_at', { ascending: true });
      if (error) throw makeError(error.message, 400);
      return { data: rows || [] };
    }
    if (method === 'post') {
      const { data: created, error } = await supabaseUser.rpc('rpc_create_user', {
        p_name: data.name || '',
        p_email: data.email || '',
        p_password: data.password || '',
        p_role: data.role || 'technician',
      });
      if (error) throw makeError(error.message, 400);
      return { data: created };
    }
    if (method === 'delete' && id) {
      const { error } = await supabaseUser.rpc('rpc_delete_user', { p_target: id });
      if (error) throw makeError(error.message, 400);
      return { data: { success: true } };
    }
  }

  return { data: [] };
}
