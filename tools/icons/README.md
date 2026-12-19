# Simge kütüphanesini yeniden üretme

`icons/lib/` altındaki JSON dosyaları bu betiklerle üretilir. Yalnızca kategori eklerken, simge
değiştirirken ya da şablonlara yeni simge koyarken gerekir; uygulamanın çalışması için gerekmez.

## Kaynak setler (bir kez indirilir)

Betikler bu klasörde, açılmış Iconify paketlerini arar:

```sh
cd tools/icons
npm pack @iconify-json/mdi @iconify-json/fluent-emoji-high-contrast @iconify-json/material-symbols \
         @iconify-json/game-icons @iconify-json/ph @iconify-json/healthicons @iconify-json/emojione-monotone
for p in mdi fluent-emoji-high-contrast; do mkdir -p x_iconify-json-$p && tar xzf iconify-json-$p-*.tgz -C x_iconify-json-$p; done
mkdir -p x_ms && tar xzf iconify-json-material-symbols-*.tgz -C x_ms
for p in game-icons ph healthicons emojione-monotone; do mkdir -p x_$p && tar xzf iconify-json-$p-*.tgz -C x_$p; done
```

İndirilen paketler büyüktür ve depoya girmez. İndirilmemiş bir setin simgeleri "bulunamadı" diye
listelenir. Lisanslar: `icons/lib/LISANSLAR.md`.

Açık setlerde bulunmayan kiler malzemeleri (tane karabiber, mercimek, nohut, pirinç, bulgur, çubuk
tarçın, yıldız anason, karanfil, ceviz) `own.py` içinde çizilir; `python3 own.py` bunları `own.json`'a
yazar ve `build.py` `o:` önekiyle okur.

## Üretme

```sh
cd tools/icons
python3 build.py                 # yalnızca denetler: bulunamayan ve uygunsuz simgeleri listeler
python3 build.py ../../icons/lib # kategori dosyalarını ve index.json'u yazar
python3 sablon.py ../..          # şablonların kullandığı simgeleri icons/lib/sablon.json'a toplar
```

- `cats.py`: kategoriler ve simgeler. Biçim `kaynak:ad=Türkçe etiket` (önekler dosyanın başında).
  Çerçeveli hazır işaret: `m:ad@ban=Etiket`. Aynı çizimi birden çok adla listelemek için
  `o:peppercorns#karabiber=Karabiber`; çizim dosyaya bir kez yazılır.
- `js/templates.js` içine yeni bir simge anahtarı (`I('m:...')`) eklediyseniz `sablon.py`'yi yeniden çalıştırın.
- Kategori ekleyince `sw.js` içindeki önbellek adını (`CACHE`) bir artırın ki telefonlar yeni dosyaları alsın.
