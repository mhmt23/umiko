import { Data, EvType, Med, Task, Cat } from './types';

export const TYPES: Record<EvType, { n: string; c: string; u?: string; hint?: string }> = {
  mama: { n: 'Mama', c: '#e98b7c', u: 'ml', hint: 'Miktar (ml)' },
  emzirme: { n: 'Emzirme', c: '#d4588e', u: 'dk', hint: 'Süre (dk)' },
  bez: { n: 'Bez', c: '#c9a227' },
  uyku: { n: 'Uyku', c: '#6c7fd8', u: 'dk', hint: 'Süre (dk)' },
  ates: { n: 'Ateş', c: '#c7322b', u: '°C', hint: 'Derece (°C)' },
  semptom: { n: 'Belirti', c: '#9b59b6' },
  ilac: { n: 'İlaç verildi', c: '#3f7d6e' },
  not: { n: 'Not', c: '#8a8a8a' },
};

export const DETAILS: Partial<Record<EvType, string[]>> = {
  bez: ['Islak', 'Kirli', 'İkisi'],
  emzirme: ['Sol', 'Sağ', 'İki taraf'],
  mama: ['Hazır mama', 'Sağılmış süt'],
  ates: ['Koltuk altı', 'Kulak', 'Rektal', 'Alın'],
  semptom: ['Kusma', 'İshal', 'Öksürük', 'Burun tıkanıklığı', 'Sarılık', 'Döküntü', 'Huzursuz/ağlama', 'Az emme', 'Gaz/kolik'],
};

export const CATS: Record<Cat, string> = { evrak: 'Evrak', izin: 'İzin & ödeme', asi: 'Aşı', saglik: 'Kontrol', diger: 'Diğer' };

export const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hm = (t: number) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const dayDiff = (s: string) => Math.round((parseDay(s).getTime() - parseDay(ymd(new Date())).getTime()) / 864e5);
export const trDate = (s: string) => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
/** "GG.AA.YYYY" -> "YYYY-MM-DD" veya null */
export const fromTr = (s: string): string | null => {
  const m = s.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  if (d.getMonth() !== +m[2] - 1) return null;
  return ymd(d);
};
export const shortDay = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
export const longDay = (s: string) => parseDay(s).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'short' });
export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 6e4);
  if (m < 1) return 'az önce';
  if (m < 60) return `${m} dk önce`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} sa ${m % 60} dk önce` : `${Math.floor(h / 24)} gün önce`;
};
/** Kayıt anı (olay işleyicilerinde kullanılır) */
export const nowMs = () => Date.now();
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
export const babyDays = (d: Data) => (d.settings.birth ? Math.floor((Date.now() - d.settings.birth) / 864e5) : null);

export function medNext(d: Data, m: Med) {
  const last = d.events.filter(e => e.type === 'ilac' && e.medId === m.id).sort((a, b) => b.t - a.t)[0];
  const next = last ? last.t + m.everyH * 36e5 : m.start;
  return { last, next };
}
export const medEnded = (m: Med) => !!m.until && dayDiff(m.until) < 0;

export type Level = 'red' | 'amber' | 'info';
export interface Alert { level: Level; title: string; body: string; med?: string; task?: string }

export function alerts(d: Data): Alert[] {
  const out: Alert[] = [];
  const now = Date.now();
  const days = babyDays(d);
  for (const e of d.events.filter(e => e.type === 'ates' && now - e.t < 24 * 36e5 && e.value != null)) {
    const v = Number(e.value);
    if (e.who === 'anne') {
      if (v >= 38) out.push({ level: 'red', title: `Annenin ateşi ${v} °C (${hm(e.t)})`, body: 'Doğum sonrası ateş enfeksiyon belirtisi olabilir: doktorunuzu arayın.' });
      continue;
    }
    if (v >= 38 && days !== null && days < 90) out.push({ level: 'red', title: `Bebeğin ateşi ${v} °C (${hm(e.t)})`, body: '3 aydan küçük bebekte 38 °C ve üzeri ateş acildir: hemen doktora/acile. Acil: 112.' });
    else if (v >= 38) out.push({ level: 'red', title: `Bebeğin ateşi ${v} °C`, body: 'Doktorunuzu arayın; 30–60 dk sonra tekrar ölçüp kaydedin.' });
    else if (v >= 37.5) out.push({ level: 'amber', title: `Vücut ısısı ${v} °C (sınırda)`, body: 'Fazla giydirmeyin, 30 dk sonra tekrar ölçün.' });
    else if (v < 36) out.push({ level: 'red', title: `Vücut ısısı düşük: ${v} °C`, body: 'Bebeği ısıtın, tekrar ölçün; düşük kalırsa doktora başvurun.' });
  }
  for (const m of d.meds.filter(m => m.active && !medEnded(m))) {
    const { next } = medNext(d, m);
    const mins = (next - now) / 6e4;
    const who = m.who === 'anne' ? 'Anne: ' : 'Bebek: ';
    if (mins < 0) out.push({ level: 'red', title: `${who}${m.name} gecikti`, body: `${Math.round(-mins)} dk önce verilmesi gerekiyordu (${hm(next)}).`, med: m.id });
    else if (mins <= 45) out.push({ level: 'amber', title: `${who}${m.name} saat ${hm(next)}`, body: `${Math.round(mins)} dk kaldı · ${m.dose}`, med: m.id });
  }
  const feeds = d.events.filter(e => (e.type === 'mama' || e.type === 'emzirme') && e.who !== 'anne').sort((a, b) => b.t - a.t);
  const lim = (d.settings.feedH || 3) * 36e5;
  if (feeds[0] && now - feeds[0].t > lim) out.push({ level: 'amber', title: `Son beslenme ${ago(feeds[0].t)}`, body: 'Yenidoğan genellikle 2–3 saatte bir beslenir.' });
  const wet = d.events.filter(e => e.type === 'bez' && /ıslak|ikisi/i.test(e.detail || '') && now - e.t < 24 * 36e5).length;
  if (days !== null && days >= 5 && d.events.some(e => e.type === 'bez') && wet < 6)
    out.push({ level: 'info', title: `Son 24 saatte ${wet} ıslak bez`, body: '5. günden sonra günde 6+ ıslak bez beklenir; azsa doktora danışın.' });
  for (const t of d.tasks.filter(t => !t.done && t.due)) {
    const dd = dayDiff(t.due!);
    if (dd < 0) out.push({ level: 'red', title: t.title, body: `Tarihi geçti (${longDay(t.due!)})`, task: t.id });
    else if (dd <= t.remind) out.push({ level: dd <= 2 ? 'amber' : 'info', title: t.title, body: dd === 0 ? 'Bugün' : `${dd} gün kaldı · ${longDay(t.due!)}`, task: t.id });
  }
  const rank = { red: 0, amber: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

/** Doğum tarihine göre Türkiye için önerilen evrak/izin/aşı/kontrol listesi */
export function seedTasks(birth: number): Omit<Task, 'id'>[] {
  const b = new Date(birth);
  const at = (days: number) => ymd(new Date(b.getFullYear(), b.getMonth(), b.getDate() + days));
  const mo = (months: number) => ymd(new Date(b.getFullYear(), b.getMonth() + months, b.getDate()));
  const T = (title: string, cat: Cat, due: string, remind: number, note = ''): Omit<Task, 'id'> => ({ title, cat, due, remind, done: false, note });
  return [
    T('Babalık izni: doğum belgesini işverene ilet', 'izin', at(4), 2, 'Özel sektörde 5 gün, memurlarda 10 gün ücretli izin. Güncel mevzuatı İK ile doğrulayın.'),
    T('Bebek ve anne ilk hafta kontrolü (3–5. gün)', 'saglik', at(4), 2, 'Kilo, sarılık, emzirme; anne için dikiş/kanama kontrolü.'),
    T('Topuk kanı taraması (hastanede alınmadıysa)', 'saglik', at(5), 2, 'Aile sağlığı merkezinde alınır; sonucu takip edin.'),
    T('Aile hekimine kayıt ve ilk muayene', 'saglik', at(7), 3, 'Nüfus kaydından sonra genelde annenin aile hekimine atanır.'),
    T('Annenin doğum sonrası izin bitiş tarihini İK ile netleştir', 'izin', at(11), 5, 'Toplam 16 hafta; doğum öncesi kullanılmayan süre sonraya eklenir. Değişiklikleri İK/SGK ile doğrulayın.'),
    T('İşitme taraması (yapılmadıysa)', 'saglik', at(14), 5),
    T('D vitamini başlangıcını aile hekimine sor', 'saglik', at(14), 5, 'Dozu hekim belirler; başlanınca İlaçlar’a ekleyin.'),
    T('2. hafta kontrolü (doğum kilosuna dönüş)', 'saglik', at(14), 4),
    T('Nüfus kaydı / doğum bildirimi kontrolü', 'evrak', at(30), 10, 'Yasal süre 30 gün. e-Devlet’te kaydı kontrol edin.'),
    T('Bebeğe kimlik kartı başvurusu', 'evrak', at(30), 7, 'Randevu: e-Devlet / nvi.gov.tr.'),
    T('SGK emzirme ödeneği başvurusu', 'izin', at(30), 10, 'e-Devlet SGK veya SGK il müdürlüğü.'),
    T('Devlet doğum yardımı başvurusu', 'izin', at(30), 10, 'e-Devlet “Doğum Yardımı Başvurusu”; güncel şartları kontrol edin.'),
    T('Hepatit B 2. doz (1. ay sonu)', 'asi', mo(1), 7, '1. doz doğumda yapılmış olmalı; aşı kartını kontrol edin.'),
    T('1. ay bebek kontrolü', 'saglik', mo(1), 5),
    T('Bebeğin SGK hak sahipliği (GSS) kaydını kontrol et', 'evrak', at(34), 7, 'e-Devlet “Hak Sahipliği” ekranı.'),
    T('Kalça ultrasonu (4–6. hafta)', 'saglik', at(35), 10, 'Aile hekiminden sevk/randevu.'),
    T('Annenin doğum sonrası rapor parasını kontrol et', 'izin', at(39), 7, 'e-Devlet “İş Göremezlik Ödemesi”; IBAN bildirimi gerekebilir.'),
    T('Anne lohusa kontrolü (6. hafta)', 'saglik', at(42), 7),
    T('İşe dönüş kararı: yarım çalışma ödeneği / ücretsiz izin / süt izni', 'izin', at(56), 30, 'İzin bitmeden işverene yazılı bildirim. Süt izni: 1 yaşına kadar günde 1,5 saat.'),
    T('2. ay aşıları: BCG, 5’li karma, KPA', 'asi', mo(2), 10, 'Sağlık Bakanlığı takvimi; aile hekimiyle doğrulayın.'),
    T('4. ay aşıları: 5’li karma, KPA', 'asi', mo(4), 10, 'Demir desteği genelde 4. ayda başlar; hekime sorun.'),
    T('6. ay aşıları: 5’li karma, Hepatit B 3, OPA', 'asi', mo(6), 10),
  ];
}

/** Belirtiye göre genel, güvenli bakım bilgisi (tanı değildir) */
export const ADVICE: { k: string; red: string; home: string }[] = [
  { k: 'Ateş', red: '3 aydan küçükte 38 °C ve üzeri; 36 °C altı; uyandırılamama, emmeme, morarma, nöbet.', home: 'Doğru ölçün (koltuk altı/rektal), fazla giydirmeyin, sık emzirin. Ateş düşürücüyü yalnızca hekimin kiloya göre söylediği dozda verin. 30–60 dk sonra tekrar ölçüp kaydedin.' },
  { k: 'Kusma', red: 'Yeşil/safralı ya da kanlı kusma, fışkırır tarzda tekrarlayan kusma, 6 saattir ıslak bez yok, çökük fontanel.', home: 'Az az ve sık besleyin, besleme sonrası 20–30 dk dik tutun. Gazı çıkarın. Kaç kez olduğunu kaydedin.' },
  { k: 'İshal', red: 'Kanlı dışkı, ateşle birlikte ishal, idrar azalması, halsizlik.', home: 'Emzirmeye/mamaya devam edin. Islak bezleri sayın; pişikten korumak için bezi sık değiştirip bariyer krem sürün.' },
  { k: 'Sarılık', red: 'İlk 24 saatte başlayan, dizlerin altına/avuç-tabana yayılan sarılık; emmeme, aşırı uyku, açık renkli (beyazımsı) dışkı.', home: 'Sık besleyin (günde 8–12). Bilirubin ölçümü istendiyse sonucu Tahliller’e girin. Güneşe çıkarmak tedavi yerine geçmez.' },
  { k: 'Öksürük / burun tıkanıklığı', red: 'Dakikada 60’tan hızlı nefes, göğüs altında çekilme, hırıltı, morarma, beslenememe.', home: 'Serum fizyolojik damla ve burun aspiratörü, beslemeden önce. Ortamı nemli tutun; sırtüstü yatırın.' },
  { k: 'Gaz / kolik', red: 'Ateş, kusma veya beslenmeme ile birlikte saatlerce süren ağlama; karında şişlik.', home: 'Besleme arasında gaz çıkarma, saat yönünde karın masajı, bisiklet hareketi, kucakta sallama, sakin ortam.' },
  { k: 'Döküntü', red: 'Bastırınca solmayan mor-kırmızı noktalar (bardak testi), ateşle birlikte döküntü, su toplayan yaralar.', home: 'Pişik için bezi sık değiştirin, havalandırın, çinkolu bariyer krem. Yenidoğan sivilcesi ve beneklenmesi çoğunlukla zararsızdır.' },
  { k: 'Az emme / uyuklama', red: 'Uyandırılamama, 2 beslenmeyi üst üste atlama, gevşeklik, 6 saattir ıslak bez yok.', home: 'Günde 8–12 beslenme hedefleyin; 3 saati geçmeden uyandırın. Beslenme ve bezleri kaydedin.' },
];
