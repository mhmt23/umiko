# Umiko: kurulum ve mağazaya gönderme

Expo (React Native) ile yazıldı; Android ve iPhone’da çalışır. Herkes e-posta ve şifreyle
hesap açar; kayıtlar Umiko sunucusunda saklanır, telefonda da bir kopyası durur, bu yüzden
internet yokken de çalışır. Anne ve baba **Ayarlar → Hesap ve aile** bölümündeki davet koduyla
aynı kayıtları paylaşır. Hatırlatmalar telefonun içinde planlanır.

## 1. Sunucu (Railway) — kurulu

- Adres: https://umiko-production.up.railway.app (Railway projesi `umiko`, servis `umiko`, bölge Avrupa/Hollanda)
- Kod: `server/` (Fastify + Node 24 yerleşik SQLite). Veri: `/data/umiko.db` (Railway Volume),
  günlük yedek `/data/yedek/` (14 gün).
- Güncelleme (server klasöründe, Git Bash):
  ```bash
  cd server && npm test && MSYS_NO_PATHCONV=1 railway up --service umiko --ci
  ```
- Şifre sıfırlama e-posta istemez: hesap açılırken **kurtarma anahtarı** verilir
  (Ayarlar’dan yenilenebilir). E-posta servisi gerekmez.
- Uygulamayı başka sunucuya bağlamak için: `.env` → `EXPO_PUBLIC_API_URL=...`

## 2. Hemen denemek (Expo Go)

1. Telefona **Expo Go**’yu kurun.
2. Bu klasörde `npx expo start --tunnel` çalıştırıp QR kodu okutun.
3. Hesap açın, kurtarma anahtarını kaydedin. Eşinizin telefonunda ikinci hesabı açıp
   Ayarlar’daki aile koduyla katılın; bir telefonda girilen kayıt diğerinde 10 sn içinde görünür.

## 3. Mağazalara gönderme

### Gerekenler (bir kez, sizin adınıza açılmalı)
| | Ücret | Nerede |
|---|---|---|
| Expo hesabı | ücretsiz | https://expo.dev/signup |
| Google Play geliştirici hesabı | 25 $ (tek sefer) | https://play.google.com/console |
| Apple Developer Program | 99 $ / yıl | https://developer.apple.com/programs/ |

Kişisel Google Play hesaplarında, uygulama herkese açılmadan önce **en az 12 kişilik kapalı
testin 14 gün** sürmesi gerekir. Apple’da hesap onayı birkaç gün sürebilir.
İnceleme ekipleri için **demo hesap** hazır: `DEMO_HESAP.local.txt` (GitHub’a gönderilmez).

### Android (Google Play)
```powershell
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile production
```
1. Play Console’da **Uygulama oluştur** → ad: *Umiko: Bebek ve Anne Günlüğü*, dil Türkçe, ücretsiz.
2. İlk sürümde EAS’ın verdiği `.aab` dosyasını **Test → Dahili test**e elle yükleyin
   (Google ilk yüklemeyi elle ister). Sonraki sürümler: `npx eas-cli@latest submit -p android`.
3. Mağaza metinleri, veri güvenliği ve diğer formlar için `docs/MAGAZA.md`.

### iPhone (App Store)
```powershell
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios
```
EAS, Apple hesabınızla giriş yapmanızı ister; sertifikaları kendisi oluşturur, Mac gerekmez.
App Store Connect’te metinleri `docs/MAGAZA.md`’den doldurun ve incelemeye gönderin.

### Yeni sürüm
`app.json` içinde `version`’ı artırın (`1.0.1`), `ios.buildNumber` ve `android.versionCode`’u
birer artırın, sonra yukarıdaki build/submit komutlarını tekrarlayın.

## Gizlilik politikası
`docs/index.html` mağazaların istediği gizlilik politikasıdır (hesap silme bölümü dahil).
GitHub deposunda **Settings → Pages → Branch: main, /docs** ile yayınlanır.
İçindeki `ILETISIM_EPOSTASI` yerine iletişim e-postanızı yazın.

## Dosyalar
| Dosya | İçerik |
|---|---|
| `App.tsx` | Giriş kontrolü, üst başlık ve alt sekmeler |
| `src/screens/` | Giriş, Bugün, İlaçlar, Sağlık, Evrak, Ayarlar |
| `src/api.ts` | Sunucu bağlantısı, oturumun şifreli saklanması |
| `src/store.tsx` | Kayıtlar: telefondaki kopya + bulut eşitleme, aile, hesap |
| `src/notify.ts` | Bildirim planlama |
| `src/logic.ts` | Uyarı kuralları, Türkiye evrak/aşı listesi, belirti rehberi |
| `server/` | Umiko sunucusu (Railway): hesap, aile, eşitleme, testler |
| `docs/` | Gizlilik politikası ve mağaza metinleri |

Uygulama tıbbi tanı koymaz; acil durumda 112.
