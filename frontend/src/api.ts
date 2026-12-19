import axios from 'axios';

export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('arpiva_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

async function performSingleFlightRefresh(): Promise<string> {
  if (!refreshPromise) {
    const refresh = localStorage.getItem('arpiva_refresh_token');
    if (!refresh) {
      return Promise.reject(new Error('Missing refresh token'));
    }
    refreshPromise = axios
      .post(`${API_BASE}/auth/refresh`, { refreshToken: refresh })
      .then((r) => {
        localStorage.setItem('arpiva_access_token', r.data.accessToken);
        localStorage.setItem('arpiva_refresh_token', r.data.refreshToken);
        return r.data.accessToken as string;
      })
      .catch((err) => {
        localStorage.removeItem('arpiva_access_token');
        localStorage.removeItem('arpiva_refresh_token');
        throw err;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && original && !original._retry && !String(original.url || '').includes('/auth/')) {
      original._retry = true;
      try {
        const nextAccessToken = await performSingleFlightRefresh();
        original.headers.Authorization = `Bearer ${nextAccessToken}`;
        return api(original);
      } catch {
        // Refresh failed or revoked; propagate original 401
      }
    }
    return Promise.reject(err);
  },
);
