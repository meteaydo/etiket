# Etiket Yazıcı

Phomemo, Niimbot, Marklife ve "kedi" mini yazıcılar gibi termal etiket yazıcılarına tarayıcıdan
Bluetooth ile bağlanıp etiket yazdıran web uygulaması. Kurulum, derleme ve sunucu tarafı yoktur;
her şey tarayıcıda çalışır.


**Android uygulaması:** aynı uygulama "Label Maker" adıyla Android uygulaması olarak da derlenir
(depoda `android` dalı). Kurulum ve derleme için [ANDROID.md](ANDROID.md).
## Açma

Uygulama şu adreste yayında, kurulum ya da komut gerekmez:

**https://meteaydo.github.io/etiket/**

- **Mac / Windows:** Chrome ya da Edge ile açın. Adres çubuğundaki "Yükle" simgesine
  (ya da menüden "Yayınla, kaydet ve paylaş > Sayfayı uygulama olarak yükle") tıklarsanız
  uygulama Dock'a / Launchpad'e simge olarak eklenir ve tek tıkla açılır.
- **Android:** Chrome ile açın, menüden "Ana ekrana ekle" ya da "Uygulamayı yükle"yi seçin.
  İlk bağlantıda Chrome "Yakındaki cihazlar" (eski sürümlerde konum) izni ister.
- **iPhone / iPad:** iOS'taki tarayıcılar Web Bluetooth desteklemez; tasarım yapılabilir
  ama yazdırılamaz.

Bir kez açıldıktan sonra internet olmadan da çalışır. Safari ve Firefox Web Bluetooth desteklemez.
Brave'de Web Bluetooth varsayılan olarak kapalıdır: Chrome kullanın ya da `brave://flags` sayfasında
"Web Bluetooth API"yi etkinleştirip Brave'i yeniden başlatın.

Yazıcı, Bluetooth listesinde "M108" diye değil seri numarasıyla (harf ve rakamlardan oluşan uzun bir
kod) görünür; bu adı yazıcı kendisi yayınlar ve listeyi tarayıcı çizdiği için uygulama değiştiremez.
İlk bağlantıdan sonra uygulama yazıcıyı hatırlar: listede yalnızca o yazıcı gösterilir ve **Ayarlar**
sayfasından ona kendi adınızı verebilirsiniz.

## Desteklenen yazıcılar

Model **Ayarlar › Yazıcı › Model** listesinden seçilir. "Otomatik" seçiliyken uygulama modeli
yazıcının Bluetooth adından tanır; tanıyamazsa (M108 gibi seri numarasıyla görünen yazıcılarda)
M108 ayarlarını kullanır. Kafa genişliği, hizalama ve ters çevirme ayarları her model için ayrı
saklanır.

| Model | Durum | Not |
| --- | --- | --- |
| Phomemo M108 | gerçek yazıcıyla denendi | |
| Phomemo M110 / M120 / M150 | deneysel | M108 ile aynı komutlar |
| Phomemo M200, M220, M221 / M250 | deneysel | 72-76 mm geniş kafa |
| Phomemo D30 / D35 / Q30 / Q30S | deneysel | dar şerit; etiket yatay tasarlanır, döndürülerek basılır |
| Niimbot B1 / B21 | deneysel | modeli yazıcıya sorarak doğru baskı sırasını seçer; Niimbot etiketi gerekir |
| Niimbot D11 / D110 | deneysel | dar şerit, döndürülerek basılır |
| Marklife P12 / P15 | deneysel | Phomemo P12 komutları; Marklife P50S desteklenmiyor |
| Kedi yazıcılar (GB01-GB03, MX05-MX11, YT01) | deneysel | düz termal kağıt, sürekli rulo |

"Deneysel" modellerin komutları açık kaynak projelerin belgelerinden yazıldı ve sahte yazıcılarla
test edildi, ama gerçek cihazla denenmedi. Baskı ters çıkarsa **Gelişmiş › Baskıyı ters çevir**,
başka bir sorun olursa **Bağlantı günlüğü** yardımcı olur.

Desteklenmeyenler: Niimbot'un 300 dpi modelleri (B1 Pro, B21 Pro, D11 Pro / H), Marklife P50S,
Brother, Dymo, Zebra ve klasik Bluetooth kullanan kargo etiketi yazıcıları. Tarayıcı yalnızca
Bluetooth LE yazıcılara bağlanabilir.

### Kalibrasyon: baskı sağa ya da sola kayık çıkıyorsa

Yazıcı kafası 48 mm'dir ve daha dar etiket bunun bir kısmını kaplar. Uygulamanın, kağıdın kafanın
neresinde durduğunu bilmesi gerekir. M108'de rulo sağa dayalı durur ve varsayılan ayar buna göredir
(40 mm etikette ölçüldü: sol kenar cetvelde 7,5 mm). Başka bir yazıcıda ya da baskı kayık çıkarsa
**Ayarlar › Yazıcı › Kalibre et**:

1. Rulonun yazıcıda nasıl durduğunu seçin: sola dayalı, ortada ya da sağa dayalı.
2. **Test etiketi yazdır**a dokunun. Etiketin üstüne bir cetvel, ortasına kesikli "orta" çizgisi basılır.
3. Çizgi etiketin tam ortasından geçene kadar **Sola / Sağa** düğmeleriyle 0,5 mm'lik adımlarla kaydırıp
   yeniden deneyin. İsterseniz etiketin sol kenarına denk gelen cetvel değerini yazıp tek seferde ayarlayın.

Rulo konumu doğru seçildiyse ayar bütün etiket genişliklerinde geçerlidir.

### Kendi bilgisayarınızda çalıştırmak (geliştirme için)

Web Bluetooth yalnızca `https://` ya da `http://localhost` adreslerinde çalışır, bu yüzden
`index.html` dosyasına çift tıklamak yetmez:

```bash
cd ~/dev/phomemo
python3 -m http.server 8000
```

Sonra `http://localhost:8000` adresini açın. Değişiklikleri yayına almak için depoya
`git push` yapmanız yeterli; GitHub Pages birkaç dakika içinde günceller.

## Kullanım

Arayüz önce telefon için tasarlandı: etiket üstte, ayarlar altta, sekmeler başparmağın altında.

1. Yazıcıyı açın. Telefondaki Print Master uygulamasına bağlıysa oradan bağlantıyı kesin;
   yazıcı aynı anda tek cihaza bağlanır.
2. Üstteki **Yazıcıya bağlan**'a dokunun, listeden yazıcıyı seçin (adı seri numarasıdır: harf ve rakamlardan oluşan uzun bir kod).
3. **Ayarlar** (dişli) sayfasından etiketin boyutunu ve kağıt türünü seçin. Alttaki **Ekle** düğmesinden
   metin, QR kod, barkod, görsel, simge ya da çerçeve ekleyin; menü düğmenin üstünde açılır.
4. Etiketteki bir ögeye dokununca **Düzenle** sekmesi açılır. Ögeyi sürükleyerek taşıyın,
   köşedeki yuvarlak tutamaçla boyutlandırın, − / + düğmeleriyle ince ayar yapın.
   Yazı yazarken klavye açıldığında ekranda yalnızca etiket ve yazdığınız alan kalır.
5. **Yazdır**'a dokunun.

**Yazıyı düzenleme:** seçili bir yazıya yeniden dokununca imleç yazının içinde belirir ve klavye
açılır; yazı doğrudan etiketin üzerinde değişir. Sol alttaki onay rozeti ya da boş bir yere dokunmak
yazmayı bitirir. **Ekle › Metin** yazıyı hemen yazmaya açar: "Yeni metin" seçili gelir, yazmaya
başlayınca yerini yazılan alır. Bir yazıya **çift dokunmak** onu yazının tümü seçili olarak açar;
yazarken kutuya çift dokunmak da tümünü seçer. Yazarken yazının bir yerine dokunmak imleci oraya
koyar; bir kelimenin üstünde parmağı yarım saniye basılı tutmak o kelimeyi seçer.

**Yazı kutusu:** kutu yazının kendisi kadardır; yazı uzadıkça genişler, kısaldıkça daralır. Köşedeki
tutamaç kutuyu değil **yazı boyunu** değiştirir. Etiketin genişliğine sığmayan yazı kendiliğinden alt
satıra iner (tek başına sığmayan sözcük harflerinden bölünür), böylece basılamayacak bir şey yazılmaz;
kendi satır sonunuzu Enter ile koyabilirsiniz. Hizalama, yazı uzarken hangi kenarın yerinde kalacağını
ve birden çok satırın birbirine göre nasıl dizileceğini belirler: sola hizalı yazı sağa doğru, sağa
hizalı sola doğru, ortalı yazı iki yana doğru uzar. Eski sürümde kaydedilmiş, ayrı kutu genişliği olan
yazılar açıldıklarında görünümleri değişmeden bu düzene çevrilir.

**Yerleşim:** boş etikete eklenen ilk öge tam ortaya gelir. Sonraki ögeler öncekilerin 1 mm altına,
yatayda ortalı eklenir; öncekiler yerinden oynamaz. Çerçeveler bu dizilime katılmaz.

Seçili ögenin köşelerinde dört denetim durur: sol üstte sil, sağ üstte döndür, sağ altta
boyutlandırma tutamacı, birden çok öge seçiliyken sol altta grupla / grubu çöz. Ögeler merkezine göre
büyüyüp küçülür; paneldeki boyut alanları da aynı şekilde çalışır.

- **Boş yere dokunma:** etiketin boş bir yerine ya da etiketin dışındaki gri alana dokunmak seçimi
  bırakır; boş yere iki kez hızlıca dokunmak (bilgisayarda çift tıklamak) etiketi ekrana sığdırır.
- **Hizalama kılavuzları:** sürüklenen ögenin sol kenarı, ortası ya da sağ kenarı (üst, orta, alt)
  başka bir ögenin aynı çizgisine, etiketin kenarına ya da ortasına (kesim çizgileri varsa parçaların
  kenar ve ortalarına) yaklaşınca öge oraya oturur ve o hizada ince pembe bir çizgi görünür. Böylece
  yazılar aynı hizaya, simgeler aynı merkeze kolayca gelir. Bilgisayarda Alt basılı tutulursa hizalama yapılmaz.
- **Döndürme:** rozete dokunmak ögeyi 90° çevirir; rozeti sürüklemek serbest döndürür. Açı
  45°'nin katlarına yaklaşınca yakalanır; tam 0°, 90°, 180° ve 270°'de yatay ve dikey eksen
  çizgileri, 45°'lik ara açılarda çapraz çizgiler görünür. Açı **Düzenle** panelinden de yazılabilir.
  90° ve katlarında çizim nokta ızgarasına oturur; QR ve barkodu yalnızca bu açılarda döndürün.
- **Çoklu seçim:** etiketin altındaki şeritte kesikli kare düğmesini açıp ögelere tek tek dokunun
  (bilgisayarda Shift ile tıklayın). Seçili ögeler birlikte taşınır, döner, boyutlanır, kopyalanır, silinir.
- **Grup:** gruplanan ögeler tek dokunuşla birlikte seçilir. Gruptaki bir ögeye ikinci kez dokunmak
  yalnızca onu seçer; paneldeki **Gruba dön** grubun tamamına geri götürür.

Simge eklerken arama kutusunun yanındaki **+ Yazı** düğmesi açıksa simgenin altına adı sıradan bir metin kutusu olarak
eklenir ve ikisi gruplanır; yazı panelden düzeltilir.

Şeritteki diğer düğmeler geri al, ileri al, kopyala ve yapıştırdır; yapıştırılan kopya asıl ögenin
biraz sağ altına eklenir. Bilgisayarda Ctrl/⌘ + Z, Shift + Z, C, V, G (grupla), Shift + G (çöz) ve
A (hepsini seç) kısayolları da çalışır.

Aktif sekmeye ya da paneldeki oka tekrar dokunmak paneli kapatır ve etiketi büyütür.
Etiketin altındaki cetvel simgesi milimetre cetvellerini açıp kapatır (varsayılan kapalı).
Etiketi iki parmakla yakınlaştırabilirsiniz (bilgisayarda izleme dörtgeninde sıkıştırma ya da
Ctrl/⌘ + tekerlek). Yakınken boş yerden sürüklemek etiketi kaydırır; cetvelin yanında beliren
simge etiketi yeniden ekrana sığdırır.

Metin ögelerinde on yedi yazı tipi vardır; aralarında etiketlere yakışan tombul, sevimli ve içi boş olanlar da bulunur. **Yazı tipi** düğmesi, her birini kendi metninizle
örnekleyen bir liste açar; dokunduğunuz yazı tipi etikete hemen uygulanır.
Geniş ekranda aynı sekmeler sağdaki panelde durur.

### Şablonlar

**Ekle › Şablon** hazır etiket tasarımlarını açar: 14 başlıkta 346 şablon.
Liste satırda üç şablon gösterir. Şablon ve simge listelerinde iki parmağı açmak küçük resimleri
büyütür, kapatmak küçültür (bilgisayarda dokunmatik yüzeyle kıstırmak ya da Ctrl + tekerlek);
seçilen büyüklük hatırlanır.

Üstteki arama kutusu şablonun adında, türünde, üzerindeki yazılarda ve simge adlarında arar.
Yazım hatası ("bahrat"), ekler ("baharatlar"), Türkçe harfsiz yazım ("kedi mamasi") ve ilgili
sözcükler ("hap" → ilaç şablonları) da sonuç getirir; tam eşleşenler önce, benzerleri "Benzer
şablonlar" başlığı altında gelir.

Telefonda alttaki **Düzenle** paneli (Ayarlar da) üstündeki tutamaçtan ya da başlığından sürüklenerek
uzatılıp kısaltılır, aşağı çekilince kapanır; seçilen yükseklik hatırlanır.
Şablon, simge, yazı tipi ve kesim çizgisi kartları üst kenarlarındaki tutamaçtan sürüklenerek uzatılıp
kısaltılır; etiket kartın üstünde kalan alana sığacak şekilde küçülüp büyür. Tutmak için kartın
üst kısmının tamamı (başlık, arama kutusu, kategori düğmeleri) kullanılabilir; dokunmak yine
düğmeye basar, yana kaydırmak kategori şeridini kaydırır. Kart aşağı çekilip bırakılırsa ya da
hızlıca aşağı fırlatılırsa kapanır. Kart içeriği kısaysa
yalnızca içerik kadar, uzunsa ekranın %60'ı yüksekliğinde açılır.

| Başlık | Örnekler |
|---|---|
| Mutfak ve kiler | baharat, kiler kabı, bakliyat, reçel, turşu, salça, kavanoz kapağı |
| Buzdolabı ve tarih | dondurucu, artan yemek, açılış ve son kullanma, hazırlama etiketi, gün etiketi |
| Ev düzeni | saklama kutusu, taşınma kolisi, oda adı, dolap rafı, valiz, bulursanız arayın |
| Temizlik ve banyo | sprey şişesi, deterjan, çamaşır sepeti, şampuan, kozmetik açılış tarihi |
| Kablo ve atölye | kablo, adaptör, Wi-Fi QR'ı, sigorta kutusu, ana şalter, vana, vida kutusu, bakım |
| Bahçe ve evcil hayvan | saksı, tohum, sulama notu, mama kabı, mama saati, künye, aşı takvimi |
| Okul ve çocuk | isim etiketi, defter, kalem, matara, okul çantası, ödül çıkartmaları, sınıf kutuları |
| Ofis | dosya, klasör sırtı, arşiv, demirbaş, ziyaretçi kartı, gizli / taslak / onaylandı |
| Fiyat ve mağaza | fiyat etiketi, indirim, kampanya, barkod, beden, yıkama talimatı, takı, QR'lar |
| Ürün ve gıda | gıda etiketi, içindekiler, beslenme bildirimi, alerjen, sabun, mum, kahve |
| Kargo ve paket | alıcı adresi, kırılır, bu taraf yukarı, kapıda ödeme, koli numarası, soğuk zincir |
| Sağlık | ilaç saati, aç / tok karnına, kan grubu, alerji kartı, acil durum kişisi, randevu |
| Özel gün | doğum günü, nikâh şekeri, nişan, kına, mevlid, sünnet, bayram, yılbaşı, mezuniyet |
| Hediye ve teşekkür | kime-kimden, teşekkür, el emeği, geçmiş olsun, yeni ev |

Şablon türleri ve tipik alanları; Avery, Brother, Phomemo, Niimbot gibi etiket üreticilerinin kullanım
rehberleri, ev düzeni ve e-ticaret yazıları ile Türkçe kaynaklar taranarak seçildi. Gıda, kozmetik ve
fiyat etiketlerindeki alanlar yalnızca bu tür etiketlerde sık görülen alanlardır; hangi bilginin yasal
olarak zorunlu olduğunu ilgili mevzuattan kontrol edin. İlaç şablonlarındaki doz ve süreler örnektir. Şablonlar ölçüden bağımsız
tarif edilmiştir: küçük resimler ve yerleşim, o an seçili etiket boyutuna göre hesaplanır; yazılar
genişliğe sığacak boya indirilir. Dokunduğunuz şablon etiketteki ögelerin yerine geçer (geri al ile
dönülür); sonra yazılara dokunup kendi metninizi yazarsınız. Tarih içeren şablonlar bugünün tarihiyle gelir.

Çerçeve, simge ve şablonların türleri, Phomemo'nun Print Master uygulamasında öne çıkan kullanım
alanlarına (ev, mutfak, ofis, satış, sağlık, özel günler) göre seçildi; çizimlerin hiçbiri o uygulamadan
alınmadı. Çerçeveler ve şablonlar bu uygulama için çizildi, simgeler açık lisanslı setlerden geliyor.
İçindeki adlar, fiyatlar ve tarihler yer tutucudur.

### Çerçeveler

**Ekle › Çerçeve** düğmesi 53 çerçeveyi listeler: düz, yuvarlak köşe, çift çizgi, kesikli, noktalı,
dikişli, bilet, dantel, zikzak, gölgeli, oval; kupon, plaket, kesik köşe, askı etiketi,
flama, köşeli parantez, üst alt çizgi, yan şerit, dalgalı, film şeridi, incili, yıldızlı, kalpli, süslü köşe.
Bunlara ek olarak 26 köşe işareti var: ince, kalın, uzun, kısa, yuvarlak, çift, noktalı, ayrık ve
çentikli köşe çizgileri; köşe kavsi, üçgeni, çeyrek dairesi, karesi ve artısı; kesim işareti;
ince çerçeveli köşe; yalnızca iki köşede (çapraz, üstte ya da altta) duran dokuz çeşit. Eklenen çerçeve etiketin kenarlarına
oturur ve diğer ögelerin arkasında kalır; biçimi, genişliği, yüksekliği ve çizgi kalınlığı **Düzenle**
sekmesinden değişir. Çerçevenin içi boş sayılır: seçmek ya da taşımak için çizgisine dokunun.

### Görsel ekleme

**Ekle › Görsel** ile seçilen fotoğraf önce kırpma penceresinde açılır: köşelerden çekerek ya da kutuyu
içinden sürükleyerek kalacak bölümü seçin, **Ekle**'ye dokunun (**Tümü** kutuyu görselin tamamına
döndürür). Etiketteki bir görsel **Düzenle › Kırp** ile yeniden kırpılabilir; kalan bölüm yerinde kalır.

Yazıcı yalnızca siyah ve beyaz basabildiği için görsel altı yöntemden biriyle çevrilir:

| Yöntem | Ne yapar | Ne için |
|---|---|---|
| Noktalı | Gri tonları ince, dağınık noktalara çevirir | Fotoğraf (varsayılan) |
| Net noktalı | Daha seyrek nokta, daha temiz açık ve koyu alanlar | Küçük etikette fotoğraf |
| Desenli | Düzenli, dokuma gibi bir desen | Geniş düz tonlu görseller |
| Gazete | Koyulukla büyüyen yuvarlak noktalar | Gazete baskısı görünümü |
| Keskin | Her nokta ya siyah ya beyaz | Logo, yazı, çizim |
| Çizgi | Yalnızca kenar çizgileri | Karakalem görünümü |

**Koyuluk** kaydırıcısı hepsinde görseli açar ya da koyulaştırır (Çizgi'de daha çok ya da daha az çizgi).

### Tasarımı kaydetme

**Düzenle › Tasarımı kaydet** ekrandaki etiketi verdiğiniz adla saklar; **Tasarımlarım** kayıtlı
tasarımları küçük resimleriyle listeler. Bir tasarıma dokunmak onu açar (boyutuyla birlikte), çöp
kutusuna iki kez dokunmak siler. Açık tasarımı değiştirdikten sonra **Üzerine kaydet** aynı kaydı
günceller, **Yeni olarak kaydet** ayrı bir kopya oluşturur. Etiketin sağ üst köşesindeki çarpı etiketi
kapatıp boş bir etiketle başlatır; kaydedilmemiş değişiklik varsa önce kaydetmeyi sorar. Boş etiket
**Ekle** menüsü açık gelir ve üzerinde bir şey olmadığı sürece kaydetme düğmeleri pasiftir. Tasarımlar bu cihazdaki tarayıcıda
saklanır; tarayıcı verileri silinirse onlar da silinir.

### Tarih ve saat

**Ekle › Tarih ve saat** o anki tarihi (üstte) ve saati (altta, biraz küçük) iki ayrı yazı olarak ekler (ör. `20.12.2026` ve `23:14`). Sıradan
yazılardır: dokunup değiştirilebilir, ayrı ayrı taşınıp boyutlandırılabilir.

### Sıra numarası

**Ekle › Sıra numarası** etikete bir numara alanı ekler ve ayarlarını açar: **başlangıç**, **artış**,
**basamak** (1, 01, 001, 0001) ve **kaç tane**. Numara, yazının içindeki `{no}` yerine gelir; yazıya
dokunup önüne arkasına yazı eklenebilir (ör. `Masa {no}`, `A-{no}`). QR kod ve barkod içeriğinde de
`{no}` çalışır. Düzenlerken etikette ilk numara görünür; ortalı yazı numara uzayınca ortasında kalır.

Yazdır menüsündeki **Yazıcıya gönder** satırının altında hangi numaraların basılacağı yazar
(ör. `No 001–010, 10 etiket`). Her etiket kendi numarasıyla sırayla basılır; ilerleme ve **Durdur**
düğmesi görünür. Baskı bitince sonraki baskı kaldığı yerden başlar (011'den). Kesim çizgilerinde
**Aynı tasarımı her parçaya bas** seçiliyse her parça sıradaki numarayı alır (2 × 2'de ilk etikette
1–4, sonrakinde 5–8). PDF'te her etiket kendi numarasıyla dizilir. Ayarlara düzenleme panelindeki
**Sıra numarası: …** düğmesinden de dönülür.

### Kesim çizgileri

Elinizdeki etiket basacağınız şey için büyükse (örneğin 40 × 30 mm rulo, ama 20 × 15 mm yeterli),
**Ekle › Kesim çizgisi** etiketi eşit parçalara böler ve aralarına makasla kesmek için **noktalı** ya da
**kesikli** çizgi basar. Yan yana ve alt alta 1–4 parça seçilir; pencere her parçanın boyunu gösterir
(2 × 2'de 20 × 15 mm). İki kullanım var:

- **Parçalar ayrı:** etiket tek parça gibi tasarlanır, çizgiler ekranda da görünür; her parçaya ayrı ögeler
  yerleştirilir.
- **Aynı tasarımı her parçaya bas:** tasarım alanı tek parça olur (araç çubuğunda `20 × 15 mm ×4`). Ögeler
  parçaya sığacak şekilde küçülür; baskıda tasarım parça sayısı kadar çoğaltılır ve aralarına çizgi basılır.
  Ekranda etiketin tamamı kesim çizgileriyle görünür: sol üstteki parça düzenlenir, ötekiler onun biraz soluk
  kopyalarıdır (sıra numarası varsa her biri kendi numarasıyla); kopyaya dokunmak seçimi bırakır.
  Bölme kaldırılınca ögeler eski boylarına döner.

Kesim çizgisi kartı ekranı kapatmaz: kart açıkken etiketteki ögeler taşınıp düzenlenebilir, kopyalar
anında izler. Rulodaki etiket değişmez (Ayarlar'da 40 × 30 kalır). Dik / yatay düğmesiyle bölme de döner; PDF'te
"aynı tasarım" seçiliyse tek parça boyunda etiketler dizilir. 1 × 1 seçilince çizgiler kalkar.

### Dik / yatay

Alttaki araç çubuğunda geri al ve kopyalanın yanındaki **dik / yatay** düğmesi (üstünde yay çizen
ok olan dikdörtgen) etiketi dik çevirir: 40 × 30 mm'lik etiket 30 × 40 mm olarak tasarlanır. Rulodaki
etiket değişmez; Ayarlar'da yine 40 × 30 görünür ve yazdırırken tasarım 90° çevrilip etikete oturtulur.
Ögeler yeni alana orantılı yerleştirilir, sığmayanlar küçülür, çerçeveler yeni alana uzar. Hemen geri
çevrilirse ögeler tam eski yerlerine döner; Geri al da çalışır. PDF, ekranda göründüğü gibi (dik) çıkar.

### PDF olarak kaydetme

**Yazdır** düğmesine basınca iki seçenek açılır: **Yazıcıya gönder** ve **PDF olarak kaydet…**. İkincisi seçilince etiket yazıcıya gönderilmeden PDF dosyası olarak kaydedilir (yazıcı bağlı olmasa da çalışır). Kağıt olarak **Tek etiket**
(her sayfa etiket boyunda; adet kadar sayfa) ya da **A4, A5, A6** seçilebilir. Kağıt seçildiğinde etiketler
ortalanmış bir ızgaraya dizilir: yön **Otomatik**te sayfaya en çok etiketi sığdıran yön seçilir; **Sayfayı
doldur** tek bir dolu sayfa verir, **Belirli sayıda** gerektiği kadar sayfa açar. Sayfanın dört
kenar boşluğu (**üst, alt, sol, sağ**; varsayılan 8 mm) ve etiketler arası boşluk (**yatay** ve **dikey**;
varsayılan 2 mm) ayrı ayrı ayarlanır. **Yerleşim: Ortala** etiketleri kenar boşluklarının içinde ortalar;
**Sol üst** ilk etiketi tam sol ve üst kenar boşluğuna koyar (hazır kesilmiş A4 etiket kâğıtları için:
kâğıdın ölçülerini girince etiketler yerine oturur). **Kesim çizgisi** her etiketin çevresine ince kesikli
bir çizgi çizer. Pencerenin üstünde ilk sayfanın önizlemesi ve sayfaya kaç etiket düştüğü görünür; önizleme iki parmakla (bilgisayarda Ctrl + tekerlek) yakınlaştırılır, çift dokunuş ya da Sığdır geri döndürür. Etiket yaklaşık
300 dpi gri tonlu çizilir (yazıcıdaki gibi siyah-beyaz değildir), bu yüzden normal yazıcıda da net çıkar;
etiket bir kez gömüldüğü için dolu bir A4 sayfası bile birkaç yüz KB'ı geçmez. Bilgisayarda dosya indirilir;
Android uygulamasında paylaşma penceresi açılır (Drive'a, Dosyalar'a kaydet, e-postayla gönder, yazdır…).
Etikette resim varsa pencerede **Renk** seçeneği çıkar: **Siyah-beyaz** yazıcıdaki görünümdür;
**Renkli**de fotoğraflar kendi renkleri ve tam çözünürlükleriyle basılır (normal renkli yazıcı için),
yazılar, çerçeveler ve simgeler siyah kalır. Renkli PDF'te etiket JPEG olarak gömülür, dosya küçük kalır.
Seçimler bir sonraki sefer için hatırlanır.

### Simge kütüphanesi

**Ekle › Simge** düğmesi uygulamaya gömülü kütüphaneyi açar: 21 kategoride yaklaşık 2.950
tek renkli simge. Hepsi termal baskıda net çıkacak dolu siyah biçimlerdir.

Yiyecek ve içecek · Mutfak ve saklama · Baharat, bakliyat ve kuruyemiş · Ev düzeni ve temizlik · Bahçe ve bitkiler ·
Aletler ve hırdavat · Elektrik ve elektronik · Ofis ve kırtasiye · Kargo ve satış ·
Çocuk ve bebek · Okul · Hayvanlar · Süsler ve özel günler · Uyarı ve tehlike ·
Yasak ve zorunlu · Geri dönüşüm ve bakım · Sağlık, ilaç ve alerjen · Giyim ve takı ·
Oklar, sayılar ve işaretler · İfadeler ve el işaretleri · Spor, hobi ve seyahat

**Baharat, bakliyat ve kuruyemiş** kategorisi saklama kapları içindir: karabiber, kimyon, nane, kekik,
tarçın; nohut, mercimek, fasulye; pirinç, bulgur, un; ceviz, fındık, badem; kuru meyveler, çay, kahve,
bal, zeytinyağı gibi 157 malzeme kendi adıyla listelenir. Bazı malzemeler aynı çizimi paylaşır (bütün
toz baharatlar bir toz yığını, bütün küçük tohumlar aynı tohum çizimi gibi); **+ Yazı** açıkken simgenin
altına seçtiğiniz malzemenin adı gelir.

Üstteki arama kutusu bütün kategorilerde Türkçe arar; "cekic" yazmak "çekiç"i de bulur.
Pencere açıldığında klavye kendiliğinden açılmaz; aramak için kutuya dokunun.
Simgeyi ekledikten sonra **Düzenle** sekmesindeki **İşaret çerçevesi** onu yasak (çizgili daire),
uyarı (üçgen), zorunlu (dolu daire) ya da karo işaretine çevirir. "Çocuklardan uzak tutun",
"Sigara içilmez", "Yüksek gerilim" gibi sık kullanılan işaretler kütüphanede hazır da bulunur.

**Favoriler:** her simgenin sağ üst köşesindeki yıldız onu favorilere ekler. Favoriler seçicinin
başındaki "★ Favoriler" kategorisinde listelenir ve bu cihazda saklanır.

Kütüphane ilk açılışta arka planda indirilir; sonrasında internetsiz de çalışır.

Yazıcı 203 dpi (8 nokta/mm) basar ve her nokta ya siyah ya beyazdır. **Ayarlar** sayfasındaki
**Yumuşak önizleme** açıkken (varsayılan) ekran, etiketi kağıtta göründüğü gibi pürüzsüz gösterir.
Kapatırsanız yazıcıya giden noktaları birebir görürsünüz; çok küçük yazıların okunup
okunmayacağını kontrol etmek için kullanışlıdır. Seçenek baskıyı değiştirmez.
Tasarım ve ayarlar tarayıcıda saklanır; sayfayı kapatıp açınca geri gelir.

**Ayarlar** tek sayfadır ve üç bölümü vardır: **Etiket** (hazır boyutlar, genişlik × yükseklik, kağıt
türü, yumuşak önizleme), **Baskı** (adet, koyuluk, hız) ve **Yazıcı** (bağlantı, yazıcının adı, kalibrasyon,
*Gelişmiş* ayarlar ve bağlantı günlüğü). Etiket ve Baskı başlıklarının yanındaki **Sıfırla** o bölümü,
*Gelişmiş*'in altındaki düğme yazıcı ayarlarını varsayılana döndürür; seçili ögenin biçimi **Düzenle**
sayfasından sıfırlanır. Yanlışlıkla dokunmaya karşı ikinci bir dokunuşla onaylanır. Koyuluk ve hız yalnızca
kağıttaki baskıyı etkiler; önizlemede fark görünmez.

## Baskı beklendiği gibi çıkmazsa

**Ayarlar › Yazıcı** bölümündeki **Gelişmiş** ve **Bağlantı günlüğü** başlıklarına bakın.

| Belirti | Deneyin |
| --- | --- |
| Baskı sağa ya da sola kayık | Ayarlar › Yazıcı › Kalibre et |
| Baskı baş aşağı çıkıyor | Gelişmiş › Baskıyı ters çevir |
| "Bu yazıcı için sürücü yok" ya da anlamsız baskı | Ayarlar › Yazıcı › Model listesinden doğru modeli seçin |
| Niimbot: "etiket tanınmadı" | Niimbot yazıcılar kendi çipli etiketlerini ister |
| Baskı yarım kalıyor, bozuk çıkıyor ya da hiç çıkmıyor | Paket boyutunu 20'ye düşürün ya da onaylı gönderimi açın |
| Etiket arası boşluğa denk gelmiyor | Kağıt türünü kontrol edin (aralıklı / sürekli / siyah işaretli) |
| Soluk baskı | Koyuluğu artırın, hızı düşürün |
| Yazıcı listede yok | Yazıcıyı kapatıp açın, telefon bağlantısını kesin, macOS Bluetooth iznini kontrol edin |
| "Yazılabilir bir Bluetooth ucu bulunamadı" | Günlükteki servis listesini not edin; yazıcı farklı bir servis kullanıyor olabilir (`js/printer.js` içindeki `KNOWN_SERVICES`) |

50 mm genişliğindeki etiketlerde yazıcı kafası 48 mm olduğu için iki kenardan 1'er mm
basılmaz; önizlemede bu alan taralı görünür.

## Protokol

Yazıcı üreticileri protokollerini yayımlamaz. Buradaki komutlar, yazıcı trafiğini dinleyerek
protokolü belgeleyen açık kaynak projelerden yeniden yazıldı (kod kopyalanmadı, bayt dizileri alındı):

| Sürücü (`js/drivers.js`) | Kaynak | Lisans |
| --- | --- | --- |
| Phomemo M110 ailesi | [vivier/phomemo-tools](https://github.com/vivier/phomemo-tools) | GPL-3.0 (belge) |
| Phomemo M200/M220/M221/M250, D30 ailesi, P12 (Marklife) | [transcriptionstream/phomymo](https://github.com/transcriptionstream/phomymo) | MIT / ISC |
| Niimbot | [MultiMote/niimbluelib](https://github.com/MultiMote/niimbluelib) | MIT |
| Kedi yazıcılar | [rbaron/catprinter](https://github.com/rbaron/catprinter) | MIT |

Marklife'ın kendi JavaScript kütüphanesi kullanılmadı: lisansı izinsiz kullanımı ve dağıtımı yasaklıyor.

### Phomemo M110 ailesi

ESC/POS türevi komutlar ([phomemo-tools](https://github.com/vivier/phomemo-tools)
projesindeki paket dökümünden):

```
1b 4e 0d <hız 1-5>           baskı hızı
1b 4e 04 <koyuluk 1-15>      baskı koyuluğu
1f 11 <tür>                  0a aralıklı, 0b sürekli, 26 siyah işaretli
1d 76 30 00 wL wH hL hH      raster: satır başına bayt, satır sayısı
...görüntü verisi            1 bit = 1 nokta, 1 = siyah
1f f0 05 00  1f f0 03 00     işi bitir
```

Bluetooth LE: servis `ff00`, yazma ucu `ff02`, bildirim ucu `ff03`.

M108'e özel yayımlanmış bir protokol belgesi yok. M108, M110 serisinin bir üyesi olduğu ve
aynı uygulamayı (Print Master) kullandığı için M110 protokolü kullanıldı ve gerçek bir M108'de çalıştı.

### Diğerleri, kısaca

- **Phomemo M200/M220/M221/M250:** `1b 40` sıfırla, `1b 37 07 <ısı> 02` ısıtma süresi, `1d 7c <koyuluk>`,
  `1d 76 30 00` raster, sonunda `1b 4a 20` ilerlet.
- **Phomemo D30 ailesi:** görüntü 90° döndürülür; `1b 37` ısı, `1f 11 0a/0b` kağıt türü, `1b 40` +
  raster, sonunda `1b 64 00`. Sürekli şeritte kesiciye kadar boş satır eklenir.
- **Marklife P12/P15:** altı `1f 11 …` başlangıç paketi (her birinden sonra yazıcının yanıtı beklenir),
  `1f 11 02 <1-4>` koyuluk, döndürülmüş raster, sonunda iki kez `1b 64 0d`.
- **Niimbot:** `55 55 <komut> <uzunluk> <veri> <xor> aa aa` paketleri, çoğu yanıt bekler. Bağlanınca
  yazıcıya model kodu sorulur ve koda göre dört baskı sırasından biri seçilir. Satırlar boş, tekrar,
  nokta konumu ya da tam bitmap paketi olarak gider. Hizmet `e7810a71-…`, uç `bef8d6c9-…`.
- **Kedi yazıcılar:** `51 78 <komut> 00 <uzunluk> 00 <veri> <crc8> ff` çerçeveleri, satır başına bir
  `a2` çerçevesi (en düşük bit soldaki nokta). Yazıcı "dur" bildirimi gönderince gönderim bekler.
  Hizmet `ae30`, yazma `ae01`, bildirim `ae02`.

## Dosyalar

```
index.html        sayfa iskeleti
css/app.css       görünüm
js/app.js         arayüz: tasarım, seçim, ayarlar, yazdırma akışı
js/render.js      etiketi 203 dpi canvas'a çizer (metin, QR, barkod, görsel, simge, çerçeve)
js/raster.js      gri ton, eşik, dither ve bit paketleme (saf fonksiyonlar)
js/templates.js   hazır şablonlar ve etiket boyutuna göre yerleşim
js/pdf.js         PDF olarak kaydetme: kağıda diziliş ve PDF dosyasını yazma
js/cuts.js        kesim çizgileri: konumlar, nokta deseni, parçaları çoğaltma
js/serial.js      sıra numarası: {no} yerine numara, numara listesi, etiketlere bölme
js/models.js      desteklenen yazıcı modelleri, Bluetooth adından tanıma
js/drivers.js     markalara göre yazıcı sürücüleri ve görüntüyü yazıcıya hazırlama
js/protocol.js    Phomemo M110 ailesinin iş paketini üretir
js/printer.js     Web Bluetooth bağlantısı, paketli gönderim, yazıcı bildirimleri
sw.js             çevrimdışı çalışma (service worker)
manifest.webmanifest, icons/   kurulabilir uygulama bilgileri ve simgeler
icons/lib/        simge kütüphanesi (kategori başına bir JSON; icons/lib/LISANSLAR.md)
css/fonts.css, fonts/   etiket yazı tipleri (açık lisanslı; fonts/LISANSLAR.md)
vendor/           qrcode-generator 2.0.4 ve JsBarcode 3.12.3 (ikisi de MIT)
tests/            mantık, sürücü ve PDF testleri (logic, drivers, pdf .test.mjs), tarayıcı testleri (tests/browser/)
tools/icons/      simge kütüphanesini üreten betikler
```

Testler: `node tests/logic.test.mjs` (mantık), `node tests/drivers.test.mjs` (sürücüler), `node tests/pdf.test.mjs` (PDF) ve
`tests/browser/run_all.sh` (tarayıcı; kurulum için
`tests/browser/README.md`). Simge kütüphanesini yeniden üretmek için `tools/icons/README.md`.
