import api from './api';

// ── Public Vendor Portal APIs ────────────────────────────────────────────────

export const fetchPublicDisciplines = async (vendorType = '') => {
  const params = vendorType ? { vendorType } : {};
  const response = await api.get('/vendors/disciplines', { params });
  return response.data;
};

export const registerVendor = async (data) => {
  const response = await api.post('/vendors', data);
  return response.data;
};

export const loginVendor = async (credentials) => {
  const response = await api.post('/vendors/login', credentials);
  return response.data;
};

export const logoutVendor = async () => {
  const response = await api.post('/vendors/logout');
  return response.data;
};

// ── Authenticated Vendor Portal APIs ─────────────────────────────────────────

export const fetchVendorMe = async () => {
  const response = await api.get('/vendors/me');
  return response.data;
};

export const updateVendorProfile = async (payload) => {
  const response = await api.put('/vendors/me/profile', payload);
  return response.data;
};

export const addVendorServices = async (disciplineIds) => {
  const response = await api.post('/vendors/me/disciplines', { disciplineIds });
  return response.data;
};

// ── Admin Panel Vendor Management APIs ───────────────────────────────────────

export const fetchAdminVendors = async (params = {}) => {
  const response = await api.get('/vendors', { params });
  return response.data;
};

export const fetchAdminVendor = async (id) => {
  const response = await api.get(`/vendors/${id}`);
  return response.data;
};

export const revealVendorIdentity = async (id) => {
  const response = await api.get(`/vendors/${id}/identity`);
  return response.data;
};

export const updateAdminVendorStatus = async (id, payload) => {
  const response = await api.patch(`/vendors/${id}/status`, payload);
  return response.data;
};

export const reviewVendorChanges = async (id, payload) => {
  const response = await api.patch(`/vendors/${id}/changes`, payload);
  return response.data;
};

export const updateVendorServiceStatus = async (vendorId, disciplineId, payload) => {
  const response = await api.patch(`/vendors/${vendorId}/disciplines/${disciplineId}`, payload);
  return response.data;
};

export const fetchAdminDisciplines = async () => {
  const response = await api.get('/vendors/admin/disciplines');
  return response.data;
};

export const createAdminDiscipline = async (payload) => {
  const response = await api.post('/vendors/admin/disciplines', payload);
  return response.data;
};

export const updateAdminDiscipline = async (id, payload) => {
  const response = await api.put(`/vendors/admin/disciplines/${id}`, payload);
  return response.data;
};

export const toggleAdminDiscipline = async (id) => {
  const response = await api.patch(`/vendors/admin/disciplines/${id}/toggle`);
  return response.data;
};

export const seedDefaultDisciplines = async () => {
  const response = await api.post('/vendors/admin/disciplines/seed-defaults');
  return response.data;
};

export const fetchVendorPortalSettings = async () => {
  const response = await api.get('/vendors/admin/settings');
  return response.data;
};

export const updateVendorPortalSettings = async (payload) => {
  const response = await api.put('/vendors/admin/settings', payload);
  return response.data;
};
