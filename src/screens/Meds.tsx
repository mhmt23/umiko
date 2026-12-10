import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useStore } from '../store';
import { hm, medEnded, medNext, nowMs, shortDay, trDate, uid } from '../logic';
import { Med, Who } from '../types';
import { Btn, H2, P, Row, useNow, useT } from '../ui';
import { MedSheet } from '../sheets';

export default function Meds() {
  const { data, put, prefs } = useStore();
  const t = useT();
  const [edit, setEdit] = useState<{ med: Med | null } | null>(null);
  const now = useNow();
  const give = (m: Med) => put('events', uid(), { type: 'ilac', who: m.who, medId: m.id, medName: m.name, detail: m.dose, t: nowMs(), by: prefs.myName || '' });
  const list = (who: Who) => {
    const ms = data.meds.filter(m => m.who === who);
    if (!ms.length) return <P mute>Kayıtlı ilaç yok.</P>;
    return ms.map(m => {
      const { last, next } = medNext(data, m);
      const off = !m.active || medEnded(m);
      const late = !off && next < now;
      const today = new Date(next).toDateString() === new Date().toDateString();
      return (
        <View key={m.id} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: t.line }}>
          <P bold>{m.name} <Text style={{ color: t.mute, fontWeight: '400' }}>{m.dose} · {m.everyH} saatte bir</Text></P>
          <Text style={{ color: late ? t.red : t.mute, fontWeight: late ? '700' : '400', marginTop: 2 }}>
            {off ? (m.active ? 'Bitti' : 'Durduruldu') : `Sıradaki: ${today ? 'bugün' : shortDay(next)} ${hm(next)}${late ? ' (gecikti)' : ''}`}
            {last ? `  ·  son ${shortDay(last.t)} ${hm(last.t)}${last.by ? ' (' + last.by + ')' : ''}` : ''}
          </Text>
          {m.until ? <Text style={{ color: t.mute }}>Bitiş: {trDate(m.until)}</Text> : null}
          {m.note ? <Text style={{ color: t.mute }}>{m.note}</Text> : null}
          <Row style={{ marginTop: 8 }}>
            {!off ? <Btn small kind="pri" title="Verildi" onPress={() => give(m)} /> : null}
            <Btn small title="Düzenle" onPress={() => setEdit({ med: m })} />
          </Row>
        </View>
      );
    });
  };
  return (
    <View>
      <Row style={{ justifyContent: 'space-between' }}><H2>İlaç planı</H2><Btn kind="pri" title="İlaç ekle" onPress={() => setEdit({ med: null })} /></Row>
      <P mute>Dozu ve sıklığı yalnızca doktorun yazdığı şekilde girin. “Verildi”ye basınca sonraki doz hesaplanır ve her iki telefona da bildirim planlanır.</P>
      <H2>Bebek</H2>{list('bebek')}
      <H2>Anne</H2>{list('anne')}
      {edit ? <MedSheet med={edit.med} onClose={() => setEdit(null)} /> : null}
    </View>
  );
}
