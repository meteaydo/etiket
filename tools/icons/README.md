# Simge kütüphanesini yeniden üretme

`icons/lib/` altındaki JSON dosyaları bu betiklerle üretilir. Yalnızca kategori eklerken, simge
değiştirirken ya da şablonlara yeni simge koyarken gerekir; uygulamanın çalışması için gerekmez.

## Kaynak setler (bir kez indirilir)

Betikler bu klasörde, açılmış Iconify paketlerini arar:

```sh
cd tools/icons
npm pack @iconify-json/mdi @iconify-json/fluent-emoji-high-contrast @iconify-json/material-symbols
mkdir -p x_iconify-json-mdi x_iconify-json-fluent-emoji-high-contrast x_ms
tar xzf iconify-json-mdi-*.tgz -C x_iconify-json-mdi
tar xzf iconify-json-fluent-emoji-high-contrast-*.tgz -C x_iconify-json-fluent-emoji-high-contrast
tar xzf iconify-json-material-symbols-*.tgz -C x_ms
```

İndirilen
paketler büyüktür ve depoya girmez. Lisanslar: `icons/lib/LISANSLAR.md`.

## Üretme

```sh
cd tools/icons
python3 build.py                 # yalnızca denetler: bulunamayan ve uygunsuz simgeleri listeler
python3 build.py ../../icons/lib # kategori dosyalarını ve index.json'u yazar
python3 sablon.py ../..          # şablonların kullandığı simgeleri icons/lib/sablon.json'a toplar
```

- `cats.py`: kategoriler ve simgeler. Biçim `kaynak:ad=Türkçe etiket` (m = Material Design Icons,
  f = Fluent Emoji High Contrast, s = Material Symbols). Çerçeveli hazır işaret: `m:ad@ban=Etiket`.
- `js/templates.js` içine yeni bir simge anahtarı (`I('m:...')`) eklediyseniz `sablon.py`'yi yeniden çalıştırın.
- Kategori ekleyince `sw.js` içindeki önbellek adını (`CACHE`) bir artırın ki telefonlar yeni dosyaları alsın.
