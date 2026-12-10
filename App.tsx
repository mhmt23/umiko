import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Session } from '@supabase/supabase-js';
import { StoreProvider, useStore } from './src/store';
import { configured, sb } from './src/supabase';
import Login from './src/screens/Login';
import { alerts, babyDays } from './src/logic';
import { setupNotifications } from './src/notify';
import { P, useT } from './src/ui';
import Today from './src/screens/Today';
import Meds from './src/screens/Meds';
import Health from './src/screens/Health';
import Tasks from './src/screens/Tasks';
import Settings from './src/screens/Settings';

const TABS = [
  { k: 'bugun', n: 'Bugün', C: Today },
  { k: 'ilac', n: 'İlaçlar', C: Meds },
  { k: 'saglik', n: 'Sağlık', C: Health },
  { k: 'evrak', n: 'Evrak', C: Tasks },
  { k: 'ayar', n: 'Ayarlar', C: Settings },
] as const;

function Shell() {
  const t = useT();
  const ins = useSafeAreaInsets();
  const { data, ready } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]['k']>('bugun');
  useEffect(() => { setupNotifications().catch(() => {}); }, []);
  // dakikada bir yeniden çiz (geçen süreler, uyarılar)
  const [, tick] = useState(0);
  useEffect(() => { const h = setInterval(() => tick(x => x + 1), 60000); return () => clearInterval(h); }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}><ActivityIndicator color={t.rose2} /></View>;
  const days = babyDays(data);
  const reds = alerts(data).filter(a => a.level === 'red').length;
  const Cur = TABS.find(x => x.k === tab)!.C;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style="auto" />
      <View style={{ backgroundColor: t.rose, paddingTop: ins.top + 10, paddingBottom: 12, paddingHorizontal: 16 }}>
        <Text style={{ fontSize: 28, fontWeight: '800', color: t.ink }}>{data.settings.name || 'Umiko'}</Text>
        <Text style={{ color: t.mute, fontSize: 15 }}>
          {days !== null ? `${days + 1}. gün${days >= 7 ? ` · ${Math.floor(days / 7)} hafta ${days % 7} gün` : ''}` : 'Doğum tarihini Ayarlar’dan girin'}        </Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Cur />
      </ScrollView>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.line, backgroundColor: t.bg, paddingBottom: ins.bottom }}>
        {TABS.map(x => (
          <Pressable key={x.k} onPress={() => setTab(x.k)} accessibilityRole="tab" accessibilityState={{ selected: tab === x.k }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderTopWidth: 3, borderColor: tab === x.k ? t.rose2 : 'transparent' }}>
            <Text style={{ color: tab === x.k ? t.ink : t.mute, fontWeight: '700', fontSize: 13 }}>{x.n}{x.k === 'bugun' && reds ? ` (${reds})` : ''}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Gate() {
  const t = useT();
  const [session, setSession] = useState<Session | null | undefined>(configured ? undefined : null);
  useEffect(() => {
    if (!configured) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session)).catch(() => setSession(null));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!configured) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center', padding: 24 }}>
        <P bold>Sunucu ayarlanmadı</P>
        <P mute>.env dosyasına EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_KEY girilmeli (KURULUM.md).</P>
      </View>
    );
  }
  if (session === undefined) return <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}><ActivityIndicator color={t.rose2} /></View>;
  if (!session) return <><StatusBar style="auto" /><Login /></>;
  return (
    <StoreProvider key={session.user.id} user={session.user}>
      <Shell />
    </StoreProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Gate />
    </SafeAreaProvider>
  );
}
