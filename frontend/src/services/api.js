import axios from 'axios';

// In development the API normally runs on http://localhost:8080. In a deployed
// build set VITE_API_URL (for example https://api.campusmatrix.app/api/v1) so the
// frontend never hard-codes a machine-specific address.
const normalizeBase = (value) => {
  if (!value) return '';
  return value.replace(/\/+$/, '');
};

const configuredBase = normalizeBase(import.meta.env.VITE_API_URL);
const isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
// Local dev talks to the Express server on port 8080; a deployed frontend is
// expected to sit behind a reverse proxy that exposes the API on /api/v1.
const fallbackBase = isLocalHost
  ? `${window.location.protocol}//${window.location.hostname}:8080/api/v1`
  : `${window.location.origin}/api/v1`;

const API_BASE_URL = configuredBase || fallbackBase;

// Origin of the backend (used for uploaded files: /uploads/<file>)
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/i, '');

export const getServerFileUrl = (fileUrl) => {
  if (!fileUrl) return '';
  const raw = String(fileUrl).trim();
  if (/^https?:\/\//i.test(raw)) return raw;

  const normalized = raw.replace(/\\/g, '/');
  // Map absolute filesystem paths to the served /uploads route.
  const uploadsMatch = normalized.match(/(?:^|\/)uploads\/(.+)$/i);
  const pathPart = uploadsMatch
    ? `/uploads/${uploadsMatch[1]}`
    : `/${normalized.replace(/^\/+/, '')}`;

  return `${API_ORIGIN}${encodeURI(pathPart)}`;
};

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

const clearAuthSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('role');
  localStorage.removeItem('cm_user_cache');
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('role');
  sessionStorage.removeItem('cm_user_cache');
  // Let AuthContext drop the in-memory user so ProtectedRoute redirects to login.
  window.dispatchEvent(new Event('cm:auth-expired'));
};

// Surface expired sessions consistently: a 401 on an authenticated request
// clears the stale token so the router can send the user back to login.
// Suspended/pending-admin accounts receive 403 from the API, so those messages
// are treated the same way instead of leaving the SPA stuck in a broken state.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const hadToken = Boolean(localStorage.getItem('token') || sessionStorage.getItem('token'));
    const isAuthEndpoint = /\/auth\/(login|register|forgot-password|reset-password)/.test(
      error.config?.url || ''
    );
    const message = String(error.response?.data?.message || '');
    const isRevokedAccount =
      status === 403 &&
      /suspended|pending super admin approval|request was rejected/i.test(message);

    if (hadToken && !isAuthEndpoint && (status === 401 || isRevokedAccount)) {
      clearAuthSession();
    }
    return Promise.reject(error);
  }
);

export default api;
