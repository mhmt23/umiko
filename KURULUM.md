# Umiko: kurulum ve mağazaya gönderme

Expo (React Native) ile yazıldı; Android ve iPhone’da çalışır. Herkes e-posta ve şifreyle
hesap açar; kayıtlar hesapta (Supabase, Frankfurt) saklanır, telefonda da bir kopyası durur,
bu yüzden internet yokken de çalışır. Anne ve baba **Ayarlar → Hesap ve aile** bölümündeki
davet koduyla aynı kayıtları paylaşır. Hatırlatmalar telefonun içinde planlanır.

## 1. Sunucu (Supabase) — bir kez

1. https://supabase.com adresinde ücretsiz hesap açın → **New project**.
   - Ad: `umiko`, Bölge: **Central EU (Frankfurt)**, güçlü bir veritabanı şifresi (bir yere not edin).
2. **SQL Editor → New query** → `supabase/schema.sql` dosyasının tamamını yapıştırın → **Run**.
3. **Project Settings → API** (veya *Connect*) bölümünden iki değeri alın ve proje klasöründe
   `.env` dosyasına yazın (`.env.example`’ı kopyalayın):
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_... (ya da "anon public" anahtarı)
   ```
   Bu anahtar herkese açık olabilir (uygulamanın içine zaten gömülür). **`service_role` / secret
   anahtarını asla buraya yazmayın.** Verileri koruyan, `schema.sql`’deki satır güvenlik kurallarıdır.
4. **Authentication → Sign In / Providers → Email**: *Enable email provider* açık,
   *Confirm email* açık, *Minimum password length* 8.
5. **Authentication → Emails → Templates**: uygulama bağlantı değil **6 haneli kod** kullanır.
   - *Confirm signup* gövdesi: `<p>Umiko doğrulama kodunuz: <b>{{ .Token }}</b></p>`
   - *Reset password* gövdesi: `<p>Umiko şifre sıfırlama kodunuz: <b>{{ .Token }}</b></p>`
   - Konu satırlarını da Türkçe yapın (ör. “Umiko doğrulama kodu”).
6. **E-posta gönderimi (yayına çıkmadan önce şart):** Supabase’in yerleşik e-postası yalnızca
   proje ekibindeki adreslere ve saatte birkaç taneye gider. Herkes kullanabilsin diye
   **Authentication → Emails → SMTP Settings**’e bir e-posta servisi bağlayın
   (ör. Resend ücretsiz plan: resend.com → alan adı doğrula → SMTP bilgilerini girin).
7. Ücretsiz Supabase projesi 7 gün hiç kullanılmazsa duraklar; panelden tek tıkla açılır.
   Uygulama her gün kullanıldıkça sorun olmaz.

## 2. Hemen denemek (Expo Go)

1. Telefona **Expo Go**’yu kurun.
2. Bu klasörde `npx expo start --tunnel` çalıştırıp QR kodu okutun.
3. Hesap açın, e-postadaki kodu girin. Eşinizin telefonunda ikinci hesabı açıp
   Ayarlar’daki aile koduyla katılın; bir telefonda girilen kayıt diğerinde görünmeli.

## 3. Mağazalara gönderme

### Gerekenler (bir kez, sizin adınıza açılmalı)
| | Ücret | Nerede |
|---|---|---|
| Expo hesabı | ücretsiz | https://expo.dev/signup |
| Supabase | ücretsiz plan | https://supabase.com |
| Google Play geliştirici hesabı | 25 $ (tek sefer) | https://play.google.com/console |
| Apple Developer Program | 99 $ / yıl | https://developer.apple.com/programs/ |

Kişisel Google Play hesaplarında, uygulama herkese açılmadan önce **en az 12 kişilik kapalı
testin 14 gün** sürmesi gerekir. Apple’da hesap onayı birkaç gün sürebilir.
İnceleme ekipleri için bir **demo hesap** hazırlayın (`docs/MAGAZA.md`).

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
| `src/supabase.ts` | Sunucu bağlantısı, Türkçe hata mesajları |
| `src/store.tsx` | Kayıtlar: telefondaki kopya + bulut eşitleme, aile, hesap |
| `src/notify.ts` | Bildirim planlama |
| `src/logic.ts` | Uyarı kuralları, Türkiye evrak/aşı listesi, belirti rehberi |
| `supabase/schema.sql` | Veritabanı tabloları ve güvenlik kuralları |
| `docs/` | Gizlilik politikası ve mağaza metinleri |

Uygulama tıbbi tanı koymaz; acil durumda 112.
