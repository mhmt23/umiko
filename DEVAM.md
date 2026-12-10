# Devir notu — yeni Claude oturumu için

Yeni oturumda: **"DEVAM.md'yi oku ve kaldığımız yerden devam et."**

## Proje
**Umiko: Bebek ve Anne Günlüğü** — bebek ve anne takibi için Expo (React Native) telefon uygulaması.
- Expo SDK 58, React Native 0.88, TypeScript. Expo Router yok; App.tsx içinde giriş kapısı + basit sekme çubuğu.
- Sekmeler: Bugün (24 saat kadranı, hızlı kayıt, uyarılar), İlaçlar (bebek + anne), Sağlık (ateş grafiği, semptom rehberi, tahliller), Evrak (22 görev), Ayarlar (hesap ve aile dahil).
- **Hesap + kendi sunucumuz (kullanıcı kararı, 10.12.2026):** önceki uygulamalar gibi Railway. Supabase denendi, kullanıcı “sunucuyu ben açmayayım, önceki uygulamalar gibi olsun” dedi → kaldırıldı.
  - Sunucu `server/` → https://umiko-production.up.railway.app (Railway projesi/servis `umiko`, mhmt23 çalışma alanı, bölge europe-west4, Volume `/data`).
  - Fastify 5 + `node:sqlite` (`/data/umiko.db`), scrypt şifre, Bearer oturum (sha256 saklanır), aile davet kodu (8 hane), kayıt eşitleme `POST /api/sync` (global seq), günlük yedek 14 gün. Testler: `cd server && npm test` (8/8).
  - Deploy: `cd server && MSYS_NO_PATHCONV=1 railway up --service umiko --ci` (Git Bash’te MSYS_NO_PATHCONV şart).
  - E-posta gönderimi YOK: şifre sıfırlama kurtarma anahtarıyla (kayıtta gösterilir, Ayarlar’dan yenilenir).
- Uygulama tarafı: `src/api.ts` (oturum expo-secure-store’da), `src/store.tsx` (telefonda kopya `umiko.cache.v3` + bekleyen kuyruk `umiko.outbox.v3`, 10 sn’de bir eşitleme), `src/screens/Login.tsx`, Ayarlar → Hesap ve aile (kod, katıl/ayrıl, şifre değiştir, yeni kurtarma anahtarı, çıkış, hesap silme).
- Hesapsız eski sürüm verisi (`bebek.data.v1`) ilk girişte hesaba aktarılır.
- Bildirimler: expo-notifications ile yerel (src/notify.ts), en fazla 60 adet.
- Kimlikler: iOS bundle ve Android package `com.booem3d.umiko` (diğer uygulamalarla aynı düzen), slug `umiko`, sürüm 1.0.0.
- **Mağaza hattı: EAS değil Codemagic** (önceki uygulamalarla aynı: mhmt23 Codemagic, ASC anahtarı `MUSYA_ASC`, mevcut `wrs_car_distribution` sertifikası — Apple Distribution 3/3 dolu, yenisini üretme; Play “Musya Kooperatif” kişisel hesap). `codemagic.yaml`: `umiko-ios` (TestFlight dahili) + `umiko-android` (AAB, keystore `umiko_upload`), etiket `umiko-v*`. Ayrıntı: robloxoyun/.claude/skills/mobil-oyun-uret/references/yayin-hatti.md
- Depo: GitHub `mhmt23/umiko` (herkese açık, gizli bilgi yok). Gizlilik sayfası https://mhmt23.github.io/umiko/ (Pages, main /docs).
- Demo hesap (mağaza incelemesi): `DEMO_HESAP.local.txt` (gitignore), sunucuda örnek kayıtlarla dolu.

## Kalan işler
1. Telefonda dene: `npx expo start --tunnel` → Expo Go (iki hesapla aile paylaşımını dene).
2. KURULUM.md §3 “Bir kez yapılacaklar” (Apple App ID + profil, App Store Connect kaydı → APP_STORE_APPLE_ID, Play uygulaması, umiko_upload keystore, Codemagic’e depo ekleme).
3. `umiko-v1.0.0` etiketi → Codemagic’te iOS + Android derlemesi → TestFlight + Play dahili/kapalı test.
4. Ekran görüntüleri (demo hesapla), mağaza formları (docs/MAGAZA.md).

Not: Şifre/kimlik bilgisi girişlerini, ödemeleri ve mağaza hesaplarını kullanıcı kendisi yapar.
