import axios from 'axios';

// Set VITE_API_URL at build time (e.g. https://campusmatrix-api.onrender.com/api/v1).
// Falls back to the local backend during development.
const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1').replace(/\/+$/, '');

// Origin of the backend (used for uploaded files: /uploads/<file>)
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/i, '');

export const getServerFileUrl = (fileUrl) => {
  if (!fileUrl) return '';
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const normalized = String(fileUrl).replace(/\\/g, '/');
  const pathPart = normalized.startsWith('/') ? normalized : `/${normalized}`;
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

export default api;
