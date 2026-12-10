import React, { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { useStore } from './store';
import { Cat, EvType, Lab, Med, Task, Who } from './types';
import { CATS, DETAILS, TYPES, fromTr, hm, nowMs, trDate, uid, ymd } from './logic';
import { Chips, Field, Row, Sheet, TimeField, useT } from './ui';

const WHO = [{ k: 'bebek', n: 'Bebek' }, { k: 'anne', n: 'Anne' }];

// Formlar açıldıkları anda bağlanır (ebeveyn kapatınca kaldırır), böylece her açılışta temiz başlar.
export function LogSheet({ type, who, onClose }: { type: EvType; who: Who; onClose: () => void }) {
  const { put, prefs } = useStore();
  const [t, setT] = useState<number | null>(null);
  const [v, setV] = useState('');
  const [chips, setChips] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const T = TYPES[type];
  const save = async () => {
    const num = v.trim() === '' ? null : Number(v.replace(',', '.'));
    if (num !== null && isNaN(num)) throw new Error('Sayı girin');
    if (type === 'ates' && !(num !== null && num > 30 && num < 45)) throw new Error('Geçerli bir derece girin (örn. 36,8)');
    await put('events', uid(), { type, who, t: t ?? nowMs(), value: num, detail: [chips.join(', '), note.trim()].filter(Boolean).join(' · '), by: prefs.myName || '' });
  };
  return (
    <Sheet visible title={(who === 'anne' ? 'Anne · ' : '') + T.n} onClose={onClose} onSave={save}>
      <TimeField value={t} onChange={setT} />
      {T.hint ? <Field label={T.hint} value={v} onChangeText={setV} keyboardType="decimal-pad" placeholder={type === 'ates' ? '36,8' : ''} /> : null}
      {DETAILS[type] ? <><Text style={{ marginTop: 10, fontWeight: '700' }}>Ayrıntı</Text><Chips multi options={DETAILS[type]!.map(n => ({ k: n, n }))} value={chips} onChange={setChips} /></> : null}
      <Field label="Not" value={note} onChangeText={setNote} multiline />
    </Sheet>
  );
}

export function MedSheet({ med, onClose }: { med: Med | null; onClose: () => void }) {
  const { put, del } = useStore();
  const [f, setF] = useState(() => {
    const m = med;
    const st = m?.start ?? nowMs();
    return { who: m?.who ?? ('bebek' as Who), name: m?.name ?? '', dose: m?.dose ?? '', everyH: String(m?.everyH ?? 8), startT: hm(st), startD: trDate(ymd(new Date(st))), until: m?.until ? trDate(m.until) : '', note: m?.note ?? '', active: m?.active ?? true };
  });
  const set = (k: keyof typeof f) => (x: string) => setF(o => ({ ...o, [k]: x }));
  const save = async () => {
    if (!f.name.trim()) throw new Error('İlaç adı gerekli');
    const ev = Number(f.everyH.replace(',', '.'));
    if (!(ev > 0)) throw new Error('Kaç saatte bir verileceğini girin');
    const d = fromTr(f.startD); const tm = f.startT.match(/^(\d{1,2})[:.](\d{2})$/);
    if (!d || !tm) throw new Error('İlk doz tarihi GG.AA.YYYY, saati SS:DD olmalı');
    const [y, mo, da] = d.split('-').map(Number);
    const until = f.until.trim() ? fromTr(f.until) : '';
    if (until === null) throw new Error('Bitiş tarihi GG.AA.YYYY olmalı');
    await put('meds', med?.id ?? uid(), { who: f.who, name: f.name.trim(), dose: f.dose.trim(), everyH: ev, start: new Date(y, mo - 1, da, +tm[1], +tm[2]).getTime(), until, note: f.note.trim(), active: f.active });
  };
  return (
    <Sheet visible title={med ? 'İlacı düzenle' : 'İlaç ekle'} onClose={onClose} onSave={save} onDelete={med ? () => del('meds', med.id) : undefined}>
      <Chips options={WHO} value={[f.who]} onChange={([k]) => setF(o => ({ ...o, who: k as Who }))} />
      <Field label="İlaç adı" value={f.name} onChangeText={set('name')} />
      <Field label="Doz (doktorun yazdığı şekilde)" value={f.dose} onChangeText={set('dose')} placeholder="Örn. 1 tablet / 5 damla" />
      <Field label="Kaç saatte bir" value={f.everyH} onChangeText={set('everyH')} keyboardType="decimal-pad" />
      <Row><View style={{ flex: 1 }}><Field label="İlk doz tarihi" value={f.startD} onChangeText={set('startD')} placeholder="GG.AA.YYYY" /></View>
        <View style={{ flex: 1 }}><Field label="Saati" value={f.startT} onChangeText={set('startT')} placeholder="SS:DD" /></View></Row>
      <Field label="Bitiş tarihi (isteğe bağlı)" value={f.until} onChangeText={set('until')} placeholder="GG.AA.YYYY" />
      <Field label="Not" value={f.note} onChangeText={set('note')} placeholder="Tok karna, vb." />
      <Row style={{ marginTop: 12 }}><Switch value={f.active} onValueChange={a => setF(o => ({ ...o, active: a }))} /><Text>Aktif (hatırlat)</Text></Row>
    </Sheet>
  );
}

export function TaskSheet({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const { put, del } = useStore();
  const [f, setF] = useState(() => ({ title: task?.title ?? '', cat: task?.cat ?? ('evrak' as Cat), due: task?.due ? trDate(task.due) : '', remind: String(task?.remind ?? 7), note: task?.note ?? '' }));
  const set = (k: keyof typeof f) => (x: string) => setF(o => ({ ...o, [k]: x }));
  const save = async () => {
    if (!f.title.trim()) throw new Error('Başlık gerekli');
    const due = f.due.trim() ? fromTr(f.due) : '';
    if (due === null) throw new Error('Tarih GG.AA.YYYY olmalı');
    await put('tasks', task?.id ?? uid(), { title: f.title.trim(), cat: f.cat, due, remind: Number(f.remind) || 0, note: f.note.trim(), done: task?.done ?? false });
  };
  return (
    <Sheet visible title={task ? 'Görevi düzenle' : 'Görev ekle'} onClose={onClose} onSave={save} onDelete={task ? () => del('tasks', task.id) : undefined}>
      <Field label="Başlık" value={f.title} onChangeText={set('title')} />
      <Chips options={Object.entries(CATS).map(([k, n]) => ({ k, n }))} value={[f.cat]} onChange={([k]) => setF(o => ({ ...o, cat: k as Cat }))} />
      <Row><View style={{ flex: 1 }}><Field label="Son tarih" value={f.due} onChangeText={set('due')} placeholder="GG.AA.YYYY" /></View>
        <View style={{ flex: 1 }}><Field label="Kaç gün önce uyar" value={f.remind} onChangeText={set('remind')} keyboardType="number-pad" /></View></Row>
      <Field label="Not / belge no / nereye" value={f.note} onChangeText={set('note')} multiline />
    </Sheet>
  );
}

export function LabSheet({ onClose }: { onClose: () => void }) {
  const { put } = useStore();
  const t = useT();
  const [f, setF] = useState<Omit<Lab, 'id'>>(() => ({ date: trDate(ymd(new Date(nowMs()))), who: 'bebek', name: '', value: '', unit: '', range: '', note: '' }));
  const set = (k: keyof typeof f) => (x: string) => setF(o => ({ ...o, [k]: x }));
  const save = async () => {
    if (!f.name.trim()) throw new Error('Test adı gerekli');
    const d = fromTr(f.date); if (!d) throw new Error('Tarih GG.AA.YYYY olmalı');
    await put('labs', uid(), { ...f, date: d });
  };
  return (
    <Sheet visible title="Tahlil sonucu" onClose={onClose} onSave={save}>
      <Chips options={WHO} value={[f.who]} onChange={([k]) => setF(o => ({ ...o, who: k as Who }))} />
      <Field label="Tarih" value={f.date} onChangeText={set('date')} placeholder="GG.AA.YYYY" />
      <Field label="Test" value={f.name} onChangeText={set('name')} placeholder="Örn. Total bilirubin" />
      <Row><View style={{ flex: 1 }}><Field label="Sonuç" value={f.value} onChangeText={set('value')} /></View>
        <View style={{ flex: 1 }}><Field label="Birim" value={f.unit} onChangeText={set('unit')} placeholder="mg/dL" /></View></Row>
      <Field label="Referans aralığı" value={f.range} onChangeText={set('range')} />
      <Field label="Not (doktorun yorumu)" value={f.note} onChangeText={set('note')} multiline />
      <Text style={{ color: t.mute, marginTop: 8 }}>Sonucu doktorunuz yorumlar; uygulama yalnızca saklar ve gösterir.</Text>
    </Sheet>
  );
}
