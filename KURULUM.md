# Bebek Takip: kurulum ve mağazaya gönderme

Expo (React Native) ile yazıldı; Android ve iPhone’da çalışır. Kayıtlar yalnızca telefonda
saklanır, hesap ve internet gerekmez. Hatırlatmalar telefonun içinde planlanır; uygulama
kapalıyken de gelir. Telefonlar arasında kayıt aktarmak için **Ayarlar → Yedek** kullanılır.

## 1. Hemen denemek (Expo Go)

1. Telefona **Expo Go**’yu kurun.
2. Bu klasörde `npx expo start --tunnel` çalıştırıp QR kodu okutun.

## 2. Mağazalara gönderme

### Gerekenler (bir kez, sizin adınıza açılmalı)
| | Ücret | Nerede |
|---|---|---|
| Expo hesabı | ücretsiz | https://expo.dev/signup |
| Google Play geliştirici hesabı | 25 $ (tek sefer) | https://play.google.com/console |
| Apple Developer Program | 99 $ / yıl | https://developer.apple.com/programs/ |

Kişisel Google Play hesaplarında, uygulama herkese açılmadan önce **en az 12 kişilik kapalı
testin 14 gün** sürmesi gerekir. Apple’da hesap onayı birkaç gün sürebilir.

### Android (Google Play)
```powershell
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile production
```
1. Play Console’da **Uygulama oluştur** → ad: *Bebek Takip: Aile Günlüğü*, dil Türkçe, ücretsiz.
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
`docs/index.html` mağazaların istediği gizlilik politikasıdır. GitHub deposunda
**Settings → Pages → Branch: main, /docs** ile yayınlanır (gizli depoda Pages ücretli plan ister).

## Dosyalar
| Dosya | İçerik |
|---|---|
| `App.tsx` | Üst başlık ve alt sekmeler |
| `src/screens/` | Bugün, İlaçlar, Sağlık, Evrak, Ayarlar |
| `src/notify.ts` | Bildirim planlama |
| `src/store.tsx` | Telefonda saklama, yedek |
| `src/logic.ts` | Uyarı kuralları, Türkiye evrak/aşı listesi, belirti rehberi |
| `docs/` | Gizlilik politikası ve mağaza metinleri |

Uygulama tıbbi tanı koymaz; acil durumda 112.
