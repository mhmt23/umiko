import React, { useEffect, useState } from 'react';
import { Alert, Platform, Share, Text, View } from 'react-native';
import { useStore } from '../store';
import { fromTr, hm, trDate, ymd } from '../logic';
import { exactAlarm, pendingCount, setupNotifications, testNotification } from '../notify';
import { Btn, Card, Field, H2, P, Row, useT } from '../ui';
import { RecoveryKeyCard } from './Login';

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

  const restore = () => Alert.alert('Yedeği geri yükle', 'Ailenizin tüm kayıtlarının yerini yedektekiler alacak (diğer telefonlarda da). Devam edilsin mi?', [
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

      <Account />

      <H2>Yedek dosyası</H2>
      <Card>
        <P>Kayıtlar hesabınızda saklanır; telefon değiştirince giriş yapmanız yeterli. İsterseniz ayrıca bir yedek metni alıp saklayabilir, gerektiğinde geri yükleyebilirsiniz.</P>
        <Btn style={{ marginTop: 8 }} kind="pri" title="Yedeği paylaş" onPress={() => Share.share({ message: st.exportJson() }).catch(() => {})} />
        <Field label="Yedek metnini buraya yapıştırın" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} multiline />
        <Btn style={{ marginTop: 8 }} title="Geri yükle" onPress={restore} disabled={!code.trim()} />
      </Card>
      <P mute style={{ fontSize: 13, marginTop: 12 }}>Doğum izni, ödeme ve aşı tarihleri bilgilendirme amaçlıdır; güncel mevzuatı ve takvimi işvereniniz, SGK, e-Devlet ve aile hekiminizle doğrulayın.</P>
      <P mute style={{ fontSize: 13, marginTop: 18 }}>Bu uygulama tıbbi tanı koymaz. Acil durumda 112’yi arayın.</P>
    </View>
  );
}

type Act = null | 'sifre' | 'anahtar' | 'sil';

function Account() {
  const t = useT();
  const { email, family, sync, syncNow, joinFamily, leaveFamily, newInviteCode, changePassword, newRecoveryKey, signOut, deleteAccount } = useStore();
  const [join, setJoin] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [act, setAct] = useState<Act>(null);
  const [pw, setPw] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [rk, setRk] = useState('');

  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true); setMsg('');
    try { await fn(); if (ok) setMsg(ok); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const ask = (title: string, body: string, yes: string, fn: () => void) =>
    Alert.alert(title, body, [{ text: 'Vazgeç', style: 'cancel' }, { text: yes, style: 'destructive', onPress: fn }]);
  const open = (a: Act) => { setAct(a); setPw(''); setPwNew(''); setMsg(''); setRk(''); };

  const status = sync.error
    ? `Eşitlenemedi: ${sync.error}`
    : sync.pending
      ? `${sync.pending} kayıt gönderilmeyi bekliyor`
      : sync.last ? `Eşitlendi · ${hm(sync.last)}` : 'Bağlanıyor…';

  const shared = family && family.members > 1;

  return (
    <View>
      <H2>Hesap ve aile</H2>
      <Card>
        <P>{email}</P>
        <P mute style={{ fontSize: 14 }}>{status}</P>
        <Btn small style={{ marginTop: 8, alignSelf: 'flex-start' }} title="Şimdi eşitle" disabled={busy} onPress={() => run(syncNow)} />
      </Card>

      <Card style={{ marginTop: 12 }}>
        <P bold>Aile davet kodu</P>
        {family ? (
          <>
            <Text selectable style={{ fontSize: 30, fontWeight: '800', letterSpacing: 4, color: t.ink, marginVertical: 6 }}>{family.code}</Text>
            <P mute style={{ fontSize: 14 }}>Ailede {family.members} kişi. Eşiniz kendi hesabıyla giriş yapıp bu kodu girince aynı kayıtları görür. Kodu yalnızca aile üyeleriyle paylaşın.</P>
            <Row style={{ marginTop: 8 }}>
              <Btn small kind="pri" title="Kodu paylaş" onPress={() => Share.share({ message: `Umiko aile kodumuz: ${family.code}` }).catch(() => {})} />
              <Btn small title="Yeni kod oluştur" disabled={busy} onPress={() => ask('Yeni kod', 'Eski kod artık çalışmaz. Mevcut üyeler ailede kalır.', 'Yenile', () => run(newInviteCode, 'Yeni kod oluşturuldu'))} />
            </Row>
          </>
        ) : <P mute>İnternete bağlanınca görünür.</P>}
        <Field label="Başka bir ailenin koduyla katıl" value={join} onChangeText={x => setJoin(x.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={8} placeholder="8 haneli kod" />
        <Btn small style={{ marginTop: 8, alignSelf: 'flex-start' }} title="Aileye katıl" disabled={busy || join.trim().length < 8}
          onPress={() => ask('Aileye katıl', shared
            ? 'Şu anki ailenizden ayrılacaksınız; o ailenin kayıtları onlarda kalır.'
            : 'Bu hesaptaki kayıtlarınız katıldığınız aileye taşınır.', 'Katıl', () => run(async () => { await joinFamily(join); setJoin(''); }, 'Aileye katıldınız'))} />
        {shared ? (
          <Btn small kind="danger" style={{ marginTop: 8, alignSelf: 'flex-start' }} title="Aileden ayrıl" disabled={busy}
            onPress={() => ask('Aileden ayrıl', 'Bu ailenin kayıtlarını artık göremezsiniz; boş yeni bir aile açılır.', 'Ayrıl', () => run(leaveFamily, 'Aileden ayrıldınız'))} />
        ) : null}
      </Card>

      <Row style={{ marginTop: 12 }}>
        <Btn small title="Şifreyi değiştir" disabled={busy} onPress={() => open(act === 'sifre' ? null : 'sifre')} />
        <Btn small title="Yeni kurtarma anahtarı" disabled={busy} onPress={() => open(act === 'anahtar' ? null : 'anahtar')} />
      </Row>
      <Row style={{ marginTop: 8 }}>
        <Btn small title="Çıkış yap" disabled={busy} onPress={() => ask('Çıkış yap', 'Kayıtlarınız hesabınızda kalır; tekrar giriş yapınca geri gelir.', 'Çıkış yap', () => run(signOut))} />
        <Btn small kind="danger" title="Hesabı sil" disabled={busy} onPress={() => open(act === 'sil' ? null : 'sil')} />
      </Row>

      {act === 'sifre' ? (
        <Card style={{ marginTop: 12 }}>
          <Field label="Şu anki şifre" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" />
          <Field label="Yeni şifre (en az 8 karakter)" value={pwNew} onChangeText={setPwNew} secureTextEntry autoComplete="new-password" />
          <Btn style={{ marginTop: 10 }} kind="pri" title="Şifreyi değiştir" disabled={busy || !pw || pwNew.length < 8}
            onPress={() => run(async () => { await changePassword(pw, pwNew); setAct(null); }, 'Şifre değişti. Diğer telefonlardaki oturumlar kapatıldı.')} />
        </Card>
      ) : null}

      {act === 'anahtar' ? (
        rk ? <RecoveryKeyCard rk={rk} doneTitle="Kaydettim" onDone={() => { setAct(null); setRk(''); setMsg('Yeni kurtarma anahtarı kaydedildi. Eskisi artık çalışmaz.'); }} /> : (
          <Card style={{ marginTop: 12 }}>
            <P mute style={{ fontSize: 14 }}>Yeni anahtar oluşturulunca eskisi çalışmaz.</P>
            <Field label="Şifreniz" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" />
            <Btn style={{ marginTop: 10 }} kind="pri" title="Oluştur" disabled={busy || !pw} onPress={() => run(async () => setRk(await newRecoveryKey(pw)))} />
          </Card>
        )
      ) : null}

      {act === 'sil' ? (
        <Card style={{ marginTop: 12, borderColor: t.red }}>
          <P bold style={{ color: t.red }}>Hesabı kalıcı olarak sil</P>
          <P mute style={{ fontSize: 14 }}>{shared
            ? 'Hesabınız silinir; ailenin ortak kayıtları diğer üyelerde kalır. Geri alınamaz.'
            : 'Hesabınız ve tüm kayıtlarınız sunucudan kalıcı olarak silinir. Geri alınamaz. İsterseniz önce aşağıdan yedeği paylaşın.'}</P>
          <Field label="Onay için şifreniz" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" />
          <Btn style={{ marginTop: 10 }} kind="danger" title="Kalıcı olarak sil" disabled={busy || !pw} onPress={() => run(() => deleteAccount(pw))} />
        </Card>
      ) : null}

      {msg ? <P mute style={{ marginTop: 8 }}>{msg}</P> : null}
    </View>
  );
}
