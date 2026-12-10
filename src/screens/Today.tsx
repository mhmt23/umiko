import React, { useState } from 'react';
import { Alert as RNAlert, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { useStore } from '../store';
import { ADVICE, TYPES, ago, alerts, hm, medNext, medEnded, nowMs, shortDay, uid } from '../logic';
import { Data, Ev, EvType, Who } from '../types';
import { Btn, H2, P, s, useT } from '../ui';
import { LogSheet } from '../sheets';

function Dial({ data, size }: { data: Data; size: number }) {
  const t = useT();
  const cx = size / 2, cy = size / 2, R = size / 2 - 30;
  const now = new Date();
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ang = (x: number) => ((x - d0) / 864e5) * Math.PI * 2 - Math.PI / 2;
  const pt = (a: number, r: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const ev = data.events.filter(e => e.t >= d0 && e.who !== 'anne');
  const ring: Partial<Record<EvType, number>> = { mama: R, emzirme: R, bez: R - 14, ates: R + 10, semptom: R + 10, ilac: R - 14, not: R - 14 };
  const lastFeed = data.events.find(e => (e.type === 'mama' || e.type === 'emzirme') && e.who !== 'anne');
  const cnt = (k: EvType) => ev.filter(e => e.type === k).length;
  const sleep = ev.filter(e => e.type === 'uyku').reduce((a, e) => a + (Number(e.value) || 0), 0);
  const [hx, hy] = pt(ang(now.getTime()), R + 14);
  return (
    <Svg width={size} height={size}>
      <Circle cx={cx} cy={cy} r={R + 18} fill={t.rose} />
      <Circle cx={cx} cy={cy} r={R - 26} fill={t.bg} />
      {ev.filter(e => e.type === 'uyku' && e.value).map(e => {
        const a1 = ang(e.t), a2 = ang(Math.min(e.t + Number(e.value) * 6e4, d0 + 864e5 - 1));
        const [x1, y1] = pt(a1, R - 8), [x2, y2] = pt(a2, R - 8);
        return <Path key={e.id} d={`M${x1} ${y1}A${R - 8} ${R - 8} 0 ${a2 - a1 > Math.PI ? 1 : 0} 1 ${x2} ${y2}`} stroke="#6c7fd8" strokeWidth={12} fill="none" strokeLinecap="round" opacity={0.55} />;
      })}
      {Array.from({ length: 24 }, (_, h) => {
        const a = ang(d0 + h * 36e5); const [x1, y1] = pt(a, R + 12); const [x2, y2] = pt(a, R + (h % 6 ? 6 : 0));
        const [tx, ty] = pt(a, R - 40);
        return (
          <React.Fragment key={h}>
            <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={t.mute} strokeWidth={h % 6 ? 1 : 2} />
            {h % 3 === 0 ? <SvgText x={tx} y={ty + 5} fontSize={13} fill={t.mute} textAnchor="middle">{String(h).padStart(2, '0')}</SvgText> : null}
          </React.Fragment>
        );
      })}
      {ev.filter(e => e.type !== 'uyku').map(e => {
        const [x, y] = pt(ang(e.t), ring[e.type] ?? R);
        return <Circle key={e.id} cx={x} cy={y} r={e.type === 'ates' ? 8 : 6} fill={TYPES[e.type].c} stroke={t.bg} strokeWidth={2} />;
      })}
      {data.meds.filter(m => m.active && !medEnded(m)).map(m => {
        const n = medNext(data, m).next;
        if (n < d0 || n >= d0 + 864e5) return null;
        const [x, y] = pt(ang(n), R - 14);
        return <Circle key={m.id} cx={x} cy={y} r={6} fill="none" stroke="#3f7d6e" strokeWidth={2.5} strokeDasharray="3 2" />;
      })}
      <Line x1={cx} y1={cy} x2={hx} y2={hy} stroke={t.ink} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={cx} cy={cy} r={5} fill={t.ink} />
      <SvgText x={cx} y={cy - R * 0.32} fontSize={13} fill={t.mute} textAnchor="middle">son beslenme</SvgText>
      <SvgText x={cx} y={cy - R * 0.32 + 24} fontSize={19} fontWeight="bold" fill={t.ink} textAnchor="middle">{lastFeed ? ago(lastFeed.t) : '—'}</SvgText>
      <SvgText x={cx} y={cy + R * 0.3} fontSize={13} fill={t.mute} textAnchor="middle">{`bugün ${cnt('mama') + cnt('emzirme')} beslenme · ${cnt('bez')} bez`}</SvgText>
      <SvgText x={cx} y={cy + R * 0.3 + 18} fontSize={13} fill={t.mute} textAnchor="middle">{`uyku ${Math.floor(sleep / 60)} sa ${sleep % 60} dk`}</SvgText>
    </Svg>
  );
}

export function EvRow({ e, onDelete }: { e: Ev; onDelete: (e: Ev) => void }) {
  const t = useT();
  const T = TYPES[e.type];
  const val = e.value != null ? ` ${String(e.value).replace('.', ',')}${T.u ? ' ' + T.u : ''}` : '';
  return (
    <Pressable onLongPress={() => onDelete(e)} style={[s.li, { borderColor: t.line }]}>
      <Text style={{ width: 48, fontWeight: '700', color: t.mute }}>{hm(e.t)}</Text>
      <View style={[s.dot, { backgroundColor: T.c }]} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontWeight: '700' }}>{(e.who === 'anne' ? 'Anne · ' : '') + (e.type === 'ilac' ? e.medName || 'İlaç' : T.n) + val}</Text>
        <Text style={{ color: t.mute }}>{[e.detail, e.by, shortDay(e.t)].filter(Boolean).join(' · ')}</Text>
      </View>
    </Pressable>
  );
}

export function useDeleteEvent() {
  const { del } = useStore();
  return (e: Ev) => RNAlert.alert('Kaydı sil', `${TYPES[e.type].n} · ${hm(e.t)} silinsin mi?`, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Sil', style: 'destructive', onPress: () => del('events', e.id) },
  ]);
}

export default function Today() {
  const { data, put, prefs } = useStore();
  const t = useT();
  const [w, setW] = useState(0);
  const [log, setLog] = useState<{ type: EvType; who: Who } | null>(null);
  const al = alerts(data);
  const onDelete = useDeleteEvent();
  const give = (id: string) => {
    const m = data.meds.find(x => x.id === id);
    if (m) put('events', uid(), { type: 'ilac', who: m.who, medId: m.id, medName: m.name, detail: m.dose, t: nowMs(), by: prefs.myName || '' });
  };
  const done = (id: string) => { const k = data.tasks.find(x => x.id === id); if (k) put('tasks', k.id, { ...k, done: true }); };
  const color = { red: t.red, amber: t.amber, info: t.blue };
  const quick: [EvType, Who, string][] = [['mama', 'bebek', 'Mama'], ['emzirme', 'bebek', 'Emzirme'], ['bez', 'bebek', 'Bez'], ['uyku', 'bebek', 'Uyku'], ['ates', 'bebek', 'Ateş'], ['semptom', 'bebek', 'Belirti'], ['not', 'bebek', 'Not'], ['ates', 'anne', 'Anne ateşi']];
  return (
    <View>
      <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
        {w > 0 ? <Dial data={data} size={Math.min(w, 380)} /> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {quick.map(([k, who, n]) => (
          <Pressable key={k + who} onPress={() => setLog({ type: k, who })}
            style={({ pressed }) => ({ width: '23%', minWidth: 76, flexGrow: 1, minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: pressed ? t.rose : t.bg, alignItems: 'center', justifyContent: 'center', gap: 4 })}>
            <View style={[s.dot, { backgroundColor: TYPES[k].c }]} />
            <Text style={{ color: t.ink, fontWeight: '700', fontSize: 13 }}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <H2>Uyarılar</H2>
      {al.length === 0 ? <P mute>Şu an bekleyen bir şey yok.</P> : al.map((a, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: a.level === 'red' ? t.red : t.line, marginBottom: 8, alignItems: 'center' }}>
          <View style={[s.dot, { backgroundColor: color[a.level], alignSelf: 'flex-start', marginTop: 5 }]} />
          <View style={{ flex: 1 }}><P bold>{a.title}</P><P mute style={{ fontSize: 14 }}>{a.body}</P></View>
          {a.med ? <Btn small title="Verildi" kind="pri" onPress={() => give(a.med!)} /> : a.task ? <Btn small title="Tamam" onPress={() => done(a.task!)} /> : null}
        </View>
      ))}
      {al.some(a => a.level === 'red' && /ateş|ısı/i.test(a.title)) ? <P mute style={{ fontSize: 14 }}>{ADVICE[0].red}</P> : null}
      <H2>Son kayıtlar</H2>
      {data.events.length === 0 ? <P mute>Henüz kayıt yok. Yukarıdaki düğmelerle ilk kaydı girin.</P> : null}
      {data.events.slice(0, 40).map(e => <EvRow key={e.id} e={e} onDelete={onDelete} />)}
      {data.events.length ? <P mute style={{ fontSize: 13, marginTop: 6 }}>Silmek için kayda basılı tutun.</P> : null}
      {log ? <LogSheet type={log.type} who={log.who} onClose={() => setLog(null)} /> : null}
    </View>
  );
}
