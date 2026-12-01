import { NativeModules } from 'react-native';
import { getExpoGoProjectConfig } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

function hostFromUrl(url) {
  const match = String(url || '').match(/(?:https?|exp):\/\/([^:/]+)/);
  return match ? match[1] : '';
}

function devHost() {
  const fromBundle = hostFromUrl(NativeModules?.SourceCode?.scriptURL);
  if (fromBundle) {
    return fromBundle;
  }
  const project = getExpoGoProjectConfig();
  const debuggerHost = project?.debuggerHost || '';
  const host = debuggerHost.split(':')[0];
  return host || hostFromUrl(project?.logUrl);
}

function apiBaseUrl() {
  const configured = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
  const host = devHost();
  if (!configured || !host || host === 'localhost' || host === '127.0.0.1') {
    return configured;
  }
  // A phone cannot reach 127.0.0.1 on this computer. Use the same host Metro uses.
  return configured
    .replace('://127.0.0.1', `://${host}`)
    .replace('://localhost', `://${host}`);
}

const API_URL = apiBaseUrl();
const STORAGE_KEY = 'electricity-management.session';

let memorySession = null;

function browserStorage() {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  return localStorage;
}

function parseSession(raw) {
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function readSession() {
  return memorySession;
}

export async function loadSession() {
  const store = browserStorage();
  if (store) {
    const session = parseSession(store.getItem(STORAGE_KEY));
    if (!session) {
      store.removeItem(STORAGE_KEY);
    }
    memorySession = session;
    return session;
  }
  const session = parseSession(await AsyncStorage.getItem(STORAGE_KEY));
  if (!session) {
    await AsyncStorage.removeItem(STORAGE_KEY);
  }
  memorySession = session;
  return session;
}

export async function writeSession(session) {
  memorySession = session;
  const store = browserStorage();
  if (store) {
    if (session) {
      store.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      store.removeItem(STORAGE_KEY);
    }
    return;
  }
  if (session) {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } else {
    await AsyncStorage.removeItem(STORAGE_KEY);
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
  config.baseURL = apiBaseUrl();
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
      const target = error.config?.baseURL || API_URL || 'the API';
      const failure = new Error(`Cannot reach the server at ${target}.`);
      failure.status = 0;
      return Promise.reject(failure);
    }
    const failure = new Error(errorMessage(error.response.data, error.response.status));
    failure.status = error.response.status;
    return Promise.reject(failure);
  }
);

export default api;
