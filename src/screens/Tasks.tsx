import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '../store';
import { CATS, dayDiff, seedTasks, shortDay, parseDay, uid } from '../logic';
import { Task } from '../types';
import { Btn, Card, Chips, H2, P, Row, useT } from '../ui';
import { TaskSheet } from '../sheets';

export default function Tasks() {
  const { data, put } = useStore();
  const t = useT();
  const [fil, setFil] = useState('acik');
  const [edit, setEdit] = useState<{ task: Task | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const list = data.tasks
    .filter(k => (fil === 'hepsi' ? true : fil === 'acik' ? !k.done : k.cat === fil))
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due || '9').localeCompare(b.due || '9'));
  const seed = async () => {
    if (!data.settings.birth) return;
    setBusy(true);
    try { for (const k of seedTasks(data.settings.birth)) await put('tasks', uid(), k); } finally { setBusy(false); }
  };
  return (
    <View>
      <Row style={{ justifyContent: 'space-between' }}><H2>Evrak, izin, aşı, randevu</H2><Btn kind="pri" title="Görev ekle" onPress={() => setEdit({ task: null })} /></Row>
      <P mute>Tarihi yaklaşan işler için “kaç gün önce” ve son gün sabah 09:00’da bildirim gelir. Mevzuat ve aşı takvimi değişebilir; aile hekimi, İK ve e-Devlet ile doğrulayın.</P>
      {data.tasks.length === 0 ? (
        <Card style={{ marginTop: 12 }}>
          <P bold>Hazır liste</P>
          <P mute style={{ fontSize: 14 }}>Doğum tarihine göre Türkiye için 22 maddelik evrak, izin, ödeme, aşı ve kontrol listesi eklenir.</P>
          {data.settings.birth
            ? <Btn style={{ marginTop: 8 }} kind="pri" disabled={busy} title={busy ? 'Ekleniyor…' : 'Listeyi ekle'} onPress={seed} />
            : <P style={{ marginTop: 8, color: t.red }}>Önce Ayarlar’dan doğum tarihini girin.</P>}
        </Card>
      ) : null}
      <Chips options={[{ k: 'acik', n: 'Açık' }, { k: 'hepsi', n: 'Tümü' }, ...Object.entries(CATS).map(([k, n]) => ({ k, n }))]} value={[fil]} onChange={([k]) => setFil(k)} />
      {list.map(k => {
        const dd = k.due ? dayDiff(k.due) : null;
        const col = k.done || dd === null ? t.mute : dd < 0 ? t.red : dd <= k.remind ? t.amber : t.mute;
        return (
          <View key={k.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: t.line, alignItems: 'flex-start' }}>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: k.done }} onPress={() => put('tasks', k.id, { ...k, done: !k.done })}
              style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: k.done ? t.sage : t.mute, backgroundColor: k.done ? t.sage : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              {k.done ? <Text style={{ color: '#fff', fontWeight: '900' }}>✓</Text> : null}
            </Pressable>
            <Pressable style={{ flex: 1 }} onPress={() => setEdit({ task: k })}>
              <Text style={{ color: k.done ? t.mute : t.ink, fontWeight: '700', fontSize: 16, textDecorationLine: k.done ? 'line-through' : 'none' }}>{k.title}</Text>
              <Text style={{ color: t.mute, fontSize: 14 }}>{CATS[k.cat]}{k.note ? ' · ' + k.note : ''}</Text>
            </Pressable>
            {k.due ? <Text style={{ color: col, fontWeight: '700' }}>{shortDay(parseDay(k.due).getTime())}</Text> : null}
          </View>
        );
      })}
      {edit ? <TaskSheet task={edit.task} onClose={() => setEdit(null)} /> : null}
    </View>
  );
}
