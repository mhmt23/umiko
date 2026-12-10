# Devir notu — yeni Claude oturumu için

Bu dosyayı yeni bilgisayardaki Claude oturumuna ver ve şunu yaz:
**"DEVAM.md'yi oku ve kaldığımız yerden devam et."**

## Proje
"Bebek Takip: Aile Günlüğü" — bebek ve anne takibi için Expo (React Native) telefon uygulaması.
- Expo SDK 58, React Native 0.88, TypeScript. Expo Router yok; App.tsx içinde basit sekme çubuğu.
- Sekmeler: Bugün (24 saat kadranı, hızlı kayıt, uyarılar), İlaçlar (bebek + anne), Sağlık (ateş grafiği, semptom rehberi, tahliller), Evrak (doğum izni, nüfus kaydı, aşılar vb. 22 görev), Ayarlar.
- Veriler yalnızca telefonda (AsyncStorage: `bebek.data.v1`, `bebek.prefs.v1`). **Senkron bilinçli olarak kaldırıldı** (kullanıcı istemedi). Telefonlar arası aktarım: Ayarlar → "Yedeği paylaş" / "Geri yükle" (JSON).
- Bildirimler: expo-notifications ile yerel planlı bildirimler (src/notify.ts), en fazla 60 adet (iOS 64 sınırı). Android'de SCHEDULE_EXACT_ALARM.
- Kimlikler: iOS bundle `com.aile.bebektakip`, Android package `com.aile.bebektakip`, sürüm 1.0.0 / build 1.

## Dosyalar
- `src/types.ts`, `src/logic.ts` (uyarı kuralları, görev listesi, semptom rehberi), `src/notify.ts`, `src/store.tsx`, `src/ui.tsx`, `src/sheets.tsx`, `src/screens/*`
- `app.json`, `eas.json` (production: Android app-bundle; submit Android internal/draft)
- `docs/index.html` — gizlilik politikası (TR+EN, veri toplanmıyor)
- `docs/MAGAZA.md` — mağaza metinleri, gizlilik/veri güvenliği form cevapları, inceleme notu
- `KURULUM.md` — hesaplar, EAS build/submit komutları, GitHub Pages

## Durum
Tamamlandı: kod, simgeler, mağaza ayarları, gizlilik sayfası, mağaza metinleri.
Kontroller geçti: `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor` (20/20), `npx expo export` (android+ios).
Henüz gerçek telefonda denenmedi.

## Kalan işler (kullanıcının son isteği: "GitHub'a ekle, App Store ve Play Store'a yükle")
1. `npm install` (node_modules zip'te yok).
2. Telefonda dene: `npx expo start` → Expo Go ile QR.
3. GitHub: kullanıcı `gh auth login` yapar, sonra
   `gh repo create bebek-takip --public --source . --push`
   (Herkese açık → GitHub Pages ücretsiz; Pages kaynağı: main /docs. Gizlilik linki: https://<kullanıcı>.github.io/bebek-takip/ — sonra docs/MAGAZA.md'ye yaz.)
   Gizli depo seçilirse gizlilik sayfası başka yerde yayınlanmalı.
4. Hesaplar (kullanıcı kendisi açar/öder): Expo (ücretsiz), Google Play (25 $), Apple Developer (99 $/yıl).
   Google kişisel hesap: üretime çıkmadan önce 12 test kullanıcısıyla 14 gün kapalı test şartı.
5. `npx eas-cli@latest login` → `npx eas-cli build:configure` (projectId app.json'a eklenir)
   → `npx eas-cli build --platform android --profile production`
   → `npx eas-cli build --platform ios --profile production`
   → `npx eas-cli submit --platform ios` / Android ilk yükleme Play Console'dan elle (Internal testing).
6. Ekran görüntüleri (örnek verilerle, gerçek bebek bilgisi olmadan).

Not: Şifre/kimlik bilgisi girişlerini, ödemeleri ve hesap açmayı kullanıcı kendisi yapar.
