import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Col, Data, EMPTY, Settings } from './types';
import { reschedule } from './notify';
import { api, errText, Session } from './api';

// Kayıtlar hesapta (Umiko sunucusunda) saklanır; telefonda da bir kopyası durur, böylece
// internet yokken de çalışır. Bekleyen değişiklikler bağlantı gelince gönderilir.
const K_CACHE = 'umiko.cache.v3'; // { email, data, seq }
const K_OUT = 'umiko.outbox.v3'; // { email, items }
const K_PREFS = 'bebek.prefs.v1';
const K_LEGACY = 'bebek.data.v1'; // hesapsız eski sürümün verisi
const POLL_MS = 10000;

type RCol = Col | 'settings';
interface OutItem { col: RCol; id: string; data: object | null }
interface Row { col: RCol; id: string; data: object | null; deleted: boolean; seq: number }
interface Prefs { myName?: string }
export interface Family { id: string; code: string; members: number }
export interface SyncState { pending: number; last: number | null; error: string }

interface Store {
  data: Data;
  ready: boolean;
  prefs: Prefs;
  email: string;
  family: Family | null;
  sync: SyncState;
  put: (col: Col, id: string, obj: object) => Promise<void>;
  del: (col: Col, id: string) => Promise<void>;
  saveSettings: (s: Settings) => Promise<void>;
  setMyName: (n: string) => void;
  exportJson: () => string;
  importJson: (json: string) => void;
  syncNow: () => Promise<void>;
  joinFamily: (code: string) => Promise<void>;
  leaveFamily: () => Promise<void>;
  newInviteCode: () => Promise<void>;
  changePassword: (oldPassword: string, password: string) => Promise<void>;
  newRecoveryKey: (password: string) => Promise<string>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
const k = (col: string, id: string) => `${col}/${id}`;
const COLS: Col[] = ['events', 'meds', 'tasks', 'labs'];

/** Bir kaydı veriye uygular (data null = silindi). Olaylar her zaman yeniden eskiye sıralı. */
function apply(d: Data, col: RCol, id: string, data: object | null): Data {
  if (col === 'settings') return { ...d, settings: data ? (data as Settings) : EMPTY.settings };
  const rest = (d[col] as { id: string }[]).filter(x => x.id !== id);
  const list = data ? [{ ...data, id }, ...rest] : rest;
  if (col === 'events') (list as Data['events']).sort((a, b) => b.t - a.t);
  return { ...d, [col]: list };
}

export function StoreProvider({ session, onSignedOut, children }: { session: Session; onSignedOut: () => void; children: React.ReactNode }) {
  const { token, email } = session;
  const [data, setData] = useState<Data>(EMPTY);
  const [prefs, setPrefs] = useState<Prefs>({});
  const [ready, setReady] = useState(false);
  const [family, setFamily] = useState<Family | null>(null);
  const [sync, setSync] = useState<SyncState>({ pending: 0, last: null, error: '' });

  const out = useRef<Record<string, OutItem>>({});
  const seq = useRef(0); // sunucudan alınan son değişiklik sırası
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const alive = useRef(true);

  const saveOut = useCallback(() => {
    setSync(s => ({ ...s, pending: Object.keys(out.current).length }));
    AsyncStorage.setItem(K_OUT, JSON.stringify({ email, items: out.current })).catch(() => {});
  }, [email]);

  /** Bekleyenleri gönder, yenileri al. Aynı anda tek eşitleme çalışır. */
  const syncOnce = useCallback(async (): Promise<void> => {
    if (running.current) { again.current = true; return running.current; }
    running.current = (async () => {
      try {
        do {
          again.current = false;
          const full = seq.current === 0;
          const got: Row[] = [];
          for (;;) {
            const batch = Object.entries(out.current).slice(0, 300);
            const r = await api<{ rows: Row[]; seq: number; more: boolean }>('/api/sync', { since: seq.current, changes: batch.map(([, it]) => it) }, token);
            if (!alive.current) return;
            for (const [key, it] of batch) if (out.current[key] === it) delete out.current[key];
            if (batch.length) saveOut();
            got.push(...r.rows);
            seq.current = r.seq;
            if (!r.more && Object.keys(out.current).length === 0) break;
            if (!r.more && batch.length === 0) break;
          }
          if (got.length || full) {
            setData(d => {
              let n = full ? clean(EMPTY) : d;
              for (const r of got) if (!out.current[k(r.col, r.id)]) n = apply(n, r.col, r.id, r.deleted ? null : r.data);
              if (full) for (const it of Object.values(out.current)) n = apply(n, it.col, it.id, it.data);
              return n;
            });
          }
        } while (again.current && alive.current);
        setSync(s => ({ ...s, last: Date.now(), error: '' }));
      } catch (e) {
        if (alive.current) setSync(s => ({ ...s, error: errText(e) }));
      } finally {
        running.current = null;
      }
    })();
    return running.current;
  }, [token, saveOut]);

  const loadFamily = useCallback(async () => {
    try {
      const r = await api<{ family: Family }>('/api/me', undefined, token);
      if (alive.current) setFamily(r.family);
    } catch (e) {
      if (alive.current) setSync(s => ({ ...s, error: errText(e) }));
    }
  }, [token]);

  // Açılış: önce telefondaki kopyayı göster, sonra sunucuyla eşitle
  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const [c, o, p, legacy] = await Promise.all([K_CACHE, K_OUT, K_PREFS, K_LEGACY].map(x => AsyncStorage.getItem(x)));
        if (p) setPrefs(JSON.parse(p));
        const cache = c ? JSON.parse(c) : null;
        const ob = o ? JSON.parse(o) : null;
        if (ob?.email === email) out.current = ob.items || {};
        let d: Data = EMPTY;
        if (cache?.email === email) {
          d = { ...EMPTY, ...cache.data };
          seq.current = Number(cache.seq) || 0;
        }
        // Hesapsız sürümden kalan kayıtlar varsa bu hesaba aktar
        if (legacy) {
          const old: Data = { ...EMPTY, ...JSON.parse(legacy) };
          for (const col of COLS) for (const x of old[col] as { id: string }[]) out.current[k(col, x.id)] = { col, id: x.id, data: x };
          out.current[k('settings', 'settings')] = { col: 'settings', id: 'settings', data: old.settings };
          saveOut();
          await AsyncStorage.removeItem(K_LEGACY);
        }
        for (const it of Object.values(out.current)) d = apply(d, it.col, it.id, it.data);
        setData(d);
        setSync(s => ({ ...s, pending: Object.keys(out.current).length }));
      } catch {}
      setReady(true);
      loadFamily();
      syncOnce();
    })();
    return () => { alive.current = false; };
  }, [email, loadFamily, syncOnce, saveOut]);

  // Uygulama açıkken 10 sn'de bir, öne gelince hemen eşitle
  useEffect(() => {
    let active = AppState.currentState === 'active';
    const sub = AppState.addEventListener('change', s => {
      active = s === 'active';
      if (active) { syncOnce(); loadFamily(); }
    });
    const h = setInterval(() => { if (active) syncOnce(); }, POLL_MS);
    return () => { sub.remove(); clearInterval(h); };
  }, [syncOnce, loadFamily]);

  // her değişiklikte telefona kopyala + bildirimleri yeniden planla
  useEffect(() => {
    if (!ready) return;
    const h = setTimeout(() => {
      AsyncStorage.setItem(K_CACHE, JSON.stringify({ email, data, seq: seq.current })).catch(() => {});
      reschedule(data).catch(() => {});
    }, 1200);
    return () => clearTimeout(h);
  }, [data, ready, email]);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(K_PREFS, JSON.stringify(prefs)).catch(() => {});
  }, [prefs, ready]);

  const enqueue = useCallback((col: RCol, id: string, obj: object | null) => {
    out.current[k(col, id)] = { col, id, data: obj };
    saveOut();
    setData(d => apply(d, col, id, obj));
    syncOnce();
  }, [syncOnce, saveOut]);

  const put = useCallback(async (col: Col, id: string, obj: object) => enqueue(col, id, clean({ ...obj, id })), [enqueue]);
  const del = useCallback(async (col: Col, id: string) => enqueue(col, id, null), [enqueue]);
  const saveSettings = useCallback(async (s: Settings) => enqueue('settings', 'settings', clean(s)), [enqueue]);
  const setMyName = useCallback((n: string) => setPrefs(p => ({ ...p, myName: n })), []);

  const exportJson = useCallback(() => JSON.stringify({ app: 'umiko', v: 1, data }), [data]);
  const importJson = useCallback((json: string) => {
    const o = JSON.parse(json);
    if ((o?.app !== 'umiko' && o?.app !== 'bebek-takip') || !o.data) throw new Error('Bu bir Umiko yedeği değil.');
    const nd: Data = { ...EMPTY, ...o.data };
    for (const col of COLS) {
      const keep = new Set((nd[col] as { id: string }[]).map(x => x.id));
      for (const x of data[col] as { id: string }[]) if (!keep.has(x.id)) out.current[k(col, x.id)] = { col, id: x.id, data: null };
      for (const x of nd[col] as { id: string }[]) out.current[k(col, x.id)] = { col, id: x.id, data: clean(x) };
    }
    out.current[k('settings', 'settings')] = { col: 'settings', id: 'settings', data: clean(nd.settings) };
    saveOut();
    setData(() => { let n = clean(EMPTY); for (const it of Object.values(out.current)) n = apply(n, it.col, it.id, it.data); return n; });
    syncOnce();
  }, [data, syncOnce, saveOut]);

  const syncNow = useCallback(async () => {
    await syncOnce();
    await loadFamily();
  }, [syncOnce, loadFamily]);

  /** Aile değişince: bekleyenleri eski aileye gönder, sonra yeni ailenin kayıtlarını baştan al */
  const switchFamily = useCallback(async (path: string, body: object = {}) => {
    await syncOnce();
    if (Object.keys(out.current).length) throw new Error('Önce internete bağlanın; bekleyen kayıtlar gönderilemedi.');
    const r = await api<{ family: Family }>(path, body, token);
    setFamily(r.family);
    seq.current = 0;
    await syncOnce();
  }, [syncOnce, token]);

  const joinFamily = useCallback((code: string) => switchFamily('/api/family/join', { code }), [switchFamily]);
  const leaveFamily = useCallback(() => switchFamily('/api/family/leave'), [switchFamily]);
  const newInviteCode = useCallback(async () => {
    setFamily((await api<{ family: Family }>('/api/family/code', {}, token)).family);
  }, [token]);

  const changePassword = useCallback(async (oldPassword: string, password: string) => {
    await api('/api/password', { oldPassword, password }, token);
  }, [token]);
  const newRecoveryKey = useCallback(async (password: string) => (await api<{ recoveryKey: string }>('/api/recovery-key', { password }, token)).recoveryKey, [token]);

  const wipeLocal = useCallback(async () => {
    alive.current = false;
    out.current = {};
    await AsyncStorage.multiRemove([K_CACHE, K_OUT]).catch(() => {});
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    onSignedOut();
  }, [onSignedOut]);

  const signOut = useCallback(async () => {
    await syncOnce();
    if (Object.keys(out.current).length) throw new Error('Gönderilmemiş kayıtlar var. Önce internete bağlanın, yoksa bu kayıtlar kaybolur.');
    await api('/api/logout', {}, token).catch(() => {});
    await wipeLocal();
  }, [syncOnce, token, wipeLocal]);

  const deleteAccount = useCallback(async (password: string) => {
    await api('/api/account/delete', { password }, token);
    await wipeLocal();
  }, [token, wipeLocal]);

  return (
    <Ctx.Provider value={{ data, ready, prefs, email, family, sync, put, del, saveSettings, setMyName, exportJson, importJson, syncNow, joinFamily, leaveFamily, newInviteCode, changePassword, newRecoveryKey, signOut, deleteAccount }}>
      {children}
    </Ctx.Provider>
  );
}
