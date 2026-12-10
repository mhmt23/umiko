import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, errText, Session } from '../api';
import { Btn, Card, Field, P, Row, useT } from '../ui';

type Mode = 'giris' | 'kayit' | 'unuttum' | 'anahtar';

const okMail = (m: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m);

/** Kurtarma anahtarını gösterir; kullanıcı kaydettiğini onaylayınca devam edilir */
export function RecoveryKeyCard({ rk, onDone, doneTitle }: { rk: string; onDone: () => void; doneTitle: string }) {
  const t = useT();
  const [shared, setShared] = useState(false);
  return (
    <Card style={{ marginTop: 12, borderColor: t.rose2 }}>
      <P bold>Kurtarma anahtarınız</P>
      <Text selectable style={{ fontSize: 22, fontWeight: '800', letterSpacing: 2, color: t.ink, marginVertical: 10 }}>{rk}</Text>
      <P mute style={{ fontSize: 14 }}>Şifrenizi unutursanız hesabınıza yalnızca bu anahtarla girebilirsiniz. Bir daha gösterilmez. Not defterinize yazın, ekran görüntüsü alın ya da kendinize gönderin.</P>
      <Row style={{ marginTop: 10 }}>
        <Btn title="Kaydet / paylaş" onPress={() => Share.share({ message: `Umiko kurtarma anahtarım: ${rk}` }).then(() => setShared(true)).catch(() => {})} />
        <Btn kind="pri" title={doneTitle} onPress={onDone} />
      </Row>
      {!shared ? <P mute style={{ fontSize: 13, marginTop: 8 }}>Devam etmeden önce anahtarı bir yere kaydettiğinizden emin olun.</P> : null}
    </Card>
  );
}

export default function Login({ onSignedIn }: { onSignedIn: (s: Session) => void }) {
  const t = useT();
  const ins = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('giris');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [rk, setRk] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pending, setPending] = useState<{ session: Session; rk: string } | null>(null);

  const go = (m: Mode) => { setMode(m); setErr(''); setPw(''); setPw2(''); };
  const mail = email.trim().toLowerCase();
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  const checkNew = () => {
    if (!okMail(mail)) throw new Error('Geçerli bir e-posta adresi girin.');
    if (pw.length < 8) throw new Error('Şifre en az 8 karakter olmalı.');
    if (pw !== pw2) throw new Error('Şifreler aynı değil.');
  };

  const login = () => run(async () => {
    if (!okMail(mail) || !pw) throw new Error('E-posta ve şifrenizi girin.');
    const r = await api<{ token: string; email: string }>('/api/login', { email: mail, password: pw });
    onSignedIn({ token: r.token, email: r.email });
  });

  const signup = () => run(async () => {
    checkNew();
    const r = await api<{ token: string; email: string; recoveryKey: string }>('/api/signup', { email: mail, password: pw });
    setPending({ session: { token: r.token, email: r.email }, rk: r.recoveryKey });
    setMode('anahtar');
  });

  const recover = () => run(async () => {
    if (!rk.trim()) throw new Error('Kurtarma anahtarını girin.');
    checkNew();
    const r = await api<{ token: string; email: string; recoveryKey: string }>('/api/recover', { email: mail, recoveryKey: rk, password: pw });
    setPending({ session: { token: r.token, email: r.email }, rk: r.recoveryKey });
    setMode('anahtar');
  });

  const emailField = <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />;
  const newPw = (
    <>
      <Field label={mode === 'unuttum' ? 'Yeni şifre (en az 8 karakter)' : 'Şifre (en az 8 karakter)'} value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <Field label="Şifre tekrar" value={pw2} onChangeText={setPw2} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
    </>
  );
  const titles: Record<Mode, string> = { giris: 'Giriş yap', kayit: 'Hesap oluştur', unuttum: 'Şifremi unuttum', anahtar: 'Hesabınız hazır' };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 + ins.bottom }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: t.rose, paddingTop: ins.top + 36, paddingBottom: 28, paddingHorizontal: 20 }}>
          <Text style={{ fontSize: 40, fontWeight: '800', color: t.ink }}>Umiko</Text>
          <P mute>Bebek ve anne günlüğü: beslenme, ilaç, ateş, aşı ve evrak. Anne ve baba aynı kayıtları kendi telefonundan görür.</P>
        </View>
        <View style={{ padding: 20 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: t.ink, marginBottom: 4 }}>{titles[mode]}</Text>

          {mode === 'giris' ? (
            <>
              {emailField}
              <Field label="Şifre" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={login} />
              <Btn style={{ marginTop: 14 }} kind="pri" title={busy ? 'Giriş yapılıyor…' : 'Giriş yap'} onPress={login} disabled={busy} />
              <Row style={{ marginTop: 12, justifyContent: 'space-between' }}>
                <Btn small title="Şifremi unuttum" onPress={() => go('unuttum')} />
                <Btn small title="Yeni hesap oluştur" onPress={() => go('kayit')} />
              </Row>
            </>
          ) : null}

          {mode === 'kayit' ? (
            <>
              {emailField}
              {newPw}
              <Btn style={{ marginTop: 14 }} kind="pri" title={busy ? 'Oluşturuluyor…' : 'Hesap oluştur'} onPress={signup} disabled={busy} />
              <P mute style={{ fontSize: 14, marginTop: 10 }}>Eşiniz de kendi hesabını açar; sonra Ayarlar’daki aile davet koduyla aynı kayıtları paylaşırsınız.</P>
              <Btn small style={{ marginTop: 12, alignSelf: 'flex-start' }} title="Zaten hesabım var" onPress={() => go('giris')} />
            </>
          ) : null}

          {mode === 'unuttum' ? (
            <>
              <P mute style={{ fontSize: 14 }}>Hesap açarken verilen kurtarma anahtarıyla yeni şifre belirleyin. Anahtar yoksa ve eşiniz aynı ailedeyse, yeni bir hesap açıp onun aile koduyla katılarak kayıtlara yeniden ulaşabilirsiniz.</P>
              {emailField}
              <Field label="Kurtarma anahtarı" value={rk} onChangeText={setRk} autoCapitalize="characters" autoCorrect={false} placeholder="XXXX-XXXX-XXXX-XXXX" />
              {newPw}
              <Btn style={{ marginTop: 14 }} kind="pri" title={busy ? 'Kaydediliyor…' : 'Yeni şifreyi kaydet'} onPress={recover} disabled={busy} />
              <Btn small style={{ marginTop: 12, alignSelf: 'flex-start' }} title="Girişe dön" onPress={() => go('giris')} />
            </>
          ) : null}

          {mode === 'anahtar' && pending ? (
            <RecoveryKeyCard rk={pending.rk} doneTitle="Kaydettim, devam" onDone={() => onSignedIn(pending.session)} />
          ) : null}

          {err ? <P style={{ color: t.red, marginTop: 12 }}>{err}</P> : null}

          {mode !== 'anahtar' ? (
            <Card style={{ marginTop: 28 }}>
              <P mute style={{ fontSize: 14 }}>Kayıtlarınızı yalnızca siz ve davet ettiğiniz aile üyeleri görebilir. Bağlantı şifrelidir, şifreniz geri çözülemeyecek biçimde saklanır; veriler reklam veya başka bir amaçla kullanılmaz. Hesabınızı istediğiniz an Ayarlar’dan silebilirsiniz.</P>
            </Card>
          ) : null}
          <P mute style={{ fontSize: 13, marginTop: 14 }}>Bu uygulama tıbbi tanı koymaz. Acil durumda 112’yi arayın.</P>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
