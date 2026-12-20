# Label Maker: Android uygulaması

Web uygulamasının (Etiket Yazıcı) aynısı, Android uygulaması olarak. Kabuk [Capacitor](https://capacitorjs.com)
ile kurulur; yazıcıya Android'in kendi Bluetooth'uyla bağlanır
([@capacitor-community/bluetooth-le](https://github.com/capacitor-community/bluetooth-le)).
Tasarım ekranı, şablonlar, simgeler ve yazıcı sürücüleri web uygulamasıyla aynı dosyalardır.

| | |
| --- | --- |
| Uygulama adı | Label Maker |
| Paket adı | `com.meteaydo.labelmaker` (Play'de yayınlandıktan sonra değiştirilemez) |
| Hedef Android | API 36 (Android 16), en düşük API 24 (Android 7) |
| Depo dalı | `android` |

## Mac'te ilk kurulum

1. **Android Studio**'yu kurun: https://developer.android.com/studio. İçinde Java 21 ve Android SDK gelir.
   İlk açılışta kurulum sihirbazının önerdiği SDK bileşenlerini kabul edin.
2. **Node.js 22 veya üstü** gerekir. Terminalde `node -v` ile bakın; yoksa https://nodejs.org adresinden
   "LTS" sürümünü kurun.
3. Proje klasöründe (bu depo) bağımlılıkları kurun:
   ```sh
   cd ~/dev/phomemo
   git checkout android
   npm install
   ```

## Her değişiklikten sonra

```sh
npm run sync    # web dosyalarını www/ klasörüne kopyalar ve Android projesine aktarır
npm run open    # Android Studio'da açar
```

Android Studio'da telefonu USB ile bağlayıp (telefonda Geliştirici seçenekleri › USB hata ayıklama açık)
yeşil ▶ düğmesine basın. Uygulama telefona kurulup açılır.

Komut satırından doğrudan telefona kurmak için: `npm run android`.

## Play için paket (AAB)

1. Android Studio › **Build › Generate Signed App Bundle or APK › Android App Bundle**.
2. İlk seferde **Create new** ile imza anahtarı oluşturun. Anahtar dosyasını (`.jks`) ve şifresini
   **depoya koymayın**, güvenli bir yerde yedekleyin: kaybolursa Play'deki uygulama güncellenemez
   (Play App Signing açıksa Google'dan yükleme anahtarı sıfırlatılabilir).
3. **release** seçip bitirin. Paket `android/app/release/app-release.aab` olarak çıkar; Play Console'a bu yüklenir.
4. Her yeni sürümde `android/app/build.gradle` içindeki `versionCode`'u bir artırın
   (`versionName` kullanıcıya görünen sürüm adıdır, ör. "1.1").

## GitHub'da otomatik derleme

`android` dalına her gönderimde GitHub Actions uygulamayı derler (`.github/workflows/android.yml`) ve
sonucu **taslak** bir GitHub sürümüne (Releases) yükler. Taslak sürümleri yalnızca depo sahibi görür.

- `label-maker-…-deneme-N.apk`: telefona doğrudan kurulan deneme sürümü (hata ayıklama imzalı, Play'e yüklenmez).
- `label-maker-…-N.aab`: Play'e yüklenecek paket; yalnızca imza anahtarı eklendiyse üretilir.
- `build.log`: derleme kaydı.

Her derleme bir üst `versionCode` alır (derleme numarası), Play'in istediği gibi.

## İmza anahtarı

Play'e yüklenen paket sizin yükleme anahtarınızla imzalanır. Anahtarı siz oluşturur ve saklarsınız;
depoya girmez (`.gitignore` `*.jks` ve `keystore.properties` dosyalarını dışarıda tutar).

1. Android Studio › **Build › Generate Signed App Bundle or APK › Create new** ile bir anahtar oluşturun
   (ya da Terminal'de `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`).
   Dosyayı ve şifresini güvenli bir yerde yedekleyin.
2. Yerel derleme için `android/keystore.properties` dosyası oluşturun:
   ```
   storeFile=/Users/meteaydo/anahtarlar/upload.jks
   storePassword=…
   keyAlias=upload
   keyPassword=…
   ```
3. GitHub'da derlemek için depoda **Settings › Secrets and variables › Actions** bölümüne dört gizli değişken ekleyin:
   `LM_KEYSTORE_BASE64` (Terminal'de `base64 -i upload.jks | pbcopy` ile kopyalanır), `LM_KEYSTORE_PASSWORD`,
   `LM_KEY_ALIAS`, `LM_KEY_PASSWORD`. Bundan sonraki her derlemede imzalı AAB da çıkar.

Play'de uygulamayı oluştururken **Play App Signing** açık kalsın: Google asıl imzayı kendisi saklar, yükleme
anahtarınız kaybolursa sıfırlatılabilir.

## Dosyalar

```
package.json              Capacitor ve eklenti sürümleri, npm komutları
capacitor.config.json     uygulama adı, paket adı, durum çubuğu ayarı
tools/android/build-www.mjs   web dosyalarını www/ klasörüne kopyalar, capacitor.js'i ekler
js/ble-native.js          Android Bluetooth'unu Web Bluetooth biçiminde sunar; yazıcı seçme akışı
android/                  Android Studio projesi (izinler: app/src/main/AndroidManifest.xml)
www/, node_modules/       üretilir, depoda yoktur
```

## Web uygulamasından farkları

- Yazıcı seçme penceresini uygulama kendisi çizer. Daha önce bağlanılan yazıcı açıksa pencere hiç açılmadan
  ona bağlanılır.
- İzinler: Android 12 ve sonrasında yalnızca "Yakındaki cihazlar" istenir (konum istenmez);
  Android 11 ve öncesinde Bluetooth taraması için konum izni gerekir.
- Geri tuşu önce açık pencereyi kapatır; açık bir şey yoksa uygulamayı arka plana alır.
- Başlıkta "Label Maker" yazar; tarayıcıya özgü uyarılar (Chrome, Brave, ana ekrana ekleme) görünmez.
- Dosyalar telefonda olduğu için önbellek (service worker) kullanılmaz.
- PDF indirilmez: uygulamanın geçici klasörüne yazılır ve Android'in paylaşma penceresi açılır
  (`@capacitor/filesystem` ve `@capacitor/share` eklentileri). Ek izin gerekmez.

## Testler

```sh
node tests/ble-native.test.mjs                    # Android Bluetooth katmanı, sahte eklentiyle
CHROME=... python3 tests/browser/native_test.py   # uygulama, Android kabuğundaymış gibi
```

Bunlar gerçek telefonu ve yazıcıyı denemez. Android'de paket boyutu ve gönderim hızı tarayıcıdan farklı
davranabilir; sorun olursa Ayarlar › Yazıcı › Gelişmiş'teki bağlantı günlüğüne bakın.
