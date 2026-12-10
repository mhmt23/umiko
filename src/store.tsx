import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import type { RealtimeChannel, User } from '@supabase/supabase-js';
import { Col, Data, EMPTY, Settings } from './types';
import { reschedule } from './notify';
import { sb, trErr } from './supabase';

// Kayıtlar hesapta (bulutta) saklanır; telefonda da bir kopyası durur, böylece
// internet yokken de çalışır. Bekleyen değişiklikler bağlantı gelince gönderilir.
const K_CACHE = 'umiko.cache.v2'; // { uid, data, last }
const K_OUT = 'umiko.outbox.v2'; // { uid, items }
const K_PREFS = 'bebek.prefs.v1';
const K_LEGACY = 'bebek.data.v1'; // hesapsız eski sürümün verisi

type RCol = Col | 'settings';
interface OutItem { col: RCol; id: string; data: object | null }
interface Row { col: RCol; id: string; data: object | null; deleted: boolean; updated_at: string }
interface Prefs { myName?: string }
export interface Family { id: string; code: string; members: number }
export interface SyncState { pending: number; last: number | null; error: string; online: boolean }

interface Store {
  data: Data;
  ready: boolean;
  prefs: Prefs;
  user: User;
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
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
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

type FamRow = { fam: string; code: string; member_count: number };
const toFamily = (r: FamRow[] | null): Family | null => (r && r[0] ? { id: r[0].fam, code: r[0].code, members: r[0].member_count } : null);

export function StoreProvider({ user, children }: { user: User; children: React.ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY);
  const [prefs, setPrefs] = useState<Prefs>({});
  const [ready, setReady] = useState(false);
  const [family, setFamily] = useState<Family | null>(null);
  const [sync, setSync] = useState<SyncState>({ pending: 0, last: null, error: '', online: false });

  const out = useRef<Record<string, OutItem>>({});
  const last = useRef<string | null>(null); // sunucudan alınan en yeni kaydın saati
  const fam = useRef<string | null>(null);
  const chan = useRef<RealtimeChannel | null>(null);
  const flushing = useRef<Promise<void> | null>(null);
  const alive = useRef(true);

  const saveOut = useCallback(() => {
    setSync(s => ({ ...s, pending: Object.keys(out.current).length }));
    AsyncStorage.setItem(K_OUT, JSON.stringify({ uid: user.id, items: out.current })).catch(() => {});
  }, [user.id]);

  // Bekleyen değişiklikleri sunucuya gönder
  const flush = useCallback(async () => {
    if (flushing.current) return flushing.current;
    flushing.current = (async () => {
      try {
        while (fam.current && alive.current) {
          const batch = Object.entries(out.current).slice(0, 300);
          if (!batch.length) break;
          const rows = batch.map(([, it]) => ({ family_id: fam.current, col: it.col, id: it.id, data: it.data, deleted: it.data === null }));
          const { error } = await sb.from('records').upsert(rows, { onConflict: 'family_id,col,id' });
          if (error) throw error;
          for (const [key, it] of batch) if (out.current[key] === it) delete out.current[key];
          saveOut();
        }
        setSync(s => ({ ...s, error: '', online: true }));
      } catch (e) {
        setSync(s => ({ ...s, error: trErr(e), online: false }));
      } finally {
        flushing.current = null;
      }
    })();
    return flushing.current;
  }, [saveOut]);

  // Sunucudaki değişiklikleri al
  const pull = useCallback(async () => {
    const f = fam.current;
    if (!f) return;
    try {
      const full = last.current === null;
      // aynı anda yazılan kayıtları kaçırmamak için 2 dk geriden başla (tekrar uygulamak zararsız)
      const since = full ? null : new Date(Date.parse(last.current!) - 120000).toISOString();
      const rows: Row[] = [];
      for (let from = 0; ; from += 1000) {
        let q = sb.from('records').select('col,id,data,deleted,updated_at').eq('family_id', f);
        if (since) q = q.gt('updated_at', since);
        const { data: page, error } = await q.order('updated_at').range(from, from + 999);
        if (error) throw error;
        rows.push(...(page as Row[]));
        if (page.length < 1000) break;
      }
      if (!alive.current || fam.current !== f) return;
      setData(d => {
        let n = full ? clean(EMPTY) : d;
        for (const r of rows) if (!out.current[k(r.col, r.id)]) n = apply(n, r.col, r.id, r.deleted ? null : r.data);
        if (full) for (const it of Object.values(out.current)) n = apply(n, it.col, it.id, it.data);
        return n;
      });
      for (const r of rows) if (!last.current || r.updated_at > last.current) last.current = r.updated_at;
      setSync(s => ({ ...s, last: Date.now(), error: '', online: true }));
    } catch (e) {
      setSync(s => ({ ...s, error: trErr(e), online: false }));
    }
  }, []);

  // Diğer telefonlardaki değişiklikleri anında dinle
  const subscribe = useCallback((f: string) => {
    if (chan.current) sb.removeChannel(chan.current);
    chan.current = sb
      .channel(`records-${f}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `family_id=eq.${f}` }, p => {
        const r = p.new as Row;
        if (!r || !r.col || fam.current !== f || out.current[k(r.col, r.id)]) return;
        setData(d => apply(d, r.col, r.id, r.deleted ? null : r.data));
      })
      .subscribe();
  }, []);

  const adoptFamily = useCallback(async (f: Family | null, reset: boolean) => {
    if (!f) return;
    setFamily(f);
    if (reset || fam.current !== f.id) last.current = null;
    fam.current = f.id;
    subscribe(f.id);
    await flush();
    await pull();
  }, [flush, pull, subscribe]);

  const connect = useCallback(async () => {
    try {
      const { data: r, error } = await sb.rpc('ensure_family');
      if (error) throw error;
      await adoptFamily(toFamily(r as FamRow[]), false);
    } catch (e) {
      setSync(s => ({ ...s, error: trErr(e), online: false }));
    }
  }, [adoptFamily]);

  // Açılış: önce telefondaki kopyayı göster, sonra sunucuya bağlan
  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const [c, o, p, legacy] = await Promise.all([K_CACHE, K_OUT, K_PREFS, K_LEGACY].map(x => AsyncStorage.getItem(x)));
        if (p) setPrefs(JSON.parse(p));
        const cache = c ? JSON.parse(c) : null;
        const ob = o ? JSON.parse(o) : null;
        if (ob?.uid === user.id) out.current = ob.items || {};
        if (cache?.uid === user.id) {
          setData({ ...EMPTY, ...cache.data });
          last.current = cache.last ?? null;
        }
        // Hesapsız sürümden kalan kayıtlar varsa bu hesaba aktar
        if (legacy) {
          const old: Data = { ...EMPTY, ...JSON.parse(legacy) };
          for (const col of COLS) for (const x of old[col] as { id: string }[]) out.current[k(col, x.id)] = { col, id: x.id, data: x };
          out.current[k('settings', 'settings')] = { col: 'settings', id: 'settings', data: old.settings };
          setData(d => { let n = d; for (const it of Object.values(out.current)) n = apply(n, it.col, it.id, it.data); return n; });
          saveOut();
          await AsyncStorage.removeItem(K_LEGACY);
        }
        setSync(s => ({ ...s, pending: Object.keys(out.current).length }));
      } catch {}
      setReady(true);
      connect();
    })();
    return () => {
      alive.current = false;
      if (chan.current) sb.removeChannel(chan.current);
      chan.current = null;
    };
  }, [user.id, connect, saveOut]);

  // Uygulama öne gelince ve bekleyen varken yarım dakikada bir eşitle
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s !== 'active') return;
      if (fam.current) flush().then(pull); else connect();
    });
    const h = setInterval(() => {
      if (!fam.current) connect();
      else if (Object.keys(out.current).length) flush();
    }, 30000);
    return () => { sub.remove(); clearInterval(h); };
  }, [connect, flush, pull]);

  // her değişiklikte telefona kopyala + bildirimleri yeniden planla
  useEffect(() => {
    if (!ready) return;
    const h = setTimeout(() => {
      AsyncStorage.setItem(K_CACHE, JSON.stringify({ uid: user.id, data, last: last.current })).catch(() => {});
      reschedule(data).catch(() => {});
    }, 1200);
    return () => clearTimeout(h);
  }, [data, ready, user.id]);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(K_PREFS, JSON.stringify(prefs)).catch(() => {});
  }, [prefs, ready]);

  const enqueue = useCallback((col: RCol, id: string, obj: object | null) => {
    out.current[k(col, id)] = { col, id, data: obj };
    saveOut();
    setData(d => apply(d, col, id, obj));
    flush();
  }, [flush, saveOut]);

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
    flush();
  }, [data, flush, saveOut]);

  const syncNow = useCallback(async () => {
    if (!fam.current) return connect();
    await flush();
    await pull();
  }, [connect, flush, pull]);

  const rpcFamily = useCallback(async (fn: string, args?: object) => {
    await flush();
    if (Object.keys(out.current).length) throw new Error('Önce internete bağlanın; bekleyen kayıtlar gönderilemedi.');
    const { data: r, error } = await sb.rpc(fn, args);
    if (error) throw new Error(trErr(error));
    return toFamily(r as FamRow[]);
  }, [flush]);

  const joinFamily = useCallback(async (code: string) => { await adoptFamily(await rpcFamily('join_family', { p_code: code }), true); }, [rpcFamily, adoptFamily]);
  const leaveFamily = useCallback(async () => { await adoptFamily(await rpcFamily('leave_family'), true); }, [rpcFamily, adoptFamily]);
  const newInviteCode = useCallback(async () => { setFamily(await rpcFamily('new_invite_code')); }, [rpcFamily]);

  const wipeLocal = useCallback(async () => {
    alive.current = false;
    out.current = {};
    await AsyncStorage.multiRemove([K_CACHE, K_OUT]).catch(() => {});
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  }, []);

  const signOut = useCallback(async () => {
    await flush();
    if (Object.keys(out.current).length) throw new Error('Gönderilmemiş kayıtlar var. Önce internete bağlanın, yoksa bu kayıtlar kaybolur.');
    await wipeLocal();
    await sb.auth.signOut({ scope: 'local' });
  }, [flush, wipeLocal]);

  const deleteAccount = useCallback(async () => {
    const { error } = await sb.rpc('delete_account');
    if (error) throw new Error(trErr(error));
    await wipeLocal();
    await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  }, [wipeLocal]);

  return (
    <Ctx.Provider value={{ data, ready, prefs, user, family, sync, put, del, saveSettings, setMyName, exportJson, importJson, syncNow, joinFamily, leaveFamily, newInviteCode, signOut, deleteAccount }}>
      {children}
    </Ctx.Provider>
  );
}
