import api, { readSession, writeSession } from '../config/axiosConfig';

export function getSession() {
  return readSession();
}

export function logout() {
  writeSession(null);
}

export async function login(username, password) {
  if (!api.defaults.baseURL) {
    throw new Error('EXPO_PUBLIC_API_URL is not set.');
  }

  const { data } = await api.post('/auth/login', {
    username: username.trim(),
    password,
  });

  const session = {
    accessToken: data.access_token,
    tokenType: data.token_type || 'bearer',
    role: data.role,
    username: data.username,
  };
  writeSession(session);
  return session;
}

export async function createSurveyor({ email, username, password }) {
  const { data } = await api.post('/auth/users', {
    email: email.trim(),
    username: username.trim(),
    password,
    role: 'surveyor',
  });
  return data;
}
