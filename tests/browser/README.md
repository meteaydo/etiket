# Tarayıcı testleri

Uygulamayı telefon boyutunda bir Chrome penceresinde açıp dokunarak dener. Gerçek yazıcı gerekmez:
`mock_bt.js` sahte bir Bluetooth yazıcısı sağlar ve gönderilen baytları kaydeder.

## Kurulum (bir kez)

```sh
pip install playwright pillow
python3 -m playwright install chromium
```

Bilgisayardaki Chrome'u kullanmak için `CHROME` değişkenine yolunu verin, örneğin macOS'ta:
`CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.

## Çalıştırma

```sh
tests/browser/run_all.sh          # hepsi (yaklaşık 10 dakika)
python3 tests/browser/template_test.py   # tek bir test
node tests/logic.test.mjs         # tarayıcısız mantık testleri
node tests/drivers.test.mjs       # yazıcı sürücüleri, sahte yazıcılarla
node tests/ble-native.test.mjs    # Android Bluetooth katmanı, sahte eklentiyle
```

Her test kendi küçük web sunucusunu açar; ayrıca bir şey başlatmak gerekmez. Testler çalışırken bu
klasöre ekran görüntüleri (`*.png`) yazar; bunlar depoya girmez.

| Dosya | Neyi dener |
|---|---|
| `mobile_test.py` | genel akış: sekmeler, öge ekleme, sürükleme, sahte yazıcıya baskı |
| `edit_test.py`, `group_test.py`, `touch_rot_test.py` | silme, geri alma, kopyalama, çoklu seçim, gruplama, döndürme |
| `inline_test.py`, `textbox_test.py` | etiket üzerinde yazı düzenleme, yazıyı saran kutu, alt satıra inme |
| `icon_test.py`, `fav_test.py`, `offline_test.py` | simge kütüphanesi, favoriler, çerçeveler, çevrimdışı çalışma |
| `design_test.py`, `close_test.py` | tasarım kaydetme, etiketi kapatma, Ekle menüsü |
| `template_test.py` | bütün şablonların altı etiket boyutunda taşmadan yerleşmesi, şablon penceresi |
| `grid_zoom_test.py` | şablon listesinde satırda üç şablon; şablon ve simge listelerini iki parmakla ve Ctrl + tekerlekle büyütme |
| `sheet_test.py` | kartların açılış yüksekliği, üst kenardan boyutlandırma, etiket alanının kartın üstüne sığması, şablon araması |
| `native_test.py` | Android kabuğu (sahte Capacitor eklentileriyle): yazıcı seçme penceresi, kayıtlı yazıcıya pencere açmadan bağlanma, baskı, izin, geri tuşu |
| `image_test.py` | görsel kırpma, siyah-beyaz yöntemleri |
| `printer_test.py`, `reset_test.py`, `smooth_test.py`, `zoom_font_test.py` | yazıcı adı ve kalibrasyon, sıfırlama, önizleme, yakınlaştırma ve yazı tipleri |
| `models_test.py` | yazıcı modeli seçimi, Bluetooth adından tanıma, Phomemo D30, Niimbot ve kedi yazıcıya baskı (sahte yazıcılarla) |
