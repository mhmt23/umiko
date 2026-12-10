import React, { useEffect, useState } from 'react';
import { Alert, Platform, Share, View } from 'react-native';
import { useStore } from '../store';
import { fromTr, hm, trDate, ymd } from '../logic';
import { exactAlarm, pendingCount, setupNotifications, testNotification } from '../notify';
import { Btn, Card, Field, H2, P, Row } from '../ui';

// Ortak ayarlar başka telefondan değişince form yeniden kurulur
export default function Settings() {
  const { data } = useStore();
  const s = data.settings;
  return <SettingsForm key={`${s.name}|${s.birth}|${s.weight}|${s.feedH}`} />;
}

function SettingsForm() {
  const st = useStore();
  const { data, saveSettings, prefs } = st;
  const [f, setF] = useState(() => {
    const b = data.settings.birth;
    return { name: data.settings.name || '', bd: b ? trDate(ymd(new Date(b))) : '', bt: b ? hm(b) : '', weight: data.settings.weight || '', feedH: String(data.settings.feedH || 3) };
  });
  const [me, setMe] = useState(prefs.myName || '');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState<number | null>(null);

  useEffect(() => { pendingCount().then(setPending).catch(() => {}); }, [data]);

  const set = (k: keyof typeof f) => (x: string) => setF(o => ({ ...o, [k]: x }));
  const save = async () => {
    let birth: number | null = null;
    if (f.bd.trim()) {
      const d = fromTr(f.bd); const tm = (f.bt || '12:00').match(/^(\d{1,2})[:.](\d{2})$/);
      if (!d || !tm) { setMsg('Doğum tarihi GG.AA.YYYY, saat SS:DD olmalı'); return; }
      const [y, m, dd] = d.split('-').map(Number);
      birth = new Date(y, m - 1, dd, +tm[1], +tm[2]).getTime();
    }
    try {
      await saveSettings({ name: f.name.trim(), birth, weight: f.weight.trim(), feedH: Number(f.feedH.replace(',', '.')) || 3 });
      st.setMyName(me.trim());
      setMsg('Kaydedildi');
    } catch (e) { setMsg('Kaydedilemedi: ' + (e instanceof Error ? e.message : e)); }
  };

  const restore = () => Alert.alert('Yedeği geri yükle', 'Bu telefondaki tüm kayıtların yerini yedektekiler alacak. Devam edilsin mi?', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Geri yükle', style: 'destructive', onPress: () => { try { st.importJson(code); setCode(''); setMsg('Yedek yüklendi'); } catch (e) { Alert.alert('Olmadı', e instanceof Error ? e.message : 'Yedek metni okunamadı.'); } } },
  ]);

  return (
    <View>
      <H2>Bebek</H2>
      <Field label="Bebeğin adı" value={f.name} onChangeText={set('name')} placeholder="Henüz girilmedi" />
      <Row>
        <View style={{ flex: 1 }}><Field label="Doğum tarihi" value={f.bd} onChangeText={set('bd')} placeholder="GG.AA.YYYY" /></View>
        <View style={{ flex: 1 }}><Field label="Saati" value={f.bt} onChangeText={set('bt')} placeholder="SS:DD" /></View>
      </Row>
      <Row>
        <View style={{ flex: 1 }}><Field label="Doğum kilosu (g)" value={f.weight} onChangeText={set('weight')} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Beslenme uyarısı (saat)" value={f.feedH} onChangeText={set('feedH')} keyboardType="decimal-pad" /></View>
      </Row>
      <Field label="Bu telefonu kullanan (kayıtlarda görünür)" value={me} onChangeText={setMe} placeholder="Örn. Baba" />
      <Row style={{ marginTop: 12 }}><Btn kind="pri" title="Kaydet" onPress={save} />{msg ? <P mute>{msg}</P> : null}</Row>

      <H2>Bildirimler</H2>
      <P mute>Bu telefonda {pending ?? '…'} hatırlatma planlı. İlaç saatleri, beslenme, ateş tekrar ölçümü ve evrak tarihleri için bildirim gelir; uygulama kapalıyken de çalışır.</P>
      <Row style={{ marginTop: 8 }}>
        <Btn title="İzin ver" onPress={async () => setMsg((await setupNotifications()) ? 'Bildirim izni var' : 'İzin verilmedi: telefon ayarlarından açın')} />
        <Btn title="Test bildirimi (5 sn)" onPress={() => testNotification().catch(() => {})} />
        {Platform.OS === 'android' ? <Btn title="Tam saatte bildirim" onPress={async () => {
          const r = await exactAlarm(true);
          setMsg(r === null ? 'Bu sürümde desteklenmiyor (Expo Go); bildirimler birkaç dakika oynayabilir' : r ? 'Tam saat izni açık' : 'Ayarlar > Alarmlar ve hatırlatıcılar’dan izin verin');
        }} /> : null}
      </Row>

      <H2>Yedek</H2>
      <Card>
        <P>Kayıtlar yalnızca bu telefonda saklanır, hiçbir sunucuya gönderilmez. Telefon değiştirirken ya da kayıtları eşinizin telefonuna aktarırken yedeği paylaşıp diğer telefonda geri yükleyin.</P>
        <Btn style={{ marginTop: 8 }} kind="pri" title="Yedeği paylaş" onPress={() => Share.share({ message: st.exportJson() }).catch(() => {})} />
        <Field label="Yedek metnini buraya yapıştırın" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} multiline />
        <Btn style={{ marginTop: 8 }} title="Geri yükle" onPress={restore} disabled={!code.trim()} />
      </Card>
      <P mute style={{ fontSize: 13, marginTop: 12 }}>Doğum izni, ödeme ve aşı tarihleri bilgilendirme amaçlıdır; güncel mevzuatı ve takvimi işvereniniz, SGK, e-Devlet ve aile hekiminizle doğrulayın.</P>
      <P mute style={{ fontSize: 13, marginTop: 18 }}>Bu uygulama tıbbi tanı koymaz. Acil durumda 112’yi arayın.</P>
    </View>
  );
}
