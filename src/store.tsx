import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Col, Data, EMPTY, Settings } from './types';
import { reschedule } from './notify';

// Tüm veriler yalnızca bu telefonda saklanır; hiçbir sunucuya gönderilmez.
const K_DATA = 'bebek.data.v1';
const K_PREFS = 'bebek.prefs.v1';

interface Prefs { myName?: string }

interface Store {
  data: Data;
  ready: boolean;
  prefs: Prefs;
  put: (col: Col, id: string, obj: object) => Promise<void>;
  del: (col: Col, id: string) => Promise<void>;
  saveSettings: (s: Settings) => Promise<void>;
  setMyName: (n: string) => void;
  exportJson: () => string;
  importJson: (json: string) => void;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY);
  const [prefs, setPrefs] = useState<Prefs>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [d, p] = await Promise.all([AsyncStorage.getItem(K_DATA), AsyncStorage.getItem(K_PREFS)]);
        if (d) setData({ ...EMPTY, ...JSON.parse(d) });
        if (p) setPrefs(JSON.parse(p));
      } catch {}
      setReady(true);
    })();
  }, []);

  // her değişiklikte kaydet + bildirimleri yeniden planla
  useEffect(() => {
    if (!ready) return;
    const h = setTimeout(() => {
      AsyncStorage.setItem(K_DATA, JSON.stringify(data)).catch(() => {});
      reschedule(data).catch(() => {});
    }, 1200);
    return () => clearTimeout(h);
  }, [data, ready]);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(K_PREFS, JSON.stringify(prefs)).catch(() => {});
  }, [prefs, ready]);

  const put = useCallback(async (col: Col, id: string, obj: object) => {
    const rec = clean({ ...obj, id });
    setData(d => ({ ...d, [col]: [rec, ...(d[col] as { id: string }[]).filter(x => x.id !== id)] }));
  }, []);

  const del = useCallback(async (col: Col, id: string) => {
    setData(d => ({ ...d, [col]: (d[col] as { id: string }[]).filter(x => x.id !== id) }));
  }, []);

  const saveSettings = useCallback(async (s: Settings) => setData(d => ({ ...d, settings: clean(s) })), []);
  const setMyName = useCallback((n: string) => setPrefs(p => ({ ...p, myName: n })), []);

  const exportJson = useCallback(() => JSON.stringify({ app: 'bebek-takip', v: 1, data }), [data]);
  const importJson = useCallback((json: string) => {
    const o = JSON.parse(json);
    if (o?.app !== 'bebek-takip' || !o.data) throw new Error('Bu bir Bebek Takip yedeği değil.');
    setData({ ...EMPTY, ...o.data });
  }, []);

  return (
    <Ctx.Provider value={{ data, ready, prefs, put, del, saveSettings, setMyName, exportJson, importJson }}>
      {children}
    </Ctx.Provider>
  );
}
