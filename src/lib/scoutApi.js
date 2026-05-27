const BASE = 'http://localhost:3001/api/scout';

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const getStatus = () => req('/status');
export const getJobs = (status = 'new', limit = 100, offset = 0) =>
  req(`/jobs?status=${status}&limit=${limit}&offset=${offset}`);
export const updateJob = (id, status) =>
  req(`/jobs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) });
export const triggerScan = () => req('/scan', { method: 'POST' });

export const getCompanies = () => req('/companies');
export const addCompany = (data) =>
  req('/companies', { method: 'POST', body: JSON.stringify(data) });
export const toggleCompany = (id, active) =>
  req(`/companies/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) });
export const deleteCompany = (id) =>
  req(`/companies/${id}`, { method: 'DELETE' });

export const getKeywords = () => req('/keywords');
export const addKeyword = (term) =>
  req('/keywords', { method: 'POST', body: JSON.stringify({ term }) });
export const toggleKeyword = (id, active) =>
  req(`/keywords/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) });
export const deleteKeyword = (id) =>
  req(`/keywords/${id}`, { method: 'DELETE' });
