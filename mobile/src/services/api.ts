import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import type { Session } from '../types';

export const API_ORIGIN = process.env.EXPO_PUBLIC_API_URL || 'https://groupchatapp-production-052de5eb.up.railway.app';
if (!/^https:\/\/[^/]+$/.test(API_ORIGIN) && !(__DEV__ && /^http:\/\/(localhost|10\.0\.2\.2|127\.0\.0\.1)(:\d+)?$/.test(API_ORIGIN))) {
  throw new Error('Configure a secure API origin.');
}
const KEY = 'commons.refresh.v1';
const native = axios.create({ baseURL: API_ORIGIN + '/api', timeout: 15000, headers: { 'X-Client-Platform': 'mobile' } });
export const api = axios.create({ baseURL: API_ORIGIN + '/api', timeout: 15000 });
let current: Session | null = null;
let refreshing: Promise<Session> | null = null;
let revision = 0;
let notify: (session: Session | null) => void = () => {};
export function onSessionChange(listener: typeof notify) { notify = listener; return () => { if (notify === listener) notify = () => {}; }; }
export function sessionNow() { return current; }
async function save(session: Session, expected: number) {
  if (revision !== expected) throw new Error('Session changed.');
  await SecureStore.setItemAsync(KEY, session.refresh);
  if (revision !== expected) { await SecureStore.deleteItemAsync(KEY); throw new Error('Session changed.'); }
  current = session; notify(session); return session;
}
export async function clearSession() {
  revision++; current = null; notify(null);
  await SecureStore.deleteItemAsync(KEY);
}
export async function login(login: string, password: string) {
  const expected = ++revision;
  const { data } = await native.post<Session>('/mobile/auth/login', { login, password });
  return save(data, expected);
}
export function refreshSession(): Promise<Session> {
  if (refreshing) return refreshing;
  const expected = revision;
  refreshing = (async () => {
    const refresh = current?.refresh || await SecureStore.getItemAsync(KEY);
    if (!refresh) throw new Error('Sign in required.');
    try {
      const { data } = await native.post<Session>('/mobile/auth/refresh', { refresh });
      return await save(data, expected);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401 && revision === expected) await clearSession();
      throw err;
    }
  })().finally(() => { refreshing = null; });
  return refreshing;
}
export async function logout() {
  if (refreshing) { try { await refreshing; } catch { /* Already signed out. */ } }
  if (current) {
    try { await api.delete('/mobile/device'); } catch { /* Logout still revokes the session. */ }
    const refresh=current?.refresh;
    if(refresh) try { await native.post('/mobile/auth/logout', { refresh }); } catch { /* Local credentials are still removed. */ }
  }
  await clearSession();
}
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (current) config.headers.Authorization = 'Bearer ' + current.accessToken;
  return config;
});
type RetryConfig = InternalAxiosRequestConfig & { retried?: boolean };
api.interceptors.response.use(r => r, async (err: AxiosError) => {
  const config = err.config as RetryConfig | undefined;
  if (err.response?.status === 401 && config && !config.retried && current) {
    config.retried = true;
    const session = await refreshSession();
    config.headers.Authorization = 'Bearer ' + session.accessToken;
    return api(config);
  }
  throw err;
});
export function errorText(err: unknown, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError(err)) return err.response?.data?.error?.message || (err.response ? fallback : 'Unable to connect. Check your connection.');
  return fallback;
}
