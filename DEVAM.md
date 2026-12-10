# Devir notu — yeni Claude oturumu için

Yeni oturumda: **"DEVAM.md'yi oku ve kaldığımız yerden devam et."**

## Proje
**Umiko: Bebek ve Anne Günlüğü** — bebek ve anne takibi için Expo (React Native) telefon uygulaması.
- Expo SDK 58, React Native 0.88, TypeScript. Expo Router yok; App.tsx içinde giriş kapısı + basit sekme çubuğu.
- Sekmeler: Bugün (24 saat kadranı, hızlı kayıt, uyarılar), İlaçlar (bebek + anne), Sağlık (ateş grafiği, semptom rehberi, tahliller), Evrak (22 görev), Ayarlar (hesap ve aile dahil).
- **Hesap + bulut (kullanıcı kararı, 10.12.2026):** e-posta/şifre ile giriş (Supabase Auth, 6 haneli e-posta kodu ile doğrulama ve şifre sıfırlama). Kayıtlar `records` tablosunda aile bazında; aile davet kodu (8 hane) ile anne-baba aynı kayıtları görür. RLS ile her hesap yalnızca kendi ailesini görür. Hesap silme uygulama içinde.
- Çevrimdışı öncelikli: telefonda kopya (`umiko.cache.v2`) + bekleyen değişiklik kuyruğu (`umiko.outbox.v2`); bağlantı gelince gönderilir, Realtime ile anında gelir. Hesapsız eski sürüm verisi (`bebek.data.v1`) ilk girişte hesaba aktarılır.
- Bildirimler: expo-notifications ile yerel (src/notify.ts), en fazla 60 adet.
- Kimlikler: iOS bundle ve Android package `com.aile.umiko`, slug `umiko`, sürüm 1.0.0 / build 1.
- Depo: GitHub `mhmt23/umiko` (herkese açık; gizli bilgi yok — .env’de yalnızca publishable anahtar).

## Dosyalar
- `src/supabase.ts` (istemci, Türkçe hatalar), `src/store.tsx` (eşitleme, aile, hesap), `src/screens/Login.tsx`
- `supabase/schema.sql` — tablolar, RLS, RPC’ler (ensure_family, join_family, leave_family, new_invite_code, delete_account). PGlite ile test edildi.
- `docs/index.html` gizlilik politikası (hesap silme bölümü `#hesap-silme`), `docs/MAGAZA.md` mağaza metinleri ve formlar, `KURULUM.md` kurulum adımları.

## Kalan işler
1. Kullanıcı Supabase projesi açar (Frankfurt) → `schema.sql` çalıştırılır → `.env` doldurulur → e-posta şablonlarına `{{ .Token }}` → yayın öncesi özel SMTP (ör. Resend). Ayrıntı: KURULUM.md §1.
2. Telefonda dene: `npx expo start --tunnel` (iki hesapla aile paylaşımını dene).
3. `docs/index.html` içindeki `ILETISIM_EPOSTASI` yerine iletişim e-postası.
4. GitHub Pages: Settings → Pages → main /docs → `https://mhmt23.github.io/umiko/`.
5. Hesaplar (kullanıcı açar/öder): Expo, Google Play (25 $), Apple Developer (99 $/yıl). Demo hesap hazırlanır.
6. `npx eas-cli@latest login` → `build:configure` → android/ios production build → submit.
7. Ekran görüntüleri (demo hesap, örnek verilerle).

Not: Şifre/kimlik bilgisi girişlerini, ödemeleri ve hesap açmayı kullanıcı kendisi yapar.
