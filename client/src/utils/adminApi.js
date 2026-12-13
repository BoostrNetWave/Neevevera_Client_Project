/**
 * adminApi.js — Shared Axios instance for all Admin CMS API calls.
 *
 * Auth strategy (dual-mode):
 *   Primary:   Authorization: Bearer <token> stored in localStorage.
 *              Works reliably in dev (cross-port: 5173 → 5000) and production.
 *   Secondary: HttpOnly cookie (set by server on login).
 *              The backend accepts either; cookie acts as a safety net in production.
 *
 * On 401:
 *   → Calls POST /api/auth/refresh to get a new accessToken.
 *   → Retries the original request once with the new token.
 *   → On double-failure: clears localStorage auth state and redirects to login.
 */
import axios from 'axios';

const BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

const adminApi = axios.create({
  baseURL: BASE,
  withCredentials: true,    // also send HttpOnly cookie if available
});

const isCookieOnlyEnv = () =>
  typeof window !== 'undefined' && import.meta.env.PROD && window.location.protocol === 'https:';

// ── Request interceptor: inject Bearer token (dev / non-HTTPS only) ──
adminApi.interceptors.request.use(config => {
  if (!isCookieOnlyEnv()) {
    const token = localStorage.getItem('admin_token');
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// ── Response interceptor: refresh on 401 ─────────────────────
let isRefreshing = false;
let refreshQueue = [];

function processQueue(error, newToken = null) {
  refreshQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(newToken);
  });
  refreshQueue = [];
}

adminApi.interceptors.response.use(
  res => res,
  async err => {
    const original = err.config;

    // Only handle 401s that haven't been retried yet
    if (err.response?.status !== 401 || original._retry) {
      return Promise.reject(err);
    }

    if (isRefreshing) {
      // Queue this request until the refresh resolves
      return new Promise((resolve, reject) => {
        refreshQueue.push({ resolve, reject });
      }).then(newToken => {
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${newToken}`;
        return adminApi(original);
      }).catch(e => Promise.reject(e));
    }

    original._retry = true;
    isRefreshing = true;

    try {
      const res = await axios.post(
        `${BASE}/auth/refresh`,
        {},
        { withCredentials: true }
      );

      // Only store token in localStorage outside HTTPS production; production relies on HttpOnly cookie
      const newToken = res.data?.accessToken;
      if (newToken && !isCookieOnlyEnv()) {
        localStorage.setItem('admin_token', newToken);
      }

      processQueue(null, newToken);

      // Retry original request with new token when using Bearer mode
      if (newToken && !isCookieOnlyEnv()) {
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${newToken}`;
      }
      return adminApi(original);
    } catch (refreshErr) {
      processQueue(refreshErr);
      // Refresh truly failed — session expired, force re-login
      localStorage.removeItem('admin_authed');
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
      // Use replace so the user can't go "back" to the broken state
      if (window.location.pathname !== '/admin/login') {
        window.location.replace('/admin/login');
      }
      return Promise.reject(refreshErr);
    } finally {
      isRefreshing = false;
    }
  }
);

export default adminApi;
