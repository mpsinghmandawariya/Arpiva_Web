import axios from 'axios';

export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export interface ParsedApiError {
  message: string;
  fieldErrors: Record<string, string>;
}

export function extractApiError(err: any, fallback = 'Something went wrong. Please check your inputs and try again.'): ParsedApiError {
  const data = err?.response?.data;
  if (!err?.response) {
    return {
      message: 'Unable to reach ARPIVA server. Please check your connection and try again.',
      fieldErrors: {},
    };
  }
  const fieldErrors: Record<string, string> = {};
  if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
    for (const [k, v] of Object.entries(data.fieldErrors)) {
      if (typeof v === 'string' && v.trim()) {
        fieldErrors[k] = v;
      }
    }
  }
  if (Array.isArray(data?.issues)) {
    for (const issue of data.issues) {
      if (issue?.field && issue?.message && !fieldErrors[issue.field]) {
        fieldErrors[issue.field] = String(issue.message);
      }
    }
  }
  const message =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message.trim()
      : fallback;
  return { message, fieldErrors };
}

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
