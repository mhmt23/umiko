import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// .env içindeki değerler (bkz. KURULUM.md). Bu anahtar herkese açık olabilir;
// verileri koruyan, veritabanındaki satır güvenlik kurallarıdır (supabase/schema.sql).
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const configured = Boolean(url && key);

export const sb: SupabaseClient = configured
  ? createClient(url!, key!, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    })
  : (null as unknown as SupabaseClient);

if (configured) {
  AppState.addEventListener('change', s => {
    if (s === 'active') sb.auth.startAutoRefresh();
    else sb.auth.stopAutoRefresh();
  });
}

/** Sunucu hatalarını Türkçe, anlaşılır cümleye çevirir */
export function trErr(e: unknown): string {
  const o = (e ?? {}) as { code?: string; message?: string };
  const code = o.code || '';
  const msg = o.message || String(e);
  const map: Record<string, string> = {
    invalid_credentials: 'E-posta veya şifre yanlış.',
    user_already_exists: 'Bu e-postayla zaten bir hesap var. Giriş yapın.',
    email_exists: 'Bu e-postayla zaten bir hesap var. Giriş yapın.',
    email_not_confirmed: 'E-posta adresi henüz doğrulanmadı.',
    otp_expired: 'Kod yanlış ya da süresi dolmuş. Yeni kod isteyin.',
    weak_password: 'Şifre çok zayıf. En az 8 karakter, harf ve rakam kullanın.',
    same_password: 'Yeni şifre eskisiyle aynı olamaz.',
    over_email_send_rate_limit: 'Çok sık e-posta istendi. Birkaç dakika sonra tekrar deneyin.',
    over_request_rate_limit: 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.',
    validation_failed: 'E-posta adresini kontrol edin.',
  };
  if (map[code]) return map[code];
  if (/invalid_code/.test(msg)) return 'Bu davet kodu bulunamadı. Kodu kontrol edin.';
  if (/family_full/.test(msg)) return 'Bu aile en fazla 10 kişi olabilir.';
  if (/Invalid login credentials/i.test(msg)) return map.invalid_credentials;
  if (/Network request failed|Failed to fetch|fetch failed/i.test(msg)) return 'İnternet bağlantısı yok. Bağlanınca tekrar deneyin.';
  if (/Email not confirmed/i.test(msg)) return map.email_not_confirmed;
  if (/expired|invalid.*token/i.test(msg)) return map.otp_expired;
  return msg;
}
