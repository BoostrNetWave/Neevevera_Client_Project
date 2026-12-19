import axios from 'axios';
import adminApi from '../utils/adminApi';

const BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

const isCookieOnlyEnv = () =>
  typeof window !== 'undefined' && import.meta.env.PROD && window.location.protocol === 'https:';

export const customerApi = axios.create({
  baseURL: BASE,
  withCredentials: true,
  timeout: 20000,
});

customerApi.interceptors.request.use((config) => {
  if (!isCookieOnlyEnv()) {
    const token = localStorage.getItem('customer_token');
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

function persistCustomerToken(token) {
  if (token && !isCookieOnlyEnv()) {
    localStorage.setItem('customer_token', token);
  }
}

export function clearCustomerSession() {
  localStorage.removeItem('customer_token');
}

// ── Public / Customer Auth ───────────────────────────────────────────────────

export const registerCustomer = async (payload) => {
  const response = await customerApi.post('/customers/register', payload);
  persistCustomerToken(response.data?.token);
  return response.data;
};

export const loginCustomer = async (credentials) => {
  const response = await customerApi.post('/customers/login', credentials);
  persistCustomerToken(response.data?.token);
  return response.data;
};

export const logoutCustomer = async () => {
  clearCustomerSession();
  const response = await customerApi.post('/customers/logout');
  return response.data;
};

// ── Authenticated Customer Portal APIs ───────────────────────────────────────

export const fetchCustomerMe = async () => {
  const response = await customerApi.get('/customers/me');
  return response.data;
};

export const updateCustomerMe = async (payload) => {
  const response = await customerApi.put('/customers/me', payload);
  return response.data;
};

export const fetchCustomerPaymentConfig = async () => {
  const response = await customerApi.get('/customers/me/payment-config');
  return response.data;
};

export const uploadCustomerPortalFile = async (file, context = 'customerDocument') => {
  const form = new FormData();
  form.append('file', file);
  form.append('context', context);
  const response = await customerApi.post('/customers/me/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 90000,
  });
  return response.data;
};

export const fetchMyCustomerProjects = async () => {
  const response = await customerApi.get('/customers/me/projects');
  return response.data;
};

export const createCustomerProjectRequest = async (payload) => {
  const response = await customerApi.post('/customers/me/projects', payload);
  return response.data;
};

export const fetchMyCustomerProjectDetail = async (id) => {
  const response = await customerApi.get(`/customers/me/projects/${id}`);
  return response.data;
};

export const confirmCustomerQuotation = async (id, note = '') => {
  const response = await customerApi.post(`/customers/me/projects/${id}/confirm`, { note });
  return response.data;
};

export const postCustomerProjectMessage = async (id, payload) => {
  const response = await customerApi.post(`/customers/me/projects/${id}/messages`, payload);
  return response.data;
};

export const addCustomerProjectDocument = async (id, payload) => {
  const response = await customerApi.post(`/customers/me/projects/${id}/documents`, payload);
  return response.data;
};

export const fetchMyCustomerPayments = async (params = {}) => {
  const response = await customerApi.get('/customers/me/payments', { params });
  return response.data;
};

export const submitOfflineCustomerPayment = async (projectId, payload) => {
  const response = await customerApi.post(`/customers/me/projects/${projectId}/payments/offline`, payload);
  return response.data;
};

export const createCustomerRazorpayOrder = async (projectId, payload) => {
  const response = await customerApi.post(`/customers/me/projects/${projectId}/payments/razorpay-order`, payload);
  return response.data;
};

export const verifyCustomerRazorpayPayment = async (projectId, payload) => {
  const response = await customerApi.post(`/customers/me/projects/${projectId}/payments/razorpay-verify`, payload);
  return response.data;
};

// ── Admin Customer Management APIs ───────────────────────────────────────────

export const fetchAdminCustomers = async (params = {}) => {
  const response = await adminApi.get('/customers/admin/list', { params });
  return response.data;
};

export const fetchAdminCustomerDetail = async (id) => {
  const response = await adminApi.get(`/customers/admin/customers/${id}`);
  return response.data;
};

export const updateAdminCustomerStatus = async (id, status) => {
  const response = await adminApi.patch(`/customers/admin/customers/${id}/status`, { status });
  return response.data;
};

export const fetchAdminCustomerProjects = async (params = {}) => {
  const response = await adminApi.get('/customers/admin/projects', { params });
  return response.data;
};

export const fetchAdminCustomerProjectDetail = async (id) => {
  const response = await adminApi.get(`/customers/admin/projects/${id}`);
  return response.data;
};

export const updateAdminCustomerProject = async (id, payload) => {
  const response = await adminApi.patch(`/customers/admin/projects/${id}`, payload);
  return response.data;
};

export const postAdminCustomerProjectMessage = async (id, payload) => {
  const response = await adminApi.post(`/customers/admin/projects/${id}/messages`, payload);
  return response.data;
};

export const addAdminCustomerProjectDocument = async (id, payload) => {
  const response = await adminApi.post(`/customers/admin/projects/${id}/documents`, payload);
  return response.data;
};

export const createAdminCustomerPaymentRequest = async (projectId, payload) => {
  const response = await adminApi.post(`/customers/admin/projects/${projectId}/payment-requests`, payload);
  return response.data;
};

export const fetchAdminCustomerPayments = async (params = {}) => {
  const response = await adminApi.get('/customers/admin/payments', { params });
  return response.data;
};

export const verifyAdminCustomerPayment = async (paymentId, payload) => {
  const response = await adminApi.patch(`/customers/admin/payments/${paymentId}/verify`, payload);
  return response.data;
};
