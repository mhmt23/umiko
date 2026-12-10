# Mağaza bilgileri (kopyala-yapıştır)

## Uygulama adı
- **Ad (30 karakter):** Umiko: Bebek ve Anne Günlüğü
- **Alt başlık (App Store, 30):** Mama, ilaç, ateş ve aşı takibi
- **Kısa açıklama (Play, 80):** Yenidoğan ve anne için mama, ilaç, ateş, aşı ve evrak takibi; aileyle ortak.

## Açıklama
Bebeğinizin ilk ayları için sade bir takip defteri. Beslenmeyi, bezi, uykuyu, ateşi ve ilaçları tek dokunuşla kaydedin; uygulama zamanı gelince sizi uyarsın. Anne ve baba kendi telefonundan aynı kayıtları görür.

- 24 saatlik günlük kadran: günün tüm kayıtları bir bakışta
- Aileyle ortak: eşiniz davet koduyla katılır, kayıtlar iki telefonda anında görünür
- İlaç planı: bebek ve anne için ayrı; doz saatinden 10 dk önce ve tam saatinde bildirim
- Beslenme hatırlatması: son beslenmeden belirlediğiniz süre geçince uyarı
- Ateş grafiği: son 72 saat; yüksek değerde tekrar ölçüm hatırlatması ve acil durum işaretleri
- Belirti rehberi: kusma, ishal, sarılık, öksürük, gaz, döküntü için acil işaretler ve evde yapılabilecekler
- Tahlil sonuçlarını saklama
- Evrak, izin, aşı ve kontrol listesi: doğum tarihine göre hazır liste, önceden hatırlatma
- Şifreli hesap: telefon değişse de kayıtlar kaybolmaz; internet yokken de çalışır
- Reklam yok, verileriniz satılmaz

Uygulama tıbbi tanı koymaz; bilgiler genel bilgilendirme amaçlıdır. Acil durumda 112’yi arayın.

## Anahtar kelimeler (App Store, 100 karakter)
bebek,yenidoğan,emzirme,mama,ilaç,ateş,aşı,hatırlatıcı,anne,bez,uyku,lohusa,aile,günlük

## Kategori
- App Store: Sağlık ve Fitness (ikincil: Yaşam Tarzı)
- Play: Ebeveynlik

## Gizlilik politikası URL’si
`https://mhmt23.github.io/umiko/`
Hesap silme sayfası (Play istiyor): `https://mhmt23.github.io/umiko/#hesap-silme`
> `docs/index.html` içindeki `ILETISIM_EPOSTASI` yerine mağazada da yazacağınız iletişim e-postasını koyun.

## App Store “App Privacy” (Uygulama Gizliliği)
**Data Collected** (Veri toplanıyor). Hepsi için: *Linked to the user* = Evet, *Used for tracking* = Hayır, amaç = **App Functionality**.
- Contact Info → **Email Address**
- Health & Fitness → **Health**
- User Content → **Other User Content** (notlar)
- Identifiers → **User ID**

## Play Console “Data safety” (Veri güvenliği)
- Kullanıcı verisi topluyor veya paylaşıyor mu? **Evet, topluyor.** Paylaşım: **Hayır** (Supabase hizmet sağlayıcıdır, “paylaşım” sayılmaz).
- Aktarım sırasında şifreli mi? **Evet**
- Kullanıcı veri silme isteyebilir mi? **Evet** (uygulama içinden ve e-postayla)
- Toplanan veriler (hepsi: zorunlu, amaç **Uygulama işlevselliği** ve **Hesap yönetimi**):
  - Kişisel bilgiler → **E-posta adresi**
  - Sağlık ve fitness → **Sağlık bilgileri**
  - Uygulama etkinliği → **Kullanıcı tarafından oluşturulan diğer içerikler**
- **Hesap silme:** Uygulama içinde: Ayarlar → Hesap ve aile → Hesabı sil. Web: yukarıdaki `#hesap-silme` bağlantısı.

## Play Console diğer formlar
- **Reklam içeriyor mu:** Hayır
- **Uygulama erişimi:** “Tüm işlevler kısıtlı” → aşağıdaki **demo hesap** bilgilerini girin.
- **Hedef kitle:** 18 yaş ve üzeri (ebeveynler). “Çocuklara yönelik” **değil**.
- **İçerik derecelendirmesi anketi:** şiddet/cinsellik/kumar yok. Kullanıcılar arası etkileşim: yalnızca davet koduyla katılan aile üyeleri kayıtları paylaşır, mesajlaşma yok.
- **Sağlık uygulaması beyanı (Health apps declaration):** “Medical / Health & fitness” altında “sağlık kayıtlarını tutan, tanı koymayan kişisel takip uygulaması”.
- **Kesin alarm izni (SCHEDULE_EXACT_ALARM):** gerekçe: “İlaç dozu hatırlatmaları kullanıcının belirlediği tam saatte gösterilir.”

## Demo hesap (Apple ve Google incelemesi için zorunlu)
Uygulama giriş istediği için inceleme ekibine çalışan bir hesap verilmeli:
1. Uygulamada `demo` amaçlı bir e-postayla hesap açın (ör. ayrı bir Gmail).
2. Ayarlar’dan örnek bebek adı/doğum tarihi girin, birkaç örnek kayıt ekleyin (gerçek bilgi değil).
3. E-posta ve şifreyi App Store Connect → *App Review Information → Sign-in required* ve Play Console → *Uygulama erişimi* bölümüne yazın.

## App Review notu (Apple)
Umiko is a baby and postpartum log for parents. Users sign in with email and password; records are stored in the user's account (Supabase, EU) so that two parents can share the same log by entering a family invite code (Settings → Hesap ve aile). A demo account is provided above. Account deletion is available in the app under Settings → Hesap ve aile → Hesabı sil and removes the account and, if the user is the last family member, all records. Health content is general guidance with clear "not a diagnosis, call 112 in an emergency" notices; the app does not provide diagnoses or medication dosing. Reminders use local notifications only. No ads, no tracking, no analytics.

## Ekran görüntüleri
- iPhone 6.9" (1320×2868) en az 3 adet
- Android telefon en az 2 adet (örn. 1080×1920)
Önerilen ekranlar: Giriş, Bugün (kadran + uyarılar), İlaçlar, Ateş grafiği, Evrak listesi, Ayarlar → aile kodu.
Demo hesaptaki örnek kayıtlarla çekin (gerçek bebek adı ve tarih olmadan).
