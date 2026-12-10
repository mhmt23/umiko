import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sb, trErr } from '../supabase';
import { Btn, Card, Field, P, Row, useT } from '../ui';

type Mode = 'giris' | 'kayit' | 'unuttum' | 'kod' | 'yenisifre';

const okMail = (m: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.trim());

export default function Login() {
  const t = useT();
  const ins = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('giris');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  const go = (m: Mode) => { setMode(m); setErr(''); setInfo(''); setCode(''); };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(trErr(e)); } finally { setBusy(false); }
  };
  const mail = email.trim().toLowerCase();

  const login = () => run(async () => {
    if (!okMail(mail) || !pw) throw new Error('E-posta ve şifrenizi girin.');
    const { error } = await sb.auth.signInWithPassword({ email: mail, password: pw });
    if (error?.code === 'email_not_confirmed' || /not confirmed/i.test(error?.message || '')) {
      await sb.auth.resend({ type: 'signup', email: mail });
      go('kod');
      setInfo('E-posta adresiniz henüz doğrulanmamış. Yeni bir kod gönderdik.');
      return;
    }
    if (error) throw error;
  });

  const signup = () => run(async () => {
    if (!okMail(mail)) throw new Error('Geçerli bir e-posta adresi girin.');
    if (pw.length < 8) throw new Error('Şifre en az 8 karakter olmalı.');
    if (pw !== pw2) throw new Error('Şifreler aynı değil.');
    const { data, error } = await sb.auth.signUp({ email: mail, password: pw });
    if (error) throw error;
    if (!data.session) { go('kod'); setInfo(`${mail} adresine 6 haneli bir kod gönderdik.`); }
  });

  const verify = () => run(async () => {
    const { error } = await sb.auth.verifyOtp({ email: mail, token: code.trim(), type: 'email' });
    if (error) throw error;
  });

  const forgot = () => run(async () => {
    if (!okMail(mail)) throw new Error('Hesabınızın e-posta adresini girin.');
    const { error } = await sb.auth.resetPasswordForEmail(mail);
    if (error) throw error;
    go('yenisifre');
    setInfo(`Hesap varsa ${mail} adresine 6 haneli bir kod gönderdik.`);
  });

  const reset = () => run(async () => {
    if (pw.length < 8) throw new Error('Yeni şifre en az 8 karakter olmalı.');
    if (pw !== pw2) throw new Error('Şifreler aynı değil.');
    const { error } = await sb.auth.verifyOtp({ email: mail, token: code.trim(), type: 'recovery' });
    if (error) throw error;
    const { error: e2 } = await sb.auth.updateUser({ password: pw });
    if (e2) throw e2;
  });

  const resend = () => run(async () => {
    const { error } = mode === 'kod'
      ? await sb.auth.resend({ type: 'signup', email: mail })
      : await sb.auth.resetPasswordForEmail(mail);
    if (error) throw error;
    setInfo('Yeni kod gönderildi. Gereksiz (spam) klasörüne de bakın.');
  });

  const emailField = <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />;
  const codeField = <Field label="E-postadaki 6 haneli kod" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={8} />;
  const newPw = (
    <>
      <Field label={mode === 'yenisifre' ? 'Yeni şifre (en az 8 karakter)' : 'Şifre (en az 8 karakter)'} value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <Field label="Şifre tekrar" value={pw2} onChangeText={setPw2} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
    </>
  );

  const titles: Record<Mode, string> = { giris: 'Giriş yap', kayit: 'Hesap oluştur', unuttum: 'Şifremi unuttum', kod: 'E-postanızı doğrulayın', yenisifre: 'Yeni şifre' };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 + ins.bottom }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: t.rose, paddingTop: ins.top + 36, paddingBottom: 28, paddingHorizontal: 20 }}>
          <Text style={{ fontSize: 40, fontWeight: '800', color: t.ink }}>Umiko</Text>
          <P mute>Bebek ve anne günlüğü: beslenme, ilaç, ateş, aşı ve evrak. Anne ve baba aynı kayıtları kendi telefonundan görür.</P>
        </View>
        <View style={{ padding: 20 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: t.ink, marginBottom: 4 }}>{titles[mode]}</Text>
          {info ? <P style={{ color: t.sage, marginTop: 6 }}>{info}</P> : null}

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
              <Btn small style={{ marginTop: 12 }} title="Zaten hesabım var" onPress={() => go('giris')} />
            </>
          ) : null}

          {mode === 'unuttum' ? (
            <>
              {emailField}
              <Btn style={{ marginTop: 14 }} kind="pri" title={busy ? 'Gönderiliyor…' : 'Kod gönder'} onPress={forgot} disabled={busy} />
              <Btn small style={{ marginTop: 12 }} title="Girişe dön" onPress={() => go('giris')} />
            </>
          ) : null}

          {mode === 'kod' ? (
            <>
              {codeField}
              <Btn style={{ marginTop: 14 }} kind="pri" title={busy ? 'Doğrulanıyor…' : 'Doğrula'} onPress={verify} disabled={busy || code.trim().length < 6} />
              <Row style={{ marginTop: 12, justifyContent: 'space-between' }}>
                <Btn small title="Kodu tekrar gönder" onPress={resend} disabled={busy} />
                <Btn small title="Girişe dön" onPress={() => go('giris')} />
              </Row>
              <P mute style={{ fontSize: 14, marginTop: 10 }}>Kod gelmediyse gereksiz (spam) klasörüne bakın. Bu e-postayla daha önce hesap açtıysanız giriş yapın ya da “Şifremi unuttum”u kullanın.</P>
            </>
          ) : null}

          {mode === 'yenisifre' ? (
            <>
              {codeField}
              {newPw}
              <Btn style={{ marginTop: 14 }} kind="pri" title={busy ? 'Kaydediliyor…' : 'Şifreyi değiştir'} onPress={reset} disabled={busy || code.trim().length < 6} />
              <Row style={{ marginTop: 12, justifyContent: 'space-between' }}>
                <Btn small title="Kodu tekrar gönder" onPress={resend} disabled={busy} />
                <Btn small title="Girişe dön" onPress={() => go('giris')} />
              </Row>
            </>
          ) : null}

          {err ? <P style={{ color: t.red, marginTop: 12 }}>{err}</P> : null}

          <Card style={{ marginTop: 28 }}>
            <P mute style={{ fontSize: 14 }}>Kayıtlarınızı yalnızca siz ve davet ettiğiniz aile üyeleri görebilir. Bağlantı şifrelidir; veriler reklam veya başka bir amaçla kullanılmaz. Hesabınızı istediğiniz an Ayarlar’dan silebilirsiniz.</P>
          </Card>
          <P mute style={{ fontSize: 13, marginTop: 14 }}>Bu uygulama tıbbi tanı koymaz. Acil durumda 112’yi arayın.</P>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
