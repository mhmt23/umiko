import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useStore } from '../store';
import { ADVICE, shortDay, trDate } from '../logic';
import { Data, EvType, Who } from '../types';
import { Btn, Card, H2, P, Row, useNow, useT } from '../ui';
import { LabSheet, LogSheet } from '../sheets';
import { EvRow, useDeleteEvent } from './Today';


function TempChart({ data, W, now }: { data: Data; W: number; now: number }) {
  const t = useT();
  const H = 200, L = 40, R = 10, T = 10, B = 24, lo = 35.5, hi = 40;
  const t0 = now - 72 * 36e5;
  const x = (v: number) => L + ((v - t0) / (now - t0)) * (W - L - R);
  const y = (v: number) => T + ((hi - Math.max(lo, Math.min(hi, v))) / (hi - lo)) * (H - T - B);
  const pts = data.events.filter(e => e.type === 'ates' && e.who !== 'anne' && e.t >= t0 && e.value != null).sort((a, b) => a.t - b.t);
  return (
    <Svg width={W} height={H}>
      <Rect x={L} y={y(40)} width={W - L - R} height={y(38) - y(40)} fill={t.red} opacity={0.08} />
      {[36, 37, 38, 39, 40].map(v => (
        <React.Fragment key={v}>
          <Line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={t.line} />
          <SvgText x={L - 6} y={y(v) + 4} fontSize={12} fill={t.mute} textAnchor="end">{`${v}°`}</SvgText>
        </React.Fragment>
      ))}
      {[0, 1, 2, 3].map(i => {
        const tt = t0 + i * 24 * 36e5;
        return <SvgText key={i} x={Math.min(W - R - 18, Math.max(L + 18, x(tt)))} y={H - 6} fontSize={12} fill={t.mute} textAnchor="middle">{i === 3 ? 'şimdi' : shortDay(tt)}</SvgText>;
      })}
      {pts.length > 1 ? <Polyline points={pts.map(e => `${x(e.t)},${y(Number(e.value))}`).join(' ')} fill="none" stroke={t.rose2} strokeWidth={2.5} /> : null}
      {pts.map(e => <Circle key={e.id} cx={x(e.t)} cy={y(Number(e.value))} r={5} fill={Number(e.value) >= 38 ? t.red : t.rose2} />)}
      {!pts.length ? <SvgText x={W / 2} y={H / 2} fontSize={14} fill={t.mute} textAnchor="middle">Son 72 saatte ateş ölçümü yok</SvgText> : null}
    </Svg>
  );
}

export default function Health() {
  const { data, del } = useStore();
  const t = useT();
  const [w, setW] = useState(0);
  const [log, setLog] = useState<{ type: EvType; who: Who } | null>(null);
  const [lab, setLab] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const onDelete = useDeleteEvent();
  const now = useNow();
  return (
    <View>
      <H2>Ateş grafiği (son 72 saat)</H2>
      <View onLayout={e => setW(e.nativeEvent.layout.width)}>{w > 0 ? <TempChart data={data} W={w} now={now} /> : null}</View>
      <Row style={{ marginTop: 8 }}>
        <Btn kind="pri" title="Ateş ölç" onPress={() => setLog({ type: 'ates', who: 'bebek' })} />
        <Btn title="Belirti ekle" onPress={() => setLog({ type: 'semptom', who: 'bebek' })} />
        <Btn title="Tahlil ekle" onPress={() => setLab(true)} />
      </Row>

      <View style={{ borderLeftWidth: 4, borderColor: t.red, backgroundColor: t.panel, padding: 12, marginTop: 16, borderRadius: 8 }}>
        <P bold>Beklemeden doktora / acile (112)</P>
        <P style={{ fontSize: 14 }}>3 aydan küçük bebekte 38,0 °C ve üzeri ateş; 36 °C altı ısı; emmeme ya da uyandırılamama; morarma, nefes darlığı, hırıltı; 6 saattir ıslak bez olmaması; yeşil/kanlı kusma; nöbet; fontanelde çökme veya kabarıklık; avuç-tabana yayılan sarılık.</P>
      </View>

      <H2>Belirtiye göre ne yapmalı?</H2>
      <P mute style={{ fontSize: 14, marginBottom: 6 }}>Genel bilgidir, tanı değildir. İlaç ve dozu yalnızca doktorunuz belirler.</P>
      {ADVICE.map(a => (
        <Pressable key={a.k} onPress={() => setOpen(open === a.k ? null : a.k)} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: t.line }}>
          <P bold>{(open === a.k ? '▾ ' : '▸ ') + a.k}</P>
          {open === a.k ? (
            <View style={{ marginTop: 6, gap: 6 }}>
              <Text style={{ color: t.red, fontWeight: '700' }}>Acil işaretler: <Text style={{ fontWeight: '400', color: t.ink }}>{a.red}</Text></Text>
              <Text style={{ color: t.ink }}><Text style={{ fontWeight: '700' }}>Evde: </Text>{a.home}</Text>
            </View>
          ) : null}
        </Pressable>
      ))}
      <Card style={{ marginTop: 14 }}>
        <P bold>Doktorunuzla paylaşın</P>
        <P mute style={{ fontSize: 14 }}>Muayenede son ateş, belirti ve ilaç kayıtlarını bu ekrandan gösterebilirsiniz. Uygulama tanı koymaz.</P>
      </Card>

      <H2>Ateş, belirti ve ilaç kayıtları</H2>
      {data.events.filter(e => ['ates', 'semptom', 'ilac'].includes(e.type)).slice(0, 40).map(e => <EvRow key={e.id} e={e} onDelete={onDelete} />)}

      <H2>Tahliller</H2>
      {data.labs.length === 0 ? <P mute>Tahlil sonucu girilmedi (örn. bilirubin, hemogram, CRP).</P> : null}
      {data.labs.slice().sort((a, b) => b.date.localeCompare(a.date)).map(l => (
        <View key={l.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: t.line }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P bold>{l.name}: {l.value} {l.unit}</P>
            <Btn small kind="danger" title="Sil" onPress={() => del('labs', l.id)} />
          </Row>
          <P mute style={{ fontSize: 14 }}>{[trDate(l.date), l.who === 'anne' ? 'Anne' : 'Bebek', l.range ? 'Ref: ' + l.range : '', l.note].filter(Boolean).join(' · ')}</P>
        </View>
      ))}
      {log ? <LogSheet type={log.type} who={log.who} onClose={() => setLog(null)} /> : null}
      {lab ? <LabSheet onClose={() => setLab(false)} /> : null}
    </View>
  );
}
