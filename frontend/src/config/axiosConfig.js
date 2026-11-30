import axios from 'axios';

const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
const STORAGE_KEY = 'electricity-management.session';

let memorySession = null;

function browserStorage() {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  return localStorage;
}

export function readSession() {
  const store = browserStorage();
  if (!store) {
    return memorySession;
  }
  const raw = store.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    store.removeItem(STORAGE_KEY);
    return null;
  }
}

export function writeSession(session) {
  memorySession = session;
  const store = browserStorage();
  if (!store) {
    return;
  }
  if (session) {
    store.setItem(STORAGE_KEY, JSON.stringify(session));
  } else {
    store.removeItem(STORAGE_KEY);
  }
}

function errorMessage(body, status) {
  const detail = body && body.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail[0] && detail[0].msg) {
    return detail[0].msg;
  }
  if (status === 401) {
    return 'Invalid username or password.';
  }
  return 'Request failed.';
}

const api = axios.create({
  baseURL: API_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const session = readSession();
  if (session && session.accessToken) {
    config.headers.Authorization = `Bearer ${session.accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      return Promise.reject(new Error('Cannot reach the server.'));
    }
    return Promise.reject(new Error(errorMessage(error.response.data, error.response.status)));
  }
);

export default api;
