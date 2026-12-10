import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, useColorScheme, View, ViewStyle } from 'react-native';
import { hm, nowMs, pad, parseDay, ymd } from './logic';

export const light = { bg: '#ffffff', ink: '#2b1a2e', mute: '#76607a', rose: '#f6dcd6', rose2: '#e98b7c', line: '#eadfe6', panel: '#fbf6f8', sage: '#3f7d6e', red: '#c7322b', amber: '#b86a00', blue: '#3d6fb6' };
export const dark: Theme = { bg: '#171217', ink: '#f3e8f1', mute: '#b9a5bb', rose: '#3b2530', rose2: '#e98b7c', line: '#33263a', panel: '#20171f', sage: '#7fc3b1', red: '#ff7a70', amber: '#f2b04d', blue: '#8db4ef' };
export type Theme = typeof light;
export const useT = (): Theme => (useColorScheme() === 'dark' ? dark : light);

export function H1({ children }: { children: React.ReactNode }) {
  const t = useT();
  return <Text style={{ fontSize: 30, fontWeight: '800', color: t.ink }}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: object }) {
  const t = useT();
  return <Text style={[{ fontSize: 21, fontWeight: '800', color: t.ink, marginTop: 18, marginBottom: 10 }, style]}>{children}</Text>;
}
export function P({ children, mute, style, bold }: { children: React.ReactNode; mute?: boolean; style?: object; bold?: boolean }) {
  const t = useT();
  return <Text style={[{ fontSize: 16, lineHeight: 22, color: mute ? t.mute : t.ink, fontWeight: bold ? '700' : '400' }, style]}>{children}</Text>;
}

export function Btn({ title, onPress, kind, small, disabled, style }: { title: string; onPress: () => void; kind?: 'pri' | 'danger'; small?: boolean; disabled?: boolean; style?: ViewStyle }) {
  const t = useT();
  const bg = kind === 'pri' ? t.rose2 : t.bg;
  const fg = kind === 'pri' ? '#1c0f12' : kind === 'danger' ? t.red : t.ink;
  return (
    <Pressable disabled={disabled} onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => [{ minHeight: small ? 36 : 46, paddingHorizontal: small ? 10 : 14, borderRadius: 12, borderWidth: 1, borderColor: kind === 'pri' ? t.rose2 : t.line, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : pressed ? 0.7 : 1 }, style]}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 14 : 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  const t = useT();
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={{ fontWeight: '700', fontSize: 14, color: t.ink, marginBottom: 4 }}>{label}</Text>
      <TextInput placeholderTextColor={t.mute} {...p}
        style={[{ fontSize: 16, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: t.line, color: t.ink, backgroundColor: t.bg }, p.multiline ? { minHeight: 64, textAlignVertical: 'top' } : null]} />
    </View>
  );
}

export function Chips({ options, value, onChange, multi }: { options: { k: string; n: string }[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
      {options.map(o => {
        const on = value.includes(o.k);
        return (
          <Pressable key={o.k} onPress={() => onChange(multi ? (on ? value.filter(x => x !== o.k) : [...value, o.k]) : [o.k])}
            style={{ paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: on ? t.ink : t.line, backgroundColor: on ? t.ink : t.bg }}>
            <Text style={{ color: on ? t.bg : t.ink, fontWeight: '600' }}>{o.n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const t = useT();
  return <View style={[{ backgroundColor: t.panel, borderWidth: 1, borderColor: t.line, borderRadius: 16, padding: 14 }, style]}>{children}</View>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Sheet({ visible, title, onClose, onSave, onDelete, children }: { visible: boolean; title: string; onClose: () => void; onSave: () => Promise<void> | void; onDelete?: () => void; children: React.ReactNode }) {
  const t = useT();
  const [err, setErr] = useState('');
  const save = async () => {
    try { setErr(''); await onSave(); onClose(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.35)' }}>
        <View style={{ backgroundColor: t.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '92%' }}>
          <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 34 }} keyboardShouldPersistTaps="handled">
            <Text style={{ fontSize: 22, fontWeight: '800', color: t.ink }}>{title}</Text>
            {children}
            {err ? <Text style={{ color: t.red, marginTop: 10 }}>{err}</Text> : null}
            <Row style={{ justifyContent: 'flex-end', marginTop: 16 }}>
              {onDelete ? <Btn title="Sil" kind="danger" onPress={() => { onDelete(); onClose(); }} /> : null}
              <Btn title="Vazgeç" onPress={onClose} />
              <Btn title="Kaydet" kind="pri" onPress={save} />
            </Row>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Gün (bugün/dün/2 gün önce) + saat seçimi; dokunulmazsa kayıt anını kullanırız */
/** Dakikada bir güncellenen "şimdi" (geçen süreler ve grafikler için) */
export function useNow(ms = 30000) {
  const [n, setN] = useState(nowMs);
  useEffect(() => { const h = setInterval(() => setN(nowMs()), ms); return () => clearInterval(h); }, [ms]);
  return n;
}

export function TimeField({ value, onChange }: { value: number | null; onChange: (t: number | null) => void }) {
  const t = useT();
  const now = useNow();
  const base = value ?? now;
  const d = new Date(base);
  const [txt, setTxt] = useState(value ? hm(value) : '');
  const dayOff = Math.round((parseDay(ymd(new Date())).getTime() - parseDay(ymd(d)).getTime()) / 864e5);
  const setDay = (off: number) => { const n = new Date(); n.setDate(n.getDate() - off); n.setHours(d.getHours(), d.getMinutes(), 0, 0); onChange(n.getTime()); setTxt(hm(n.getTime())); };
  const setTime = (s: string) => {
    setTxt(s);
    const m = s.match(/^(\d{1,2})[:.](\d{2})$/);
    if (m && +m[1] < 24 && +m[2] < 60) { const n = new Date(base); n.setHours(+m[1], +m[2], 0, 0); onChange(n.getTime()); }
  };
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={{ fontWeight: '700', fontSize: 14, color: t.ink }}>Zaman</Text>
      <Chips options={[{ k: 'now', n: 'Şimdi' }, { k: '0', n: 'Bugün' }, { k: '1', n: 'Dün' }]} value={[value === null ? 'now' : String(dayOff)]}
        onChange={([k]) => { if (k === 'now') { onChange(null); setTxt(''); } else setDay(+k); }} />
      <TextInput value={txt} onChangeText={setTime} placeholder={`Saat (SS:DD) · şimdi ${hm(now)}`} placeholderTextColor={t.mute} keyboardType="numbers-and-punctuation"
        style={{ fontSize: 16, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: t.line, color: t.ink, marginTop: 8 }} />
      <Row style={{ marginTop: 6 }}>
        {[5, 15, 30, 60].map(m => <Btn key={m} small title={`-${m} dk`} onPress={() => { const n = nowMs() - m * 6e4; onChange(n); setTxt(hm(n)); }} />)}
      </Row>
    </View>
  );
}

export const s = StyleSheet.create({
  li: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  dot: { width: 12, height: 12, borderRadius: 6 },
});

export const twoDigits = pad;
