import * as SecureStore from 'expo-secure-store';

// Umiko sunucusu (Railway). Geliştirirken başka bir sunucu için EXPO_PUBLIC_API_URL verilebilir.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://umiko-production.up.railway.app').replace(/\/$/, '');

const K_TOKEN = 'umiko.token';
const K_EMAIL = 'umiko.email';

export interface Session { token: string; email: string }

/** Oturum telefonun şifreli anahtar deposunda (iOS Keychain / Android Keystore) saklanır */
export async function loadSession(): Promise<Session | null> {
  const [token, email] = await Promise.all([SecureStore.getItemAsync(K_TOKEN), SecureStore.getItemAsync(K_EMAIL)]);
  return token ? { token, email: email || '' } : null;
}
export async function saveSession(s: Session | null) {
  if (s) await Promise.all([SecureStore.setItemAsync(K_TOKEN, s.token), SecureStore.setItemAsync(K_EMAIL, s.email)]);
  else await Promise.all([SecureStore.deleteItemAsync(K_TOKEN), SecureStore.deleteItemAsync(K_EMAIL)]);
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => { onUnauthorized = fn; };

export async function api<T = Record<string, unknown>>(path: string, body?: object, token?: string, method?: string): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl.signal,
    });
  } catch {
    throw new ApiError(0, 'offline', 'İnternet bağlantısı yok ya da sunucuya ulaşılamadı. Bağlanınca tekrar deneyin.');
  } finally {
    clearTimeout(timer);
  }
  let json: { error?: string; message?: string } = {};
  try { json = await res.json(); } catch {}
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    throw new ApiError(res.status, json.error || 'error', json.message || `Sunucu hatası (${res.status}). Biraz sonra tekrar deneyin.`);
  }
  return json as T;
}

export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
