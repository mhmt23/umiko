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

## 3. Mağazalara gönderme (Codemagic — önceki uygulamalarla aynı hat)

Hesaplar zaten var: Apple Developer (Team A3QH3Z7XRS), Google Play (“Musya Kooperatif”
geliştirici hesabı), Codemagic (mhmt23). Derleme `codemagic.yaml` ile Codemagic’te yapılır;
Mac veya EAS gerekmez. Paket kimliği iki mağazada da `com.booem3d.umiko`.

### Bir kez yapılacaklar (hesap sahibinin yapması gerekenler)
1. **Apple Developer → Identifiers → +** → App IDs → `com.booem3d.umiko` (ek yetenek gerekmez).
2. **Apple Developer → Profiles → +** → App Store Connect → `com.booem3d.umiko` → **mevcut**
   Apple Distribution sertifikasını seçin (3/3 dolu, yenisini üretmeyin) → ad: `Umiko App Store`.
3. **App Store Connect → Uygulamalar → +** → ad *Umiko: Bebek ve Anne Günlüğü*, dil Türkçe,
   paket `com.booem3d.umiko`, SKU `umiko`. Uygulama Bilgileri’ndeki **Apple Kimliği**’ni
   `codemagic.yaml` → `APP_STORE_APPLE_ID`’ye yazın.
4. **Google Play Console → Uygulama oluştur** → *Umiko: Bebek ve Anne Günlüğü*, Türkçe, Uygulama, Ücretsiz.
   (Geliştirici adı hesap geneli “Musya Kooperatif” görünür.)
5. **Android yükleme anahtarı:** bir kez üretip Codemagic → Code signing → Android keystores’a
   `umiko_upload` adıyla yükleyin (parolayı kimseyle paylaşmayın, kaybetmeyin):
   ```powershell
   keytool -genkeypair -v -keystore umiko_upload.jks -alias umiko -keyalg RSA -keysize 2048 -validity 10000
   ```
6. **Codemagic → Applications → Add application** → GitHub `mhmt23/umiko` → yapılandırma: `codemagic.yaml`.
   **Code signing → iOS provisioning profiles → Fetch profiles** → `Umiko App Store` profilini alın.

### Her yayında
1. `app.json` sürümünü değil, **etiketi** belirleyin: `git tag umiko-v1.0.0 && git push --tags`
   (sürüm adı etiketten, derleme numaraları otomatik).
2. Codemagic → Umiko → **Start new build → Build tag** → etiketi seçin → önce `umiko-ios`,
   sonra `umiko-android` (ikisi hep aynı etiketten).
3. iOS kendiliğinden TestFlight’a (dahili test) gider. Android `.aab` dosyasını Play Console →
   Test etme → Dahili/Kapalı test → Yeni sürüm’e sürükleyin.
4. Kişisel Play hesabı: üretime çıkmadan önce **12 test kullanıcısı, 14 gün** kapalı test şartı.
5. Mağaza metinleri, veri güvenliği formları, demo hesap: `docs/MAGAZA.md`.

## Gizlilik politikası
`docs/index.html` mağazaların istediği gizlilik politikasıdır (hesap silme bölümü dahil).
GitHub deposunda **Settings → Pages → Branch: main, /docs** ile yayınlanır.
İletişim e-postası: booem3d@gmail.com.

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
