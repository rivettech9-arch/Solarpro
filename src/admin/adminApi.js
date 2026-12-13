import axios from 'axios';
import axiosRetry from 'axios-retry';
import { handleMockRequest } from '../mockService';
import { isSupabaseConfigured } from '../supabase';
import { handleSupabaseRequest } from '../supabaseService';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

const adminApi = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
});

if (!API_BASE_URL && isSupabaseConfigured) {
  // Supabase cloud backend mode
  adminApi.defaults.adapter = async (config) => {
    let payload = config.data;
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch {}
    }
    const res = await handleSupabaseRequest(config.method?.toLowerCase(), config.url || '', payload);
    return {
      data: res?.data ?? [],
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  };
} else if (!API_BASE_URL) {
  // Pure standalone frontend mode: direct in-memory & localStorage mock routing
  adminApi.defaults.adapter = async (config) => {
    let payload = config.data;
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch {}
    }
    const mockRes = handleMockRequest(config.method?.toLowerCase(), config.url || '', payload);
    return {
      data: mockRes?.data || [],
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  };
} else {
  // Backend connected mode with automatic retry & fallback
  axiosRetry(adminApi, {
    retries: 2,
    retryDelay: axiosRetry.exponentialDelay,
    retryCondition: (error) => {
      if (!navigator.onLine) return false;
      return axiosRetry.isNetworkError(error) || [502, 503, 504].includes(error.response?.status);
    },
  });

  function readCookie(name) {
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  }

  adminApi.interceptors.request.use((config) => {
    if (['post', 'put', 'patch', 'delete'].includes((config.method || '').toLowerCase())) {
      const csrf = readCookie('csrfToken');
      if (csrf) config.headers['X-CSRF-Token'] = csrf;
    }
    return config;
  });

  adminApi.interceptors.response.use(
    (res) => res,
    (err) => {
      const { config, response } = err;
      if (!response || response.status === 401 || response.status === 404) {
        try {
          let payload = config.data;
          if (typeof payload === 'string') {
            try { payload = JSON.parse(payload); } catch {}
          }
          const mockRes = handleMockRequest(config.method?.toLowerCase(), config.url || '', payload);
          if (mockRes) return Promise.resolve(mockRes);
        } catch (mockErr) {
          console.warn('Admin mock fallback error:', mockErr);
        }
      }
      if (!err.response) {
        err.isNetworkError = true;
        return Promise.reject(err);
      }
      return Promise.reject(err);
    }
  );
}

export default adminApi;
