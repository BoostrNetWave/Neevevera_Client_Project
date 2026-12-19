import axios from 'axios';
import adminApi from '../utils/adminApi';

const BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

const isCookieOnlyEnv = () =>
  typeof window !== 'undefined' && import.meta.env.PROD && window.location.protocol === 'https:';

export const vendorApi = axios.create({
  baseURL: BASE,
  withCredentials: true,
  timeout: 20000,
});

vendorApi.interceptors.request.use((config) => {
  if (!isCookieOnlyEnv()) {
    const token = localStorage.getItem('vendor_token');
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

function persistVendorToken(token) {
  if (token && !isCookieOnlyEnv()) {
    localStorage.setItem('vendor_token', token);
  }
}

export function clearVendorSession() {
  localStorage.removeItem('vendor_token');
}

// ── Public Vendor Portal APIs ────────────────────────────────────────────────

export const fetchPublicDisciplines = async (vendorTypes = '') => {
  const params = {};
  if (Array.isArray(vendorTypes) && vendorTypes.length > 0) {
    params.vendorTypes = vendorTypes.join(',');
  } else if (typeof vendorTypes === 'string' && vendorTypes) {
    params.vendorType = vendorTypes;
  }
  const response = await vendorApi.get('/vendors/disciplines', { params });
  return response.data;
};

export const uploadPublicVendorDoc = async (file) => {
  const form = new FormData();
  form.append('file', file);
  const response = await vendorApi.post('/public-upload/vendor-document', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 90000,
  });
  return response.data;
};

export const registerVendor = async (data) => {
  const response = await vendorApi.post('/vendors', data);
  persistVendorToken(response.data?.token);
  return response.data;
};

export const loginVendor = async (credentials) => {
  const response = await vendorApi.post('/vendors/login', credentials);
  persistVendorToken(response.data?.token);
  return response.data;
};

export const logoutVendor = async () => {
  clearVendorSession();
  const response = await vendorApi.post('/vendors/logout');
  return response.data;
};

// ── Authenticated Vendor Portal APIs ─────────────────────────────────────────

export const fetchVendorMe = async () => {
  const response = await vendorApi.get('/vendors/me');
  return response.data;
};

export const updateVendorProfile = async (payload) => {
  const response = await vendorApi.put('/vendors/me/profile', payload);
  return response.data;
};

export const addVendorServices = async (disciplineIds) => {
  const response = await vendorApi.post('/vendors/me/disciplines', { disciplineIds });
  return response.data;
};

export const uploadVendorPortalFile = async (file, context = 'vendorDocument') => {
  const form = new FormData();
  form.append('file', file);
  form.append('context', context);
  const response = await vendorApi.post('/vendors/me/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 90000,
  });
  return response.data;
};

// Tenders & Applications (Vendor)
export const fetchVendorAvailableTenders = async () => {
  const response = await vendorApi.get('/tenders/vendor/available');
  return response.data;
};

export const fetchVendorTenderDetail = async (id) => {
  const response = await vendorApi.get(`/tenders/vendor/available/${id}`);
  return response.data;
};

export const applyToVendorTender = async (id, payload) => {
  const response = await vendorApi.post(`/tenders/vendor/available/${id}/apply`, payload);
  return response.data;
};

export const fetchMyVendorApplications = async () => {
  const response = await vendorApi.get('/tenders/vendor/my-applications');
  return response.data;
};

// Vendor Project Workspaces & Payments (Vendor)
export const fetchMyVendorProjects = async () => {
  const response = await vendorApi.get('/vendor-projects/vendor');
  return response.data;
};

export const fetchMyVendorProjectDetail = async (id) => {
  const response = await vendorApi.get(`/vendor-projects/vendor/${id}`);
  return response.data;
};

export const postVendorProjectMessage = async (id, payload) => {
  const response = await vendorApi.post(`/vendor-projects/vendor/${id}/messages`, payload);
  return response.data;
};

export const addVendorProjectDocument = async (id, payload) => {
  const response = await vendorApi.post(`/vendor-projects/vendor/${id}/documents`, payload);
  return response.data;
};

export const fetchMyVendorPayments = async (params = {}) => {
  const response = await vendorApi.get('/vendor-projects/vendor-payments', { params });
  return response.data;
};

// ── Admin Panel Vendor, Tender, Project & Payment APIs ───────────────────────

export const uploadAdminDocument = async (file, context = 'projectDocument') => {
  const form = new FormData();
  form.append('file', file);
  form.append('context', context);
  const response = await adminApi.post('/upload/document', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 90000,
  });
  return response.data;
};

export const fetchAdminVendors = async (params = {}) => {
  const response = await adminApi.get('/vendors', { params });
  return response.data;
};

export const fetchAdminVendor = async (id) => {
  const response = await adminApi.get(`/vendors/${id}`);
  return response.data;
};

export const revealVendorIdentity = async (id) => {
  const response = await adminApi.get(`/vendors/${id}/identity`);
  return response.data;
};

export const updateAdminVendorStatus = async (id, payload) => {
  const response = await adminApi.patch(`/vendors/${id}/status`, payload);
  return response.data;
};

export const toggleAdminVendorInternal = async (id, isInternalVendor) => {
  const response = await adminApi.patch(`/vendors/${id}/internal`, { isInternalVendor });
  return response.data;
};

export const reviewVendorChanges = async (id, payload) => {
  const response = await adminApi.patch(`/vendors/${id}/changes`, payload);
  return response.data;
};

export const updateVendorServiceStatus = async (vendorId, disciplineId, payload) => {
  const response = await adminApi.patch(`/vendors/${vendorId}/disciplines/${disciplineId}`, payload);
  return response.data;
};

export const fetchAdminDisciplines = async () => {
  const response = await adminApi.get('/vendors/admin/disciplines');
  return response.data;
};

export const createAdminDiscipline = async (payload) => {
  const response = await adminApi.post('/vendors/admin/disciplines', payload);
  return response.data;
};

export const updateAdminDiscipline = async (id, payload) => {
  const response = await adminApi.put(`/vendors/admin/disciplines/${id}`, payload);
  return response.data;
};

export const toggleAdminDiscipline = async (id) => {
  const response = await adminApi.patch(`/vendors/admin/disciplines/${id}/toggle`);
  return response.data;
};

export const seedDefaultDisciplines = async () => {
  const response = await adminApi.post('/vendors/admin/disciplines/seed-defaults');
  return response.data;
};

export const fetchVendorPortalSettings = async () => {
  const response = await adminApi.get('/vendors/admin/settings');
  return response.data;
};

export const updateVendorPortalSettings = async (payload) => {
  const response = await adminApi.put('/vendors/admin/settings', payload);
  return response.data;
};

// Admin Tenders & Applications
export const fetchAdminTenders = async (params = {}) => {
  const response = await adminApi.get('/tenders/admin', { params });
  return response.data;
};

export const fetchAdminAllApplications = async (params = {}) => {
  const response = await adminApi.get('/tenders/admin/applications', { params });
  return response.data;
};

export const createAdminTender = async (payload) => {
  const response = await adminApi.post('/tenders/admin', payload);
  return response.data;
};

export const fetchAdminTenderDetail = async (id) => {
  const response = await adminApi.get(`/tenders/admin/${id}`);
  return response.data;
};

export const updateAdminTender = async (id, payload) => {
  const response = await adminApi.put(`/tenders/admin/${id}`, payload);
  return response.data;
};

export const updateAdminApplicationStatus = async (tenderId, appId, payload) => {
  const response = await adminApi.patch(`/tenders/admin/${tenderId}/applications/${appId}/status`, payload);
  return response.data;
};

export const selectAdminVendorForTender = async (tenderId, appId, payload = {}) => {
  const response = await adminApi.post(`/tenders/admin/${tenderId}/applications/${appId}/select`, payload);
  return response.data;
};

// Admin Vendor Projects & Payments & Business Documents
export const fetchAdminVendorProjects = async (params = {}) => {
  const response = await adminApi.get('/vendor-projects/admin', { params });
  return response.data;
};

export const fetchAdminVendorProjectDetail = async (id) => {
  const response = await adminApi.get(`/vendor-projects/admin/${id}`);
  return response.data;
};

export const postAdminVendorProjectMessage = async (id, payload) => {
  const response = await adminApi.post(`/vendor-projects/admin/${id}/messages`, payload);
  return response.data;
};

export const addAdminVendorProjectDocument = async (id, payload) => {
  const response = await adminApi.post(`/vendor-projects/admin/${id}/documents`, payload);
  return response.data;
};

export const addAdminVendorProjectUpdate = async (id, payload) => {
  const response = await adminApi.post(`/vendor-projects/admin/${id}/updates`, payload);
  return response.data;
};

export const fetchAdminVendorPayments = async (params = {}) => {
  const response = await adminApi.get('/vendor-projects/admin/payments', { params });
  return response.data;
};

export const recordAdminVendorPayment = async (projectId, payload) => {
  const response = await adminApi.post(`/vendor-projects/admin/${projectId}/payments`, payload);
  return response.data;
};

export const fetchAdminBusinessDocuments = async () => {
  const response = await adminApi.get('/vendor-projects/admin/documents');
  return response.data;
};
