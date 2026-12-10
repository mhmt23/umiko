import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Data } from './types';
import { hm, medEnded, medNext, parseDay } from './logic';

const CHANNEL = 'hatirlatma';

export async function setupNotifications(): Promise<boolean> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Hatırlatmalar',
      // eslint-disable-next-line import/namespace -- yeniden dışa aktarılan enum, tip kontrolü doğruluyor
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 200, 300],
      sound: 'default',
    });
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

interface Item { at: number; title: string; body: string }

/** Ortak veriden bu telefon için gelecek bildirimleri hesaplar. */
export function plan(d: Data): Item[] {
  const now = Date.now();
  const items: Item[] = [];
  const babyName = d.settings.name || 'Bebek';

  for (const m of d.meds.filter(m => m.active && !medEnded(m))) {
    const { next } = medNext(d, m);
    const endT = m.until ? parseDay(m.until).getTime() + 864e5 : Infinity;
    const who = m.who === 'anne' ? 'Anne' : babyName;
    for (let k = 0; k < 4; k++) {
      const t = next + k * m.everyH * 36e5;
      if (t >= endT) break;
      if (t > now) items.push({ at: t, title: `İlaç zamanı: ${m.name}`, body: `${who} · ${m.dose || ''} · saat ${hm(t)}. Verince uygulamada “Verildi”ye basın.` });
      if (t - 10 * 6e4 > now && k === 0) items.push({ at: t - 10 * 6e4, title: `10 dk sonra: ${m.name}`, body: `${who} · ${m.dose || ''}` });
    }
  }

  const lastFeed = d.events.filter(e => (e.type === 'mama' || e.type === 'emzirme') && e.who !== 'anne').sort((a, b) => b.t - a.t)[0];
  if (lastFeed) {
    const t = lastFeed.t + (d.settings.feedH || 3) * 36e5;
    if (t > now) items.push({ at: t, title: 'Beslenme zamanı', body: `${babyName} en son ${hm(lastFeed.t)}’da beslendi.` });
  }

  const lastTemp = d.events.filter(e => e.type === 'ates' && e.who !== 'anne' && e.value != null).sort((a, b) => b.t - a.t)[0];
  if (lastTemp && Number(lastTemp.value) >= 37.5) {
    const t = lastTemp.t + (Number(lastTemp.value) >= 38 ? 30 : 60) * 6e4;
    if (t > now) items.push({ at: t, title: 'Ateşi tekrar ölçün', body: `Son ölçüm ${lastTemp.value} °C (${hm(lastTemp.t)}). Sonucu kaydedin.` });
  }

  for (const task of d.tasks.filter(x => !x.done && x.due)) {
    const due = parseDay(task.due!);
    const at9 = (dt: Date) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 9, 0).getTime();
    const early = new Date(due.getFullYear(), due.getMonth(), due.getDate() - task.remind);
    if (task.remind > 0 && at9(early) > now) items.push({ at: at9(early), title: `Yaklaşıyor: ${task.title}`, body: `${task.remind} gün kaldı.` });
    if (at9(due) > now) items.push({ at: at9(due), title: `Bugün: ${task.title}`, body: task.note || 'Son gün.' });
  }

  // iOS en fazla 64 bekleyen bildirim tutar
  return items.sort((a, b) => a.at - b.at).slice(0, 60);
}

let running: Promise<void> | null = null;
export async function reschedule(d: Data) {
  if (running) await running.catch(() => {});
  running = (async () => {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const it of plan(d)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: it.title, body: it.body, sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(it.at), channelId: CHANNEL },
      });
    }
  })();
  return running;
}

export async function testNotification() {
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Bildirimler çalışıyor', body: 'İlaç ve randevu hatırlatmaları bu şekilde gelecek.', sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
}

/** Android 12+: ilaç saatinde dakikası dakikasına bildirim için "Alarm ve hatırlatıcılar" izni */
export async function exactAlarm(request: boolean): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const cur = await Notifications.getExactAlarmPermissionsAsync();
    if (cur.granted || !request) return cur.granted;
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return null; // Expo Go bu izni bildirmez
  }
}

export async function pendingCount() {
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}
