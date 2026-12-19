# Simge kütüphanesi tanımı. Biçim: "kaynak:ad=Türkçe etiket". Etiket ilk geçtiği yerde yazılır,
# sonra tekrarlanmaz. Kaynaklar: m = Material Design Icons, f = Fluent Emoji High Contrast,
# s = Material Symbols, g = Game Icons, p = Phosphor, h = Health Icons, e = Emoji One (tek renk),
# o = bu uygulama için çizilenler (own.py).
# Çerçeveli hazır işaretler: "kaynak:ad@cerceve=Etiket" (ban, tri, disc, dia).
# Aynı çizimi birden çok adla listelemek için: "kaynak:ad#cesit=Etiket".

CATS = [
('yiyecek', 'Yiyecek ve içecek', """
f:red-apple=Elma; f:green-apple=Yeşil elma; f:pear=Armut; f:tangerine=Mandalina; f:lemon=Limon; f:lime=Misket limonu;
f:banana=Muz; f:watermelon=Karpuz; f:melon=Kavun; f:grapes=Üzüm; f:strawberry=Çilek; f:cherries=Kiraz; f:peach=Şeftali;
f:mango=Mango; f:pineapple=Ananas; f:kiwi-fruit=Kivi; f:blueberries=Yaban mersini; f:coconut=Hindistan cevizi;
f:avocado=Avokado; f:olive=Zeytin; f:tomato=Domates; f:cucumber=Salatalık; f:carrot=Havuç; f:potato=Patates;
f:onion=Soğan; f:garlic=Sarımsak; f:eggplant=Patlıcan; f:bell-pepper=Dolmalık biber; f:hot-pepper=Acı biber;
f:broccoli=Brokoli; f:leafy-green=Yeşillik; f:ear-of-corn=Mısır; f:mushroom=Mantar; f:beans=Fasulye bakliyat;
f:peanuts=Yer fıstığı; f:chestnut=Kestane kuruyemiş; f:herb=Baharat otu nane maydanoz; f:green-salad=Salata;
f:bread=Ekmek; f:baguette-bread=Baget ekmek; f:flatbread=Pide lavaş; f:bagel=Simit; f:pancakes=Krep; f:waffle=Waffle;
f:butter=Tereyağı; f:egg=Yumurta; f:glass-of-milk=Süt; f:honey-pot=Bal; f:jar=Kavanoz reçel turşu; f:salt=Tuz;
f:cut-of-meat=Kırmızı et; f:meat-on-bone=Kemikli et; f:poultry-leg=Tavuk but; f:bacon=Pastırma; f:fish=Balık;
f:shrimp=Karides; f:crab=Yengeç; f:lobster=Istakoz; f:squid=Kalamar; f:oyster=İstiridye midye;
f:cooked-rice=Pilav; f:spaghetti=Makarna spagetti; f:steaming-bowl=Çorba; f:pot-of-food=Tencere yemeği;
f:shallow-pan-of-food=Tava yemeği; f:sandwich=Sandviç; f:hamburger=Hamburger; f:pizza=Pizza;
f:french-fries=Patates kızartması; f:hot-dog=Sosisli; f:taco=Tako; f:burrito=Dürüm; f:sushi=Suşi;
f:popcorn=Patlamış mısır; f:cookie=Kurabiye; f:doughnut=Donut; f:cupcake=Kap kek; f:shortcake=Pasta dilimi;
f:birthday-cake=Doğum günü pastası; f:pie=Turta börek; f:chocolate-bar=Çikolata; f:candy=Şeker; f:lollipop=Lolipop;
f:ice-cream=Dondurma; f:soft-ice-cream=Külah dondurma; f:custard=Muhallebi puding; f:hot-beverage=Sıcak içecek kahve çay;
f:teapot=Demlik; f:teacup-without-handle=Çay fincanı; f:bubble-tea=Soğuk içecek; f:beverage-box=Meyve suyu;
f:cup-with-straw=Pipetli bardak; f:tumbler-glass=Bardak; f:wine-glass=Şarap kadehi; f:beer-mug=Bira;
f:tropical-drink=Kokteyl; f:bottle-with-popping-cork=Şişe; f:ice=Buz;
m:coffee=Kahve fincanı; m:tea=Çay bardağı; m:bottle-soda-classic=Gazoz şişesi; m:bottle-wine=Cam şişe; m:cheese=Peynir;
m:sausage=Sucuk sosis; m:food-steak=Biftek et; m:food-drumstick=But; m:food-turkey=Bütün tavuk hindi; m:rice=Pirinç;
m:pasta=Makarna; m:noodles=Erişte; m:grain=Tahıl başak; m:barley=Buğday arpa glüten; m:corn=Mısır koçanı;
m:peanut=Fıstık; m:chili-mild=Biber; m:pumpkin=Balkabağı; m:fruit-citrus=Narenciye portakal; m:food-apple=Elma düz;
m:bread-slice=Dilim ekmek tost; m:food-croissant=Kruvasan poğaça; m:muffin=Muffin kek; m:cake=Yaş pasta;
m:candycane=Baston şeker; m:ice-pop=Buzlu çubuk; m:spoon-sugar=Toz şeker; m:shaker=Tuzluk baharatlık;
m:soy-sauce=Sos şişesi soya; m:keg=Fıçı; m:glass-mug=Kulplu bardak; m:cup-water=Su bardağı; m:egg-fried=Sahanda yumurta;
m:food-variant=Yemek tabağı; m:seed=Çekirdek tohum; m:yeast=Maya; m:hops=Şerbetçi otu
"""),
('mutfak', 'Mutfak ve saklama', """
m:fridge=Buzdolabı; m:fridge-top=Dondurucu üst; m:fridge-bottom=Dondurucu alt; m:fridge-industrial=Derin dondurucu;
m:snowflake=Dondurulmuş soğuk kar; m:snowflake-melt=Çözdür; m:microwave=Mikrodalga; m:toaster-oven=Fırın; m:stove=Ocak;
m:toaster=Tost makinesi; m:dishwasher=Bulaşık makinesi; m:countertop=Tezgah lavabo; m:pot=Tencere;
m:pot-steam=Buharlı tencere; m:pot-mix=Tencere karıştır; m:kettle=Su ısıtıcı çaydanlık; m:kettle-steam=Kaynar su;
m:coffee-maker=Kahve makinesi; m:blender=Blender; m:grill=Mangal ızgara; m:chef-hat=Aşçı şapkası; m:knife=Bıçak;
m:silverware=Çatal kaşık bıçak; m:silverware-fork-knife=Çatal bıçak yemek; m:silverware-spoon=Kaşık; m:silverware-fork=Çatal;
m:silverware-clean=Temiz çatal bıçak; m:bowl=Kase; m:bowl-mix=Karıştırma kabı; m:cup=Bardak; m:glass-wine=Kadeh;
m:bottle-soda=Plastik şişe; m:bottle-tonic=Sıvı şişesi; m:tray=Tepsi; m:room-service=Servis; m:scale=Mutfak tartısı;
m:weight-gram=Gram; m:weight-kilogram=Kilogram; m:timer=Zamanlayıcı; m:timer-sand=Kum saati süre; m:clock=Saat;
m:calendar=Takvim tarih; m:calendar-clock=Son kullanma tarihi; m:calendar-today=Bugün tarih; m:calendar-alert=Tarihe dikkat;
m:thermometer=Sıcaklık termometre; m:fire=Ateş; m:water=Su damla; m:faucet=Musluk; m:paper-roll=Kağıt havlu tuvalet kağıdı;
m:trash-can=Çöp kutusu; m:recycle=Geri dönüşüm; m:food=Yiyecek fast food; m:package-variant-closed=Koli kutu;
m:archive=Saklama kutusu arşiv; m:label=Etiket; m:tag=Fiyat etiketi; m:shaker; m:spoon-sugar; m:coffee; m:tea; m:rice;
m:grain; m:pasta; m:cookie=Kurabiye bisküvi;
f:jar; f:honey-pot; f:salt; f:kitchen-knife=Şef bıçağı; f:spoon=Kaşık; f:fork-and-knife=Çatal bıçak;
f:fork-and-knife-with-plate=Tabak servis; f:chopsticks=Yemek çubuğu; f:bowl-with-spoon=Kase kaşık kahvaltı;
f:amphora=Küp testi; f:ice; f:takeout-box=Paket yemek; f:teapot; f:sponge=Sünger; f:soap=Sabun; f:basket=Sepet;
f:bucket=Kova; f:cook=Aşçı; f:butter; f:egg; f:glass-of-milk; f:bread
"""),
('kiler', 'Baharat, bakliyat ve kuruyemiş', """
# Kavanoz ve saklama kabı etiketleri için. Aynı çizim birden çok malzemede kullanılır ("#çeşit").
# --- tane ve tohum baharatlar
o:peppercorns#karabiber=Karabiber; o:peppercorns#tane-karabiber=Tane karabiber; o:peppercorns#beyaz-biber=Beyaz biber;
o:peppercorns#yenibahar=Yenibahar; o:peppercorns#kisnis=Kişniş; o:peppercorns#hardal=Hardal tohumu;
g:sesame#kimyon=Kimyon; g:sesame#susam=Susam; g:sesame#corek-otu=Çörek otu; g:sesame#rezene=Rezene; g:sesame#anason=Anason;
g:sesame#keten=Keten tohumu; g:sesame#chia=Chia tohumu; g:sesame#hashas=Haşhaş tohumu; g:sesame#mahlep=Mahlep;
# --- toz baharatlar
g:powder#toz-biber=Toz biber; g:powder#zerdecal=Zerdeçal; g:powder#kori=Köri; g:powder#sumak=Sumak; g:powder#toz-zencefil=Toz zencefil;
g:powder#toz-tarcin=Toz tarçın; g:powder#sarimsak-tozu=Sarımsak tozu; g:powder#sogan-tozu=Soğan tozu; g:powder#kofte-baharati=Köfte baharatı;
g:powder#tavuk-baharati=Tavuk baharatı; g:powder#yedi-turlu=Yedi türlü baharat; g:powder#kakao=Kakao; g:powder#salep=Salep;
g:powder#pudra-sekeri=Pudra şekeri; g:hot-spices#aci-toz-biber=Acı toz biber; g:hot-spices#isot=İsot;
g:chili-pepper#pul-biber=Pul biber; g:chili-pepper#aci-biber=Acı biber; g:chili-pepper#kuru-biber=Kuru biber; g:bell-pepper#tatli-biber=Tatlı kırmızı biber;
g:pestle-mortar#baharat-karisimi=Baharat karışımı;
# --- otlar ve yapraklar
e:herb#nane=Nane; e:herb#feslegen=Fesleğen; e:herb#reyhan=Reyhan; e:herb#maydanoz=Maydanoz; e:herb#tarhun=Tarhun;
g:herbs-bundle#kekik=Kekik; g:herbs-bundle#biberiye=Biberiye; g:herbs-bundle#dereotu=Dereotu; g:herbs-bundle#adacayi=Adaçayı;
g:herbs-bundle#zahter=Zahter; g:herbs-bundle#lavanta=Lavanta; g:solid-leaf#defne=Defne yaprağı;
# --- çubuk, çiçek, kök
o:cinnamon#tarcin=Çubuk tarçın; o:star-anise#yildiz-anason=Yıldız anason; o:clove#karanfil=Karanfil;
g:vanilla-flower#vanilya=Vanilya; g:vanilla-flower#safran=Safran; g:root-tip#zencefil=Zencefil; g:root-tip#kok-zerdecal=Kök zerdeçal;
g:garlic#sarimsak=Sarımsak; f:onion#kuru-sogan=Kuru soğan;
# --- tuz, şeker
g:salt-shaker#tuz=Tuz; g:salt-shaker#kaya-tuzu=Kaya tuzu; g:salt-shaker#limon-tuzu=Limon tuzu; g:salt-shaker#karbonat=Karbonat;
o:grains#toz-seker=Toz şeker; o:grains#esmer-seker=Esmer şeker; h:sugar#kup-seker=Küp şeker;
# --- bakliyat
o:chickpeas#nohut=Nohut; o:chickpeas#leblebi=Leblebi;
o:lentils#mercimek=Mercimek; o:lentils#kirmizi-mercimek=Kırmızı mercimek; o:lentils#yesil-mercimek=Yeşil mercimek; o:lentils#sari-mercimek=Sarı mercimek;
g:jelly-beans#kuru-fasulye=Kuru fasulye; g:jelly-beans#barbunya=Barbunya; g:jelly-beans#borulce=Börülce; g:jelly-beans#mas=Maş fasulyesi;
g:jelly-beans#soya=Soya fasulyesi; g:jelly-beans#bakla=Kuru bakla; g:peas#bezelye=Bezelye; g:peas#kuru-bezelye=Kuru bezelye;
# --- tahıl, un, makarna
o:rice#pirinc=Pirinç; o:rice#baldo=Baldo pirinç; o:rice#osmancik=Osmancık pirinç; o:rice#basmati=Basmati pirinç; o:rice#arpa-sehriye=Arpa şehriye;
o:grains#bulgur=Bulgur; o:grains#pilavlik-bulgur=Pilavlık bulgur; o:grains#koftelik-bulgur=Köftelik bulgur; o:grains#kuskus=Kuskus;
o:grains#irmik=İrmik; o:grains#kinoa=Kinoa; o:grains#karabugday=Karabuğday;
g:wheat#bugday=Buğday; g:wheat#asurelik=Aşurelik buğday; g:wheat#yarma=Yarma; g:wheat#arpa=Arpa; g:wheat#cavdar=Çavdar; g:oat#yulaf=Yulaf ezmesi;
g:flour#un=Un; g:flour#tam-bugday-unu=Tam buğday unu; g:flour#misir-unu=Mısır unu; g:flour#pirinc-unu=Pirinç unu; g:flour#nisasta=Nişasta; g:flour#galeta=Galeta unu;
g:powder-bag#kabartma=Kabartma tozu; g:powder-bag#vanilin=Vanilin; g:powder-bag#maya=Kuru maya; g:powder-bag#sut-tozu=Süt tozu;
g:corn#misir=Mısır; g:corn#patlak-misir=Patlak mısır;
m:pasta#makarna=Makarna; e:spaghetti#spagetti=Spagetti; g:noodles#eriste=Erişte; g:noodles#tel-sehriye=Tel şehriye;
# --- kuruyemiş ve çekirdek
o:walnut#ceviz=Ceviz; g:acorn#findik=Fındık; g:almond#badem=Badem; g:almond#antep-fistigi=Antep fıstığı; g:peanut#yer-fistigi=Yer fıstığı;
g:jelly-beans#kaju=Kaju; e:chestnut#kestane=Kestane; g:coconuts#hindistan-cevizi=Hindistan cevizi;
g:sunflower#aycekirdegi=Ay çekirdeği; g:pumpkin#kabak-cekirdegi=Kabak çekirdeği;
# --- kuru meyve ve sebze
g:grapes#kuru-uzum=Kuru üzüm; g:peach#kuru-kayisi=Kuru kayısı; g:plum#kuru-erik=Kuru erik; g:plum#kuru-incir=Kuru incir; g:plum#hurma=Hurma;
g:raspberry#kuru-dut=Kuru dut; g:orange-slice#kuru-portakal=Kuru portakal; g:tomato#kuru-domates=Kuru domates;
g:mushroom#kuru-mantar=Kuru mantar; g:aubergine#kuru-patlican=Kuru patlıcan;
# --- çay, kahve
g:coffee-beans#kahve=Kahve çekirdeği; g:coffee-beans#turk-kahvesi=Türk kahvesi; g:coffee-beans#filtre-kahve=Filtre kahve;
g:three-leaves#siyah-cay=Siyah çay; g:three-leaves#yesil-cay=Yeşil çay; g:three-leaves#ihlamur=Ihlamur; g:three-leaves#bitki-cayi=Bitki çayı;
p:tea-bag-fill#poset-cay=Poşet çay;
# --- kavanoz ve şişeler
g:honey-jar#bal=Bal; g:dripping-honey#pekmez=Pekmez; g:dripping-honey#tahin=Tahin; g:mason-jar#recel=Reçel; g:pickle#tursu=Turşu;
g:olive#zeytin=Zeytin; m:bottle-tonic#zeytinyagi=Zeytinyağı; m:bottle-tonic#aycicek-yagi=Ayçiçek yağı; m:bottle-tonic#sirke=Sirke;
m:bottle-tonic#nar-eksisi=Nar ekşisi; g:ketchup#salca=Salça; g:ketchup#sos=Sos; g:opened-food-can#konserve=Konserve;
g:canned-fish#ton-baligi=Ton balığı; g:chocolate-bar#cikolata=Çikolata; g:cookie#biskuvi=Bisküvi; g:bread#peksimet=Peksimet
"""),
('ev', 'Ev düzeni ve temizlik', """
m:home=Ev; m:sofa=Koltuk salon; m:bed=Yatak yatak odası; m:bunk-bed=Ranza çocuk odası; m:cradle=Beşik; m:toilet=Tuvalet;
m:shower=Duş banyo; m:shower-head=Duş başlığı; m:bathtub=Küvet banyo; m:faucet; m:mirror=Ayna;
m:washing-machine=Çamaşır makinesi; m:tumble-dryer=Kurutma makinesi; m:iron=Ütü; m:iron-board=Ütü masası; m:hanger=Askı;
m:wardrobe=Gardırop; m:dresser=Şifonyer çekmece; m:cupboard=Dolap; m:locker=Kilitli dolap; m:bookshelf=Kitaplık;
m:desk=Masa çalışma; m:chair-rolling=Çalışma sandalyesi; m:stool=Tabure; m:table-furniture=Masa; m:table-chair=Masa sandalye;
m:lamp=Lamba; m:floor-lamp=Lambader; m:ceiling-light=Tavan lambası avize; m:lightbulb=Ampul; m:curtains=Perde;
m:blinds=Jaluzi stor; m:rug=Halı; m:door=Kapı; m:window-closed=Pencere; m:garage=Garaj; m:stairs=Merdiven;
m:balcony=Balkon; m:fireplace=Şömine; m:radiator=Kalorifer petek; m:air-conditioner=Klima; m:fan=Vantilatör;
m:television=Televizyon; m:vacuum=Elektrikli süpürge; m:robot-vacuum=Robot süpürge; m:broom=Süpürge; m:bucket=Kova;
m:spray-bottle=Sprey şişesi temizlik; m:spray=Sprey; m:squeegee=Cam sileceği; m:lotion=Sıvı sabun losyon;
m:hand-wash=El yıkama; m:paper-roll; m:toothbrush=Diş fırçası; m:toothbrush-paste=Diş macunu; m:hair-dryer=Saç kurutma;
m:razor-double-edge=Jilet tıraş; m:lipstick=Makyaj ruj; m:trash-can; m:recycle; m:package-variant-closed;
m:package-variant=Açık koli; m:archive; m:treasure-chest=Sandık; m:bag-suitcase=Valiz bavul; m:bag-personal=Sırt çantası;
m:shoe-sneaker=Spor ayakkabı; m:shoe-formal=Klasik ayakkabı; m:shoe-heel=Topuklu ayakkabı; m:tshirt-crew=Tişört giysi;
m:hat-fedora=Şapka; m:glasses=Gözlük; m:necklace=Takı kolye; m:watch=Kol saati; m:umbrella=Şemsiye; m:key=Anahtar;
m:key-chain=Anahtarlık; m:lock=Kilit; m:tools=Alet edevat; m:toolbox=Alet çantası; m:candle=Mum; m:flower=Çiçek;
m:image-frame=Çerçeve fotoğraf; m:book=Kitap; m:toy-brick=Oyuncak lego; m:teddy-bear=Oyuncak ayı; m:paw=Evcil hayvan pati;
m:fishbowl=Akvaryum;
f:couch-and-lamp=Oturma odası; f:bed=Yatak; f:bathtub=Küvet; f:toilet=Klozet; f:shower=Duş; f:door=Kapı;
f:window=Pencere; f:mirror=Ayna; f:chair=Sandalye; f:broom=Süpürge; f:basket; f:roll-of-paper=Tuvalet kağıdı;
f:soap; f:sponge; f:bubbles=Köpük deterjan; f:lotion-bottle=Losyon şampuan; f:razor=Tıraş bıçağı;
f:toothbrush=Diş fırçası; f:plunger=Lavabo pompası; f:mouse-trap=Fare kapanı; f:bucket; f:wastebasket=Çöp sepeti;
f:socks=Çorap; f:gloves=Eldiven; f:jeans=Pantolon kot; f:t-shirt=Tişört; f:dress=Elbise; f:shorts=Şort;
f:briefs=İç çamaşırı; f:womans-clothes=Bluz gömlek; f:running-shoe=Koşu ayakkabısı; f:hiking-boot=Bot;
f:womans-boot=Çizme; f:thong-sandal=Terlik; f:billed-cap=Kasket şapka; f:luggage=Bavul; f:handbag=El çantası;
f:backpack=Sırt çantası; f:teddy-bear=Oyuncak ayı; f:framed-picture=Tablo çerçeve; f:candle=Mum;
f:potted-plant=Saksı bitkisi; f:thread=İplik makara; f:sewing-needle=Dikiş iğnesi; f:yarn=Yün örgü;
f:safety-pin=Çengelli iğne
"""),
('bahce', 'Bahçe ve bitkiler', """
m:flower; m:flower-tulip=Lale; m:flower-poppy=Gelincik; m:tree=Ağaç; m:pine-tree=Çam ağacı; m:palm-tree=Palmiye;
m:forest=Orman; m:leaf=Yaprak; m:leaf-maple=Çınar yaprağı; m:clover=Yonca; m:sprout=Fide filiz; m:seed; m:grass=Çim;
m:cactus=Kaktüs; m:mushroom=Mantar; m:grain; m:corn; m:carrot=Havuç; m:chili-mild; m:pumpkin; m:fruit-grapes=Asma üzüm;
m:fruit-cherries=Kiraz; m:food-apple; m:watering-can=Sulama kabı süzgeç; m:sprinkler=Fıskiye sulama;
m:sprinkler-variant=Yağmurlama; m:water; m:water-pump=Su pompası; m:shovel=Kürek; m:rake=Tırmık; m:pitchfork=Yaba dirgen;
m:sickle=Orak; m:axe=Balta; m:hand-saw=El testeresi; m:mower=Çim biçme makinesi; m:tractor=Traktör; m:barn=Ahır ambar;
m:greenhouse=Sera; m:hoop-house=Tünel sera; m:silo=Silo; m:fence=Çit; m:gate=Bahçe kapısı; m:bee=Arı;
m:bee-flower=Arı ve çiçek; m:beekeeper=Arıcı; m:butterfly=Kelebek; m:ladybug=Uğur böceği; m:snail=Salyangoz;
m:spider=Örümcek; m:bug=Böcek; m:bird=Kuş; m:nature=Doğa; m:weather-sunny=Güneş; m:weather-rainy=Yağmur;
m:weather-partly-cloudy=Parçalı bulutlu; m:thermometer; m:compost=Kompost gübre; m:bucket; m:wheel-barrow=El arabası;
m:bench=Bank; m:campfire=Kamp ateşi; m:grill; m:pool=Havuz; m:fountain=Fıskiye çeşme;
f:seedling=Fide; f:potted-plant; f:herb; f:shamrock=Yonca; f:four-leaf-clover=Dört yapraklı yonca;
f:evergreen-tree=Çam; f:deciduous-tree=Ağaç; f:cactus=Kaktüs; f:sheaf-of-rice=Başak; f:maple-leaf=Çınar yaprağı;
f:fallen-leaf=Kuru yaprak; f:leaf-fluttering-in-wind=Yaprak; f:tulip=Lale; f:rose=Gül; f:hibiscus=Çiçek;
f:sunflower=Ayçiçeği; f:blossom=Papatya çiçek; f:cherry-blossom=Bahar çiçeği; f:hyacinth=Sümbül; f:lotus=Nilüfer;
f:bouquet=Buket; f:wilted-flower=Solmuş çiçek; f:white-flower=Beyaz çiçek; f:mushroom; f:tomato; f:cucumber;
f:eggplant; f:bell-pepper; f:hot-pepper; f:strawberry; f:grapes; f:lemon; f:olive; f:honeybee=Bal arısı;
f:butterfly=Kelebek; f:lady-beetle=Uğur böceği; f:snail=Salyangoz; f:worm=Solucan; f:ant=Karınca; f:beetle=Böcek;
f:bird=Kuş; f:nest-with-eggs=Kuş yuvası; f:rooster=Horoz; f:chicken=Tavuk; f:sun=Güneş; f:droplet=Su damlası;
f:rainbow=Gökkuşağı; f:wood=Odun kütük; f:rock=Taş kaya; f:farmer=Çiftçi; f:tractor=Traktör;
f:house-with-garden=Bahçeli ev; f:bucket; f:axe=Balta; f:carpentry-saw=Testere
"""),
('alet', 'Aletler ve hırdavat', """
m:hammer=Çekiç; m:screwdriver=Tornavida; m:wrench=İngiliz anahtarı; m:pliers=Pense kerpeten; m:hand-saw;
m:circular-saw=Daire testere; m:saw-blade=Testere bıçağı; m:hammer-wrench=Çekiç ve anahtar tamir;
m:hammer-screwdriver=Çekiç ve tornavida; m:tools; m:toolbox; m:screw-flat-top=Düz başlı vida;
m:screw-round-top=Yuvarlak başlı vida; m:screw-lag=Ağaç vidası trifon; m:screw-machine-flat-top=Makine vidası havşa;
m:screw-machine-round-top=Makine vidası yuvarlak; m:nut=Somun; m:bolt=Cıvata; m:nail=Çivi; m:rivet=Perçin;
m:hexagon=Altıgen; m:hexagon-outline=Altıgen somun pul; m:circle-outline=Pul rondela halka; m:cog=Dişli; m:cogs=Dişliler;
m:tape-measure=Şerit metre; m:ruler=Cetvel; m:ruler-square=Gönye; m:spirit-level=Su terazisi; m:ladder=Merdiven;
m:brush=Fırça; m:brush-variant=Boya fırçası; m:format-paint=Boya rulosu; m:spray; m:bucket; m:palette-swatch=Renk kartelası;
m:soldering-iron=Havya lehim; m:box-cutter=Maket bıçağı; m:knife; m:scissors-cutting=Makas; m:axe; m:pickaxe=Kazma;
m:shovel; m:anvil=Örs; m:pipe=Boru; m:pipe-wrench=Boru anahtarı; m:pipe-valve=Boru vanası; m:valve=Vana; m:faucet;
m:pump=Pompa; m:hook=Kanca; m:carabiner=Karabina; m:magnet=Mıknatıs; m:link-variant=Zincir halka; m:hard-hat=Baret;
m:safety-goggles=Koruyucu gözlük; m:oil=Yağ; m:fuel=Yakıt benzin; m:gas-cylinder=Gaz tüpü; m:propane-tank=Propan tüpü;
m:engine=Motor; m:piston=Piston; m:tire=Lastik; m:car-battery=Akü; m:car=Araba; m:bicycle=Bisiklet; m:motorbike=Motosiklet;
m:garage; m:wall=Duvar tuğla; m:crane=Vinç; m:forklift=Forklift; m:excavator=Kepçe iş makinesi; m:dolly=Yük arabası;
m:wheel-barrow; m:fire-extinguisher=Yangın söndürücü; m:flashlight=El feneri; m:key; m:lock; m:air-filter=Filtre;
m:water-pump; m:weight=Ağırlık; m:lightbulb; m:power-plug=Fiş; m:cable-data=Kablo; m:tape-drive=Bant;

m:angle-acute=Açı; m:diameter=Çap; m:radius=Yarıçap;
f:nut-and-bolt=Cıvata ve somun; f:hammer=Çekiç; f:wrench=Anahtar; f:screwdriver=Tornavida;
f:hammer-and-wrench=Tamir bakım; f:hammer-and-pick=Çekiç ve kazma; f:pick=Kazma; f:axe; f:carpentry-saw;
f:clamp=Mengene işkence; f:toolbox=Alet çantası; f:gear=Dişli; f:chains=Zincir; f:hook=Kanca; f:magnet=Mıknatıs;
f:ladder=Merdiven; f:brick=Tuğla; f:wood; f:paintbrush=Boya fırçası; f:straight-ruler=Cetvel;
f:triangular-ruler=Gönye; f:link=Zincir halkası; f:wheel=Tekerlek; f:oil-drum=Varil; f:fuel-pump=Yakıt pompası;
f:knot=Düğüm ip; f:thread; f:scissors=Makas; f:safety-vest=İş yeleği; f:rescue-workers-helmet=Baret;
f:mechanic=Tamirci usta; f:construction-worker=İnşaat işçisi; f:building-construction=İnşaat;
f:construction=Bariyer; f:mechanical-arm=Robot kol; f:plunger
"""),
('elektrik', 'Elektrik ve elektronik', """
m:flash=Elektrik; m:lightning-bolt=Şimşek yüksek gerilim; m:power-plug; m:power-socket-eu=Priz;
m:power-socket=Priz genel; m:power=Güç düğmesi açma kapama; m:electric-switch=Şalter; m:light-switch=Işık anahtarı;
m:fuse=Sigorta; m:fuse-blade=Bıçak sigorta; m:meter-electric=Elektrik sayacı; m:transmission-tower=Elektrik direği;
m:current-ac=AC alternatif akım; m:current-dc=DC doğru akım; m:sine-wave=Sinüs dalga; m:resistor=Direnç;
m:led-on=LED; m:chip=Çip; m:integrated-circuit-chip=Entegre devre; m:memory=RAM bellek; m:cpu-64-bit=İşlemci;
m:expansion-card=Kart; m:battery=Pil; m:battery-charging=Şarj oluyor; m:car-battery; m:solar-panel=Güneş paneli;
m:solar-power=Güneş enerjisi; m:lightbulb; m:lightbulb-on=Yanan ampul; m:led-strip=Şerit LED; m:flashlight;
m:cable-data; m:usb=USB; m:usb-port=USB girişi; m:usb-flash-drive=USB bellek; m:ethernet=Ethernet ağ;
m:ethernet-cable=Ağ kablosu; m:hdmi-port=HDMI; m:audio-input-stereo-minijack=Kulaklık girişi jak;
m:audio-input-rca=RCA; m:serial-port=Seri port; m:wifi=Wi-Fi kablosuz; m:router-wireless=Modem;
m:router=Yönlendirici; m:access-point=Erişim noktası; m:bluetooth=Bluetooth; m:antenna=Anten;
m:satellite-uplink=Çanak anten uydu; m:signal=Sinyal; m:nfc=NFC; m:cellphone=Cep telefonu; m:tablet=Tablet;
m:laptop=Dizüstü bilgisayar; m:monitor=Monitör ekran; m:desktop-tower=Bilgisayar kasası; m:television;
m:remote=Kumanda; m:keyboard=Klavye; m:mouse=Fare; m:printer=Yazıcı; m:printer-3d=3D yazıcı; m:scanner=Tarayıcı;
m:camera=Fotoğraf makinesi; m:webcam=Web kamerası; m:cctv=Güvenlik kamerası; m:microphone=Mikrofon;
m:speaker=Hoparlör; m:headphones=Kulaklık; m:earbuds=Kulak içi kulaklık; m:harddisk=Hard disk; m:sd=SD kart;
m:micro-sd=microSD kart; m:server=Sunucu; m:nas=NAS depolama; m:raspberry-pi=Raspberry Pi;
m:gamepad-variant=Oyun kolu; m:projector=Projeksiyon; m:watch; m:radio=Radyo; m:fan; m:thermostat=Termostat;
m:smoke-detector=Duman dedektörü; m:doorbell=Kapı zili; m:alarm-light=Alarm siren; m:ev-station=Şarj istasyonu;
m:power-plug-off=Fişi çek; m:battery-alert=Pil uyarısı; m:cellphone-charging=Telefon şarjı; m:soldering-iron;
m:robot=Robot; m:drone=Dron; 
m:power-socket-de=Topraklı priz; m:video-input-hdmi=HDMI girişi;
f:electric-plug=Fiş; f:battery=Pil; f:low-battery=Zayıf pil; f:light-bulb=Ampul; f:flashlight=Fener;
f:high-voltage=Yüksek gerilim; f:satellite-antenna=Çanak anten; f:antenna-bars=Sinyal çubukları;
f:wireless=Kablosuz; f:laptop=Dizüstü; f:desktop-computer=Masaüstü bilgisayar; f:keyboard=Klavye;
f:computer-mouse=Fare; f:trackball=Trackball; f:printer=Yazıcı; f:mobile-phone=Telefon; f:telephone=Sabit telefon;
f:telephone-receiver=Ahize telefon; f:pager=Çağrı cihazı; f:fax-machine=Faks; f:television=TV; f:radio=Radyo;
f:camera=Kamera; f:video-camera=Video kamera; f:movie-camera=Film kamerası; f:headphone=Kulaklık;
f:microphone=Mikrofon; f:studio-microphone=Stüdyo mikrofonu; f:speaker-high-volume=Hoparlör ses;
f:loudspeaker=Megafon hoparlör; f:computer-disk=Disk; f:floppy-disk=Disket; f:optical-disk=CD;
f:dvd=DVD; f:videocassette=Video kaset; f:joystick=Joystick; f:video-game=Oyun konsolu;
f:control-knobs=Ayar düğmeleri; f:level-slider=Sürgü ayar; f:magnet; f:gear; f:robot=Robot;
f:satellite=Uydu; f:watch=Saat; f:alarm-clock=Çalar saat; f:stopwatch=Kronometre; f:timer-clock=Zamanlayıcı
"""),
('ofis', 'Ofis ve kırtasiye', """
m:file=Belge dosya; m:file-document=Yazılı belge; m:folder=Klasör; m:folder-open=Açık klasör; m:archive;
m:file-cabinet=Dosya dolabı; m:briefcase=Evrak çantası; m:paperclip=Ataş; m:pin=Raptiye iğne; m:pen=Tükenmez kalem;
m:pencil=Kurşun kalem; m:lead-pencil=Kalem; m:fountain-pen-tip=Dolma kalem; m:marker=Fosforlu kalem; m:eraser=Silgi;
m:ruler; m:scissors-cutting; m:calculator=Hesap makinesi; m:calendar; m:calendar-month=Aylık takvim;
m:clipboard=Pano; m:clipboard-text=Liste; m:clipboard-check=Kontrol listesi; m:note=Not kağıdı; m:notebook=Defter;
m:book; m:book-open-variant=Açık kitap; m:bookshelf; m:library-shelves=Raf; m:email=E-posta zarf;
m:mailbox=Posta kutusu; m:inbox=Gelen kutusu; m:printer; m:scanner; m:fax=Faks; m:shredder=Kağıt imha;
m:phone=Telefon; m:deskphone=Masa telefonu; m:laptop; m:monitor; m:desk; m:chair-rolling; m:desk-lamp=Masa lambası;
m:tag; m:label; m:bookmark=Yer imi ayraç; m:key; m:key-chain; m:lock; m:safe=Kasa; m:cash=Nakit para;
m:credit-card=Kredi kartı; m:receipt=Fiş makbuz; m:invoice=Fatura; m:chart-bar=Grafik; m:chart-pie=Pasta grafik;
m:presentation=Sunum; m:id-card=Kimlik kartı; m:badge-account-horizontal=Yaka kartı; m:certificate=Sertifika belge;
m:stamper=Kaşe mühür; m:signature-freehand=İmza; m:draw=Çizim; m:postage-stamp=Posta pulu; m:newspaper=Gazete;
m:trash-can; m:coffee; m:lightbulb; m:clock; m:alarm=Çalar saat alarm; m:timer-sand; m:bullhorn=Duyuru megafon;
m:bulletin-board=Duyuru panosu; m:calendar-clock; m:account=Kişi; m:account-group=Ekip grup; m:domain=Bina ofis;
m:earth=Dünya; m:web=İnternet web; m:wifi; m:usb-flash-drive; m:harddisk; m:floppy=Disket kayıt;
m:content-save=Kaydet; m:database=Veritabanı;
f:file-folder=Klasör; f:open-file-folder=Açık klasör; f:card-index-dividers=Dosya ayracı;
f:card-file-box=Kart kutusu; f:file-cabinet=Dosya dolabı; f:clipboard=Pano; f:memo=Not; f:page-facing-up=Sayfa;
f:page-with-curl=Kıvrık sayfa; f:bookmark-tabs=Ayraçlı sayfa; f:ledger=Defter muhasebe; f:notebook=Defter;
f:notebook-with-decorative-cover=Süslü defter; f:spiral-notepad=Spiralli bloknot; f:spiral-calendar=Spiralli takvim;
f:tear-off-calendar=Yapraklı takvim; f:calendar=Takvim; f:books=Kitaplar; f:closed-book=Kitap; f:open-book=Açık kitap;
f:pushpin=Raptiye; f:round-pushpin=Toplu iğne; f:linked-paperclips=Ataşlar; f:straight-ruler; f:triangular-ruler;
f:scissors; f:pen=Kalem; f:fountain-pen=Dolma kalem; f:pencil=Kurşun kalem; f:black-nib=Kalem ucu;
f:crayon=Pastel boya; f:paintbrush; f:briefcase=Evrak çantası; f:envelope=Zarf; f:incoming-envelope=Gelen zarf;
f:e-mail=E-posta; f:inbox-tray=Gelen evrak; f:outbox-tray=Giden evrak; f:package=Paket koli; f:label=Etiket;
f:bookmark=Yer imi; f:locked=Kilitli; f:unlocked=Kilit açık; f:old-key=Eski anahtar; f:name-badge=İsim kartı;
f:identification-card=Kimlik; f:receipt=Fiş; f:bar-chart=Çubuk grafik; f:chart-increasing=Artan grafik;
f:credit-card=Kart; f:coin=Madeni para; f:money-bag=Para kesesi; f:abacus=Abaküs;
f:magnifying-glass-tilted-left=Büyüteç; f:wastebasket; f:printer; f:telephone; f:office-building=Ofis binası;
f:office-worker=Ofis çalışanı
"""),
('kargo', 'Kargo ve satış', """
m:package-variant-closed; m:package-variant; m:package=Paket; m:truck=Kamyon; m:truck-delivery=Kargo aracı teslimat;
m:truck-fast=Hızlı teslimat; m:van-utility=Panelvan; m:moped=Kurye motor; m:airplane=Uçak hava kargo; m:ferry=Gemi;
m:train=Tren; m:forklift; m:dolly; m:shipping-pallet=Palet; m:warehouse=Depo; m:store=Mağaza; m:storefront=Dükkan;
m:cart=Alışveriş arabası; m:basket=Alışveriş sepeti; m:shopping=Alışveriş çantası; m:tag; m:sale=İndirim;
m:percent=Yüzde indirim; m:barcode=Barkod; m:qrcode=Karekod; m:cash; m:credit-card; m:wallet=Cüzdan; m:receipt;
m:gift=Hediye paketi; m:hand-heart=El emeği sevgiyle; m:heart=Kalp; m:thumb-up=Beğeni; m:star=Yıldız; m:medal=Madalya;
m:seal=Mühür kalite; m:certificate; m:check-decagram=Onaylı garantili; m:check-bold=Onay tik; m:phone; m:cellphone;
m:email; m:web; m:earth; m:map-marker=Konum adres; m:home; m:clock; m:calendar;
m:arrow-up-bold=Bu taraf yukarı ok; m:arrow-up-bold-box=Yukarı ok kutu; m:glass-fragile=Kırılır cam;
m:umbrella; m:water-off=Islatmayın; m:thermometer; m:snowflake; m:white-balance-sunny=Güneş;
m:weight; m:weight-kilogram; m:scale; m:ruler; m:hand-back-left=El dikkatli taşı; m:handshake=El sıkışma teşekkür;
m:leaf=Doğal; m:sprout; m:recycle; m:fire; m:flask=Kimyasal şişe; m:battery; m:magnet; m:lock; m:eye=Göz kontrol;
m:content-cut=Buradan kes makas; m:printer; m:label; m:bullhorn; m:new-box=Yeni; m:emoticon-happy=Gülen yüz;
m:party-popper=Kutlama konfeti; m:flower; m:ribbon=Kurdele; m:crown=Taç; m:diamond-stone=Elmas değerli;
m:tshirt-crew; m:hanger; m:coffee; m:cake;
m:arrow-up-bold@tri=Bu taraf yukarı uyarı; m:glass-fragile@tri=Dikkat kırılır; m:umbrella@ban=Islak tutmayın;
m:hook@ban=Kanca kullanmayın; m:weight@tri=Ağır paket; m:snowflake@dia=Soğuk zincir; m:fire@dia=Yanıcı içerik;
m:battery@dia=Pil içerir; m:white-balance-sunny@ban=Güneşten koruyun; m:knife@ban=Bıçakla açmayın;
f:package; f:delivery-truck=Teslimat kamyonu; f:articulated-lorry=Tır; f:airplane=Uçak; f:ship=Gemi;
f:shopping-cart=Market arabası; f:shopping-bags=Alışveriş poşetleri; f:wrapped-gift=Hediye; f:ribbon=Kurdele fiyonk;
f:label; f:receipt; f:credit-card; f:money-bag; f:coin; f:dollar-banknote=Dolar; f:euro-banknote=Euro;
f:balance-scale=Terazi; f:convenience-store=Market; f:department-store=Mağaza; f:post-office=Postane;
f:postbox=Posta kutusu; f:envelope; f:love-letter=Sevgiyle mektup; f:telephone-receiver; f:mobile-phone; f:e-mail;
f:round-pushpin; f:hundred-points=Yüz puan; f:check-mark=Tik onay; f:sparkles=Parıltı yeni; f:red-heart=Kalp;
f:heart-with-ribbon=Kurdeleli kalp; f:rosette=Rozet; f:1st-place-medal=Birincilik madalyası; f:trophy=Kupa;
f:fire=Ateş; f:snowflake=Kar tanesi; f:umbrella-with-rain-drops=Yağmurdan koru; f:megaphone=Megafon; f:bell=Zil
"""),
('cocuk', 'Çocuk ve bebek', """
m:baby-face=Bebek yüzü; m:baby=Bebek emekleyen; m:baby-bottle=Biberon; m:baby-carriage=Bebek arabası;
m:baby-buggy=Puset; m:cradle; m:human-baby-changing-table=Alt değiştirme bez; m:human-child=Çocuk;
m:human-male-child=Ebeveyn ve çocuk; m:mother-nurse=Emzirme anne; m:teddy-bear; m:toy-brick; m:puzzle=Yapboz;
m:balloon=Balon; m:kite=Uçurtma; m:duck=Ördek; m:rocket=Roket; m:robot; m:car; m:train; m:airplane; m:bicycle;
m:scooter=Scooter; m:skateboard=Kaykay; m:roller-skate=Paten; m:soccer=Futbol topu; m:basketball=Basketbol topu;
m:volleyball=Voleybol topu; m:tennis-ball=Tenis topu; m:football=Amerikan futbolu; m:baseball=Beyzbol;
m:badminton=Badminton; m:table-tennis=Masa tenisi; m:bowling=Bovling; m:gamepad-variant; m:controller=Oyun kumandası;
m:dice-5=Zar; m:dice-multiple=Zarlar; m:cards=Oyun kartları; m:chess-knight=Satranç atı; m:ghost=Hayalet;
m:pirate=Korsan; m:crown; m:wizard-hat=Büyücü şapkası; m:magic-staff=Sihirli değnek; m:unicorn=Tek boynuzlu at;
m:drama-masks=Tiyatro maskesi; m:music=Müzik nota; m:guitar-acoustic=Gitar; m:piano=Piyano; m:trumpet=Trompet;
m:violin=Keman; m:palette=Boya paleti resim; m:brush; m:draw; m:book-open-variant; m:school=Okul mezuniyet kepi;
m:bag-personal; m:pool; m:swim=Yüzme; m:slide=Kaydırak; m:seesaw=Tahterevalli; m:ferris-wheel=Dönme dolap;
m:sledding=Kızak; m:snowman=Kardan adam; m:ice-cream=Dondurma; m:candy=Şeker; m:cupcake=Kap kek; m:cake;
m:tshirt-crew; m:shoe-sneaker; m:hanger; m:bed; m:bunk-bed; m:bathtub; m:toothbrush; m:sleep=Uyku;
m:emoticon-happy; m:heart; m:star;
f:baby=Bebek; f:baby-bottle=Biberon; f:baby-symbol=Bebek işareti; f:baby-angel=Melek bebek; f:child=Çocuk;
f:boy=Erkek çocuk; f:girl=Kız çocuk; f:children-crossing=Çocuk geçidi; f:breast-feeding=Emzirme;
f:teddy-bear; f:nesting-dolls=Matruşka bebek; f:puzzle-piece=Yapboz parçası; f:kite=Uçurtma; f:yo-yo=Yoyo;
f:balloon=Balon; f:crayon; f:artist-palette=Boya paleti; f:water-pistol=Su tabancası; f:flying-disc=Frizbi;
f:soccer-ball=Futbol topu; f:basketball=Basketbol; f:volleyball=Voleybol; f:tennis=Tenis; f:ping-pong=Masa tenisi;
f:badminton=Badminton; f:baseball=Beyzbol; f:softball=Top; f:bicycle=Bisiklet; f:kick-scooter=Scooter;
f:skateboard=Kaykay; f:roller-skate=Paten; f:sled=Kızak; f:ice-skate=Buz pateni; f:video-game; f:joystick;
f:game-die=Zar; f:chess-pawn=Satranç piyonu; f:rocket=Roket; f:flying-saucer=Uçan daire; f:robot;
f:alien=Uzaylı; f:alien-monster=Canavar; f:ghost=Hayalet; f:unicorn=Tek boynuzlu at; f:t-rex=Dinozor;
f:sauropod=Uzun boyunlu dinozor; f:dragon=Ejderha; f:clown-face=Palyaço; f:circus-tent=Sirk çadırı;
f:ferris-wheel=Dönme dolap; f:roller-coaster=Lunapark treni; f:magic-wand=Sihirli değnek; f:crown=Taç;
f:princess=Prenses; f:prince=Prens; f:astronaut=Astronot; f:socks; f:backpack; f:lollipop; f:candy;
f:ice-cream; f:zzz=Uyuyor uyku; f:sleeping-face=Uyuyan yüz; f:pile-of-poo=Kaka; f:locomotive=Lokomotif tren;
f:automobile=Araba; f:bus=Otobüs; f:fire-engine=İtfaiye; f:police-car=Polis arabası; f:ambulance=Ambulans;
f:helicopter=Helikopter; f:airplane; f:sailboat=Yelkenli; f:drum=Davul; f:guitar=Gitar;
f:musical-keyboard=Org piyano; f:trumpet=Trompet; f:violin=Keman; f:maracas=Marakas;
m:baby-face@tri=Dikkat bebek var; m:sleep@tri=Bebek uyuyor sessiz; m:human-child@tri=Dikkat çocuk var;
m:baby-face@ban=0-3 yaş için uygun değil bebeklere uygun değil; m:human-child@ban=Çocuklardan uzak tutun;
m:baby-bottle@disc=Bebek maması biberon; m:human-baby-changing-table@disc=Bebek bakım odası;
m:toy-brick@tri=Küçük parça yutma tehlikesi; m:balloon@tri=Balon boğulma tehlikesi
"""),
('okul', 'Okul', """
m:school; m:book-open-variant; m:book; m:notebook; m:library=Kütüphane; m:bookshelf; m:pencil; m:lead-pencil; m:pen;
m:eraser; m:ruler; m:ruler-square-compass=Gönye pergel geometri; m:math-compass=Pergel; m:calculator; m:abacus=Abaküs;
m:bag-personal; m:bus-school=Okul servisi; m:bell=Zil; m:human-male-board=Öğretmen tahta; m:presentation;
m:chair-school=Okul sırası; m:desk; m:lectern=Kürsü; m:earth; m:globe-model=Küre coğrafya; m:flask=Kimya deney;
m:test-tube=Deney tüpü; m:microscope=Mikroskop biyoloji; m:telescope=Teleskop; m:atom=Atom fizik; m:dna=DNA;
m:magnet; m:brain=Beyin; m:lightbulb; m:pi=Pi matematik; m:sigma=Sigma toplam; m:percent; m:alphabetical=Alfabe harfler;
m:numeric=Sayılar rakamlar; m:translate=Yabancı dil çeviri; m:music; m:music-clef-treble=Sol anahtarı müzik;
m:palette; m:brush; m:drama-masks; m:basketball; m:soccer; m:run=Koşu beden eğitimi; m:trophy=Kupa ödül; m:medal;
m:certificate; m:star; m:clock; m:alarm; m:calendar; m:timetable=Ders programı; m:clipboard-text; m:file-document;
m:laptop; m:tablet; m:headphones; m:glasses; m:food-apple; m:silverware-fork-knife; m:water; m:tshirt-crew;
m:locker; m:account-school=Öğrenci; m:account-group; m:tag; m:label; m:scissors-cutting; m:draw; m:compass=Pusula;
m:robot; m:code-tags=Kodlama; m:desktop-classic=Bilgisayar; m:mosque=Cami din kültürü; m:history=Tarih;
m:flag=Bayrak; m:chess-knight; m:piano; m:guitar-acoustic; m:volleyball;
f:school=Okul binası; f:graduation-cap=Mezuniyet kepi; f:backpack; f:books; f:open-book; f:closed-book;
f:blue-book=Mavi kitap; f:green-book=Yeşil kitap; f:orange-book=Turuncu kitap; f:notebook; f:ledger; f:memo;
f:pencil; f:pen; f:crayon; f:paintbrush; f:artist-palette; f:straight-ruler; f:triangular-ruler; f:scissors;
f:abacus; f:microscope=Mikroskop; f:telescope=Teleskop; f:test-tube=Deney tüpü; f:petri-dish=Petri kabı;
f:alembic=İmbik kimya; f:dna=DNA; f:atom-symbol=Atom; f:magnet; f:brain=Beyin; f:light-bulb; f:laptop;
f:musical-note=Nota; f:musical-score=Nota kağıdı; f:violin; f:drum; f:soccer-ball; f:basketball; f:trophy;
f:sports-medal=Spor madalyası; f:1st-place-medal; f:hundred-points; f:star=Yıldız; f:glowing-star=Parlayan yıldız;
f:bell; f:alarm-clock; f:teacher=Öğretmen; f:student=Öğrenci; f:scientist=Bilim insanı; f:artist=Ressam;
f:world-map=Dünya haritası; f:compass=Pusula; f:bus; f:name-badge; f:red-apple; f:glasses=Gözlük
"""),
('hayvan', 'Hayvanlar', """
f:dog-face=Köpek yüzü; f:dog=Köpek; f:poodle=Kaniş; f:guide-dog=Rehber köpek; f:cat-face=Kedi yüzü; f:cat=Kedi;
f:black-cat=Kara kedi; f:mouse-face=Fare yüzü; f:hamster=Hamster; f:rabbit-face=Tavşan yüzü; f:rabbit=Tavşan;
f:fox=Tilki; f:bear=Ayı; f:panda=Panda; f:koala=Koala; f:polar-bear=Kutup ayısı; f:tiger-face=Kaplan yüzü;
f:tiger=Kaplan; f:lion=Aslan; f:leopard=Leopar; f:cow-face=İnek yüzü; f:cow=İnek; f:ox=Öküz;
f:water-buffalo=Manda; f:pig-face=Domuz yüzü; f:pig=Domuz; f:boar=Yaban domuzu; f:horse-face=At yüzü; f:horse=At;
f:donkey=Eşek; f:zebra=Zebra; f:llama=Lama; f:rhinoceros=Gergedan; f:gorilla=Goril; f:monkey-face=Maymun yüzü;
f:monkey=Maymun; f:orangutan=Orangutan; f:sloth=Tembel hayvan; f:kangaroo=Kanguru; f:badger=Porsuk;
f:beaver=Kunduz; f:hedgehog=Kirpi; f:skunk=Kokarca; f:raccoon=Rakun; f:bat=Yarasa; f:wolf=Kurt; f:bison=Bizon;
f:chicken; f:rooster; f:hatching-chick=Yumurtadan çıkan civciv; f:baby-chick=Civciv;
f:front-facing-baby-chick=Civciv; f:bird; f:dove=Güvercin; f:eagle=Kartal; f:duck=Ördek; f:goose=Kaz;
f:owl=Baykuş; f:flamingo=Flamingo; f:peacock=Tavus kuşu; f:penguin=Penguen; f:turkey=Hindi; f:dodo=Dodo kuşu;
f:frog=Kurbağa; f:turtle=Kaplumbağa; f:lizard=Kertenkele; f:snake=Yılan; f:dragon-face=Ejderha yüzü; f:t-rex;
f:sauropod; f:whale=Balina; f:spouting-whale=Su fışkırtan balina; f:dolphin=Yunus; f:seal=Fok; f:fish;
f:tropical-fish=Tropikal balık; f:blowfish=Balon balığı; f:shark=Köpek balığı; f:octopus=Ahtapot; f:squid;
f:jellyfish=Denizanası; f:crab; f:lobster; f:shrimp; f:spiral-shell=Deniz kabuğu; f:snail; f:butterfly;
f:bug=Tırtıl; f:ant; f:honeybee; f:beetle; f:lady-beetle; f:cricket=Çekirge; f:cockroach=Hamam böceği;
f:spider=Örümcek; f:spider-web=Örümcek ağı; f:scorpion=Akrep; f:mosquito=Sivrisinek; f:fly=Sinek; f:worm;
f:paw-prints=Pati izleri; f:unicorn; f:feather=Tüy; f:nest-with-eggs; f:bone=Kemik;
m:cat=Kedi; m:dog=Köpek; m:dog-side=Köpek yandan; m:cow=İnek süt; m:pig=Domuz; m:sheep=Koyun; m:horse=At;
m:donkey=Eşek; m:rabbit=Tavşan; m:bird; m:owl=Baykuş; m:duck; m:penguin=Penguen; m:turkey=Hindi; m:fish=Balık;
m:shark=Köpek balığı; m:dolphin=Yunus; m:jellyfish=Denizanası; m:turtle=Kaplumbağa; m:tortoise=Kara kaplumbağası;
m:snake=Yılan; m:spider; m:bee; m:butterfly; m:ladybug; m:snail; m:elephant=Fil; m:panda=Panda; m:koala=Koala;
m:kangaroo=Kanguru; m:bat=Yarasa; m:rodent=Fare kemirgen; m:unicorn; m:paw; m:bone=Kemik; m:bug; m:fishbowl;
m:dog-service=Hizmet köpeği; m:horseshoe=Nal
"""),
('sus', 'Süsler ve özel günler', """
f:red-heart; f:pink-heart=Pembe kalp; f:sparkling-heart=Parlayan kalp; f:growing-heart=Büyüyen kalp;
f:beating-heart=Atan kalp; f:two-hearts=İki kalp; f:revolving-hearts=Dönen kalpler; f:heart-with-ribbon;
f:heart-decoration=Kalp süsü; f:heart-exclamation=Kalp ünlem; f:mending-heart=Sargılı kalp;
f:broken-heart=Kırık kalp; f:heart-on-fire=Yanan kalp; f:love-letter; f:star; f:glowing-star;
f:shooting-star=Kayan yıldız; f:sparkles; f:dizzy=Yıldız halkası; f:sparkle=Pırıltı;
f:eight-pointed-star=Sekiz köşeli yıldız; f:sun; f:sun-with-face=Gülen güneş; f:rainbow; f:cloud=Bulut;
f:snowflake; f:snowman=Kardan adam; f:comet=Kuyruklu yıldız; f:crown; f:gem-stone=Elmas mücevher;
f:ring=Yüzük nişan düğün; f:ribbon; f:wrapped-gift; f:balloon; f:party-popper=Konfeti kutlama;
f:confetti-ball=Konfeti topu; f:birthday-cake; f:cupcake; f:candle; f:clinking-glasses=Kadeh tokuşturma;
f:bottle-with-popping-cork; f:fireworks=Havai fişek; f:sparkler=Maytap; f:firecracker=Fişek;
f:christmas-tree=Yılbaşı ağacı; f:santa-claus=Noel baba; f:mrs-claus=Noel anne; f:jack-o-lantern=Balkabağı feneri;
f:ghost; f:star-and-crescent=Ay yıldız bayram ramazan; f:mosque=Cami; f:kaaba=Kabe hac; f:diya-lamp=Kandil;
f:red-envelope=Kırmızı zarf; f:red-paper-lantern=Fener; f:wind-chime=Rüzgar çanı; f:wedding=Düğün;
f:bouquet; f:rose; f:tulip; f:sunflower; f:cherry-blossom; f:hibiscus; f:four-leaf-clover; f:butterfly; f:dove;
f:rosette; f:trophy; f:1st-place-medal; f:sports-medal; f:military-medal=Madalya nişan;
f:reminder-ribbon=Farkındalık kurdelesi; f:musical-notes=Notalar; f:musical-note;
f:grinning-face=Gülen yüz; f:grinning-face-with-big-eyes=Kocaman gülen yüz;
f:beaming-face-with-smiling-eyes=Işıl ışıl gülen yüz; f:face-with-tears-of-joy=Gülmekten ağlayan yüz;
f:slightly-smiling-face=Hafif gülümseyen yüz; f:winking-face=Göz kırpan yüz;
f:smiling-face-with-smiling-eyes=Mutlu yüz; f:smiling-face-with-heart-eyes=Kalp gözlü yüz;
f:smiling-face-with-hearts=Kalpli yüz; f:star-struck=Yıldız gözlü yüz; f:face-blowing-a-kiss=Öpücük gönderen yüz;
f:smiling-face-with-sunglasses=Güneş gözlüklü yüz; f:partying-face=Parti yüzü; f:smiling-face-with-halo=Melek yüz;
f:nerd-face=İnek yüz gözlüklü; f:thinking-face=Düşünen yüz; f:sleeping-face; f:crying-face=Ağlayan yüz;
f:angry-face=Kızgın yüz; f:hugging-face=Sarılan yüz; f:zany-face=Şaşkın komik yüz;
f:face-savoring-food=Lezzetli yüz; f:grinning-cat=Gülen kedi; f:smiling-cat-with-heart-eyes=Kalp gözlü kedi;
f:hundred-points; f:check-mark; f:cross-mark=Çarpı; f:double-exclamation-mark=Çift ünlem;
f:red-exclamation-mark=Ünlem; f:red-question-mark=Soru işareti; f:speech-balloon=Konuşma balonu;
f:thought-balloon=Düşünce balonu; f:zzz; f:collision=Patlama; f:sweat-droplets=Su damlaları; f:fire;
f:peace-symbol=Barış; f:yin-yang=Yin yang; f:infinity=Sonsuzluk; f:nazar-amulet=Nazar boncuğu;
f:hamsa=Fatma ana eli; f:magic-wand; f:crystal-ball=Kristal küre; f:top-hat=Silindir şapka; f:lipstick=Ruj;
m:heart; m:heart-multiple=Kalpler; m:star; m:star-four-points=Dört köşeli yıldız; m:star-face=Gülen yıldız;
m:shimmer=Parıltı ışıltı; m:creation=Yıldız tozu; m:crown; m:diamond-stone; m:ribbon; m:flower; m:flower-tulip;
m:clover; m:feather=Tüy; m:butterfly; m:music; m:music-note=Nota; m:emoticon-happy; m:emoticon-excited=Heyecanlı yüz;
m:emoticon-cool=Havalı yüz; m:emoticon-kiss=Öpücük yüz; m:emoticon-wink=Göz kırpan yüz;
m:emoticon-tongue=Dil çıkaran yüz; m:emoticon-lol=Kahkaha yüz; m:emoticon-sad=Üzgün yüz;
m:emoticon-angry=Kızgın yüz; m:emoticon-neutral=Nötr yüz; m:hand-heart; m:hand-peace=Barış işareti el;
m:thumb-up; m:hand-clap=Alkış; m:gift; m:cake; m:cake-variant=Pasta dilimi; m:cupcake; m:candle; m:balloon;
m:party-popper; m:firework=Havai fişek; m:glass-flute=Kutlama kadehi; m:ring=Yüzük; m:bow-tie=Papyon;
m:pine-tree; m:snowflake; m:snowman; m:candycane; m:bell; m:stocking=Yılbaşı çorabı; m:ornament=Yılbaşı süsü;
m:string-lights=Işık zinciri; m:star-crescent=Ay yıldız bayram; m:mosque; m:moon-waning-crescent=Hilal ay;
m:hands-pray=Dua; m:sheep; m:egg-easter=Süslü yumurta; m:halloween=Cadılar bayramı; m:pumpkin; m:ghost;
m:spider-web=Örümcek ağı; m:weather-sunny; m:weather-night=Ay gece; m:cloud=Bulut; m:looks=Gökkuşağı;
m:umbrella; m:leaf-maple; m:peace=Barış; m:yin-yang=Yin yang; m:infinity=Sonsuz; m:check-bold; m:close-thick=Çarpı;
m:exclamation-thick=Ünlem; m:help=Soru işareti; m:arrow-right-bold=Sağ ok; m:arrow-left-bold=Sol ok;
m:arrow-up-bold; m:arrow-down-bold=Aşağı ok; m:circle=Daire; m:square=Kare; m:triangle=Üçgen; m:hexagon;
m:rhombus=Baklava; m:octagon=Sekizgen; m:decagram=Yıldız rozet; m:seal; m:medal; m:trophy; m:flag;
m:map-marker; m:human-male-female=Çift
"""),
('uyari', 'Uyarı ve tehlike', """
m:exclamation-thick@tri=Genel tehlike dikkat; m:flash@tri=Elektrik tehlikesi yüksek gerilim; m:fire@tri=Yanıcı madde;
m:skull-crossbones@tri=Zehirli madde; m:biohazard@tri=Biyolojik tehlike; m:radioactive@tri=Radyoaktif;
m:heat-wave@tri=Sıcak yüzey; m:snowflake@tri=Düşük sıcaklık donma; m:laser-pointer@tri=Lazer ışını;
m:magnet@tri=Manyetik alan; m:bottle-tonic-skull@tri=Zehirli aşındırıcı sıvı; m:bomb@tri=Patlayıcı madde;
m:gas-cylinder@tri=Basınçlı tüp; m:forklift@tri=Forklift trafiği; m:weight@tri=Ağır yük;
m:hand-back-left@tri=El sıkışma ezilme; m:knife@tri=Kesici alet; m:water@tri=Islak kaygan zemin;
m:stairs@tri=Basamak düşme; m:dog-side@tri=Dikkat köpek var; m:glass-fragile@tri=Kırılabilir cam;
m:ear-hearing@tri=Yüksek ses gürültü; m:eye@tri=Göz tehlikesi; m:lungs@tri=Soluma tehlikesi toz;
m:bee@tri=Arı tehlikesi; m:peanut@tri=Alerjen içerir; m:car@tri=Araç çıkabilir; m:needle@tri=İğne batma;
m:virus@tri=Bulaşıcı hastalık; m:fan@tri=Dönen parça; m:cog@tri=Hareketli makine; m:wifi@tri=Radyo dalgası;
m:scissors-cutting@tri=Kesici makas; m:pot-steam@tri=Sıcak buhar; m:kettle-steam@tri=Kaynar su;
m:fire@dia=Yanıcı karo; m:skull-crossbones@dia=Akut zehirli karo; m:exclamation-thick@dia=Tahriş edici karo;
m:bomb@dia=Patlayıcı karo; m:gas-cylinder@dia=Basınçlı gaz karo; m:bottle-tonic-skull@dia=Aşındırıcı karo;
m:fish@dia=Çevreye zararlı karo; m:lungs@dia=Sağlık tehlikesi karo; m:biohazard@dia=Biyolojik karo;
m:alert=Dikkat üçgeni; m:alert-octagon=Dur uyarısı; m:alert-rhombus=Uyarı baklava; m:alert-decagram=Uyarı rozet;
m:alert-circle=Uyarı daire; m:exclamation-thick; m:biohazard=Biyolojik tehlike; m:radioactive=Radyoaktif;
m:skull-crossbones=Kuru kafa zehir; m:skull=Kuru kafa; m:fire; m:flash; m:flash-alert=Elektrik uyarısı;
m:lightning-bolt; m:bottle-tonic-skull=Zehirli şişe; m:gas-cylinder; m:bomb=Bomba patlayıcı; m:nuke=Nükleer;
m:chemical-weapon=Kimyasal tehlike; m:molecule-co2=Karbondioksit; m:molecule-co=Karbonmonoksit;
m:bacteria=Bakteri; m:virus=Virüs; m:fire-alert=Yangın uyarısı; m:fire-extinguisher; m:fire-hydrant=Yangın musluğu;
m:smoke-detector; m:exit-run=Acil çıkış; m:hazard-lights=Dörtlü flaşör; m:traffic-cone=Trafik konisi;
m:sign-caution=Dikkat levhası; m:heat-wave=Sıcak ısı; m:laser-pointer=Lazer; m:magnet; m:ear-hearing=Kulak işitme;
m:eye; m:lungs=Akciğer; m:shark-fin=Köpek balığı yüzgeci; m:volcano=Yanardağ; m:tsunami=Tsunami;
m:home-flood=Su baskını; m:weather-lightning=Yıldırım; m:weather-tornado=Hortum; m:wall-fire=Yangın duvarı;
m:fence-electric=Elektrikli çit; m:transmission-tower; m:knife; m:needle=Şırınga iğne; m:glass-fragile; m:weight;
m:forklift; m:snake; m:spider; m:bee; m:dog-side;
f:warning=Uyarı işareti; f:high-voltage; f:fire; f:biohazard=Biyolojik tehlike; f:radioactive=Radyoaktif;
f:skull-and-crossbones=Kuru kafa; f:skull=Kafatası; f:bomb=Bomba; f:collision; f:construction;
f:police-car-light=Siren ışığı; f:fire-extinguisher=Yangın tüpü; f:ring-buoy=Can simidi; f:stop-sign=Dur levhası;
f:children-crossing; f:microbe=Mikrop; f:hot-springs=Sıcak buhar; f:cold-face=Soğuk; f:hot-face=Sıcak
"""),
('yasak', 'Yasak ve zorunlu', """
m:smoking@ban=Sigara içilmez; m:fire@ban=Ateşle yaklaşmayın; m:hand-back-left@ban=Dokunmayın;
m:walk@ban=Yaya giremez; m:human-child@ban; m:baby-face@ban; m:cellphone@ban=Telefon kullanılmaz;
m:camera@ban=Fotoğraf çekilmez; m:food@ban=Yiyecek yasak; m:cup@ban=İçecek yasak;
m:silverware-fork-knife@ban=Yenmez gıda değil; m:bottle-tonic@ban=İçilmez; m:water@ban=Su ile temas ettirmeyin;
m:faucet@ban=İçme suyu değil; m:dog-side@ban=Evcil hayvan giremez; m:car@ban=Araç giremez;
m:bicycle@ban=Bisiklet giremez; m:forklift@ban=Forklift giremez; m:volume-high@ban=Sessiz olun gürültü yapmayın;
m:lightbulb@ban=Işığı açmayın; m:power-plug@ban=Fişe takmayın; m:trash-can@ban=Çöpe atmayın;
m:microwave@ban=Mikrodalgaya uygun değil; m:dishwasher@ban=Bulaşık makinesine uygun değil;
m:fridge@ban=Buzdolabına koymayın; m:snowflake@ban=Dondurmayın; m:white-balance-sunny@ban;
m:iron@ban=Ütülenmez; m:washing-machine@ban=Makinede yıkanmaz; m:tumble-dryer@ban=Kurutucuya atılmaz;
m:scissors-cutting@ban=Kesmeyin; m:knife@ban; m:shoe-sneaker@ban=Ayakkabıyla girilmez; m:run@ban=Koşmayın;
m:swim@ban=Yüzülmez; m:elevator@ban=Asansörü kullanmayın; m:weight@ban=Üstüne yük koymayın;
m:magnet@ban=Mıknatıs yaklaştırmayın; m:flash@ban=Flaş kullanmayın; m:drone@ban=Dron uçurulmaz;
m:music@ban=Müzik çalınmaz; m:parking@ban=Park yapılmaz; m:key@ban=Anahtar bırakmayın;
m:stairs@ban=Merdiveni kullanmayın; m:ladder@ban=Tırmanmayın; m:hook@ban; m:pill@ban=İlaç değildir yutmayın;
m:hard-hat@disc=Baret takın; m:safety-goggles@disc=Koruyucu gözlük takın; m:face-mask@disc=Maske takın;
m:headphones@disc=Kulaklık takın; m:hand-wash@disc=Ellerinizi yıkayın; m:shoe-formal@disc=İş ayakkabısı giyin;
m:tshirt-crew@disc=İş kıyafeti giyin; m:seatbelt@disc=Emniyet kemeri takın; m:lock@disc=Kilitleyin;
m:power-plug-off@disc=Fişi çekin; m:book-open-variant@disc=Kullanım kılavuzunu okuyun;
m:trash-can@disc=Çöpe atın; m:recycle@disc=Geri dönüştürün; m:walk@disc=Yaya yolu; m:eye@disc=Kontrol edin;
m:door-closed@disc=Kapıyı kapalı tutun; m:lightbulb@disc=Işığı kapatın; m:faucet@disc=Musluğu kapatın;
m:human-child@disc=Çocuklar gözetim altında; m:hand-back-left@disc=Tırabzanı tutun;
f:gloves@disc=Eldiven takın; f:safety-vest@disc=Yelek giyin; f:goggles@disc=Gözlük takın;
m:cancel=Yasak işareti; m:block-helper=Yasak; m:close-octagon=Dur; m:minus-circle=Girilmez; m:do-not-disturb=Rahatsız etmeyin;
m:smoking-off=Sigara yasak; m:hand-back-left-off=El değmesin; m:cellphone-off=Telefon kapalı;
m:camera-off=Kamera kapalı; m:food-off=Yiyecek yok; m:cup-off=İçecek yok; m:water-off; m:paw-off=Hayvan yasak;
m:volume-off=Ses kapalı sessiz; m:baby-carriage-off=Bebek arabası giremez; m:microwave-off=Mikrodalga yok;
m:dishwasher-off=Bulaşık makinesi yok; m:washing-machine-off=Çamaşır makinesi yok;
m:tumble-dryer-off=Kurutucu yok; m:fridge-off=Buzdolabı yok; m:fire-off=Ateş yok; m:lightbulb-off=Işık kapalı;
m:wifi-off=Wi-Fi yok; m:car-off=Araç yok; m:smoking=Sigara içme alanı;
f:no-entry=Giriş yasak; f:prohibited=Yasak; f:no-smoking=Sigara içilmez; f:no-littering=Çöp atmayın;
f:non-potable-water=İçilmez su; f:no-bicycles=Bisiklet yasak; f:no-pedestrians=Yaya giremez;
f:no-mobile-phones=Telefon yasak; f:no-one-under-eighteen=18 yaş altı giremez; f:children-crossing;
f:stop-sign; f:litter-in-bin-sign=Çöpü kutuya atın; f:potable-water=İçme suyu
"""),
('geri', 'Geri dönüşüm ve bakım', """
m:recycle; m:recycle-variant=Geri dönüşüm okları; m:trash-can; m:delete=Atık çöp; m:delete-variant=Çöp kovası;
m:compost; m:leaf=Doğa dostu yaprak; m:sprout; m:earth; m:water; m:bottle-soda; m:bottle-wine;
m:glass-fragile=Cam atık; m:newspaper=Kağıt atık gazete; m:file; m:package-variant-closed; m:battery=Pil atık;
m:lightbulb; m:cellphone; m:oil=Atık yağ; m:tshirt-crew; m:hanger; m:shoe-sneaker; m:pill=İlaç hap;
m:needle; m:biohazard; m:food-apple; m:coffee; m:cup; m:silverware-fork-knife; m:tree; m:solar-power;
m:wind-turbine=Rüzgar türbini enerji; m:washing-machine=Makinede yıkanır; m:hand-wash=Elde yıkama;
m:tumble-dryer=Kurutucu; m:iron; m:water-thermometer=Yıkama sıcaklığı; m:thermometer; m:white-balance-sunny;
m:triangle-outline=Ağartıcı kullanılabilir; m:circle-outline=Kuru temizleme; m:square-outline=Kurutma;
m:close-thick; m:spray-bottle; m:lotion; m:broom; m:vacuum; m:dishwasher=Bulaşık makinesinde yıkanır;
m:microwave=Mikrodalgaya uygun; m:fridge=Buzdolabında saklayın; m:snowflake=Dondurucuya uygun;
m:silverware-clean; m:food-fork-drink=Gıda ile temasa uygun;
m:washing-machine@ban; m:iron@ban; m:tumble-dryer@ban; m:triangle-outline@ban=Ağartıcı kullanmayın;
m:circle-outline@ban=Kuru temizleme yapmayın; m:microwave@ban; m:dishwasher@ban; m:snowflake@ban;
m:hand-wash@ban=Yıkamayın; m:trash-can@ban; m:recycle@disc; m:trash-can@disc; m:battery@ban=Pili çöpe atmayın;
f:recycling-symbol=Geri dönüşüm işareti; f:wastebasket; f:litter-in-bin-sign; f:no-littering; f:seedling;
f:droplet; f:battery; f:light-bulb; f:newspaper=Gazete; f:rolled-up-newspaper=Rulo gazete; f:package; f:soap;
f:sponge; f:bubbles; f:basket; f:t-shirt; f:socks; f:thread; f:sewing-needle; f:oil-drum; f:deciduous-tree
"""),
('saglik', 'Sağlık, ilaç ve alerjen', """
m:pill=Hap ilaç; m:pill-multiple=Haplar ilaçlar; m:medication=İlaç kutusu; m:bottle-tonic-plus=Şurup ilaç şişesi;
m:needle; m:iv-bag=Serum; m:bandage=Yara bandı; m:medical-bag=İlk yardım çantası;
m:medical-cotton-swab=Pamuklu çubuk; m:hospital-box=İlk yardım artı; m:hospital=Hastane sağlık artı;
m:ambulance=Ambulans; m:stethoscope=Stetoskop; m:thermometer; m:heart-pulse=Nabız kalp; m:blood-bag=Kan torbası;
m:water; m:eye; m:ear-hearing; m:tooth=Diş; m:lungs; m:stomach=Mide; m:brain; m:allergy=Alerji; m:diabetes=Diyabet şeker;
m:mortar-pestle=Havan eczane; m:prescription=Reçete; m:pharmacy=Eczane; m:doctor=Doktor;
m:wheelchair-accessibility=Tekerlekli sandalye engelli; m:human-pregnant=Hamile; m:baby-bottle; m:mother-nurse;
m:sleep; m:scale-bathroom=Baskül kilo; m:run; m:yoga=Yoga; m:meditation=Meditasyon; m:spa=Spa bakım; m:glasses;
m:toothbrush-paste; m:lotion; m:lotion-plus=Krem merhem; m:hand-wash; m:face-mask=Maske; m:virus; m:bacteria;
m:smoking-off; m:eyedropper=Damlalık; m:test-tube; m:microscope; m:dna; m:heart; m:human-cane=Yaşlı baston;
m:peanut; m:peanut-off=Fıstıksız; m:barley; m:barley-off=Glütensiz; m:egg=Yumurta; m:egg-off=Yumurtasız;
m:cow; m:cow-off=Sütsüz laktozsuz; m:cheese; m:cheese-off=Peynirsiz; m:fish; m:fish-off=Balıksız;
m:soy-sauce; m:soy-sauce-off=Soyasız; m:corn; m:corn-off=Mısırsız; m:mushroom-off=Mantarsız;
m:food-steak-off=Etsiz; m:leaf=Vegan bitkisel; m:sprout; m:carrot=Vejetaryen; m:food-halal=Helal;
m:pig-variant=Domuz eti; m:candy-off=Şekersiz; m:spoon-sugar; m:shaker; m:coffee; m:coffee-off=Kafeinsiz;
m:chili-hot=Acı; m:chili-off=Acısız; m:fruit-citrus-off=Narenciyesiz; m:sausage-off=Sucuksuz; m:bee;
m:glass-cocktail-off=Alkolsüz; m:liquor=Alkol içerir;
m:pill@tri=İlaç dikkat; m:human-child@ban; m:hospital-box@disc=İlk yardım noktası; m:needle@ban=İğne kullanmayın;
m:glass-wine@ban=Alkol kullanmayın; m:car@ban=Araç kullanmayın ilaç; m:white-balance-sunny@ban;
m:thermometer@tri=Sıcaklığa dikkat serin yerde; m:human-pregnant@ban=Hamilelikte kullanmayın;
f:pill=Hap; f:syringe=Şırınga aşı; f:adhesive-bandage=Yara bandı; f:stethoscope=Stetoskop;
f:thermometer=Termometre; f:drop-of-blood=Kan damlası; f:x-ray=Röntgen; f:tooth=Diş; f:lungs=Akciğer;
f:anatomical-heart=Kalp organ; f:brain; f:eye=Göz; f:ear=Kulak; f:nose=Burun; f:medical-symbol=Tıp sembolü;
f:hospital=Hastane; f:ambulance; f:health-worker=Sağlık çalışanı; f:face-with-medical-mask=Maskeli yüz;
f:face-with-thermometer=Ateşli hasta; f:face-with-head-bandage=Yaralı; f:sneezing-face=Hapşıran nezle;
f:nauseated-face=Mide bulantısı; f:microbe; f:test-tube; f:petri-dish; f:dna; f:wheelchair-symbol=Engelli işareti;
f:manual-wheelchair=Tekerlekli sandalye; f:white-cane=Görme engelli bastonu; f:ear-with-hearing-aid=İşitme cihazı;
f:lotion-bottle; f:soap; f:glass-of-milk; f:peanuts; f:egg; f:shrimp; f:fish; f:bread; f:sheaf-of-rice;
f:chestnut; f:honey-pot; f:strawberry; f:leafy-green
"""),
('giyim', 'Giyim ve takı', """
f:t-shirt=Tişört; f:running-shirt=Atlet forma; f:womans-clothes=Bluz gömlek; f:dress=Elbise; f:jeans=Kot pantolon;
f:shorts=Şort; f:coat=Mont kaban; f:lab-coat=Önlük; f:safety-vest=Yelek; f:kimono=Sabahlık; f:sari=Sari şal;
f:one-piece-swimsuit=Mayo; f:bikini=Bikini; f:briefs=İç çamaşırı; f:socks=Çorap; f:gloves=Eldiven; f:scarf=Atkı;
f:necktie=Kravat; f:billed-cap=Şapka kasket; f:womans-hat=Hasır şapka; f:top-hat=Silindir şapka; f:crown=Taç;
f:running-shoe=Spor ayakkabı; f:mans-shoe=Erkek ayakkabı; f:high-heeled-shoe=Topuklu ayakkabı; f:flat-shoe=Babet;
f:womans-sandal=Sandalet; f:thong-sandal=Terlik; f:womans-boot=Çizme; f:hiking-boot=Bot; f:ballet-shoes=Bale ayakkabısı;
f:handbag=El çantası; f:purse=Cüzdan çanta; f:backpack=Sırt çantası; f:glasses=Gözlük; f:sunglasses=Güneş gözlüğü;
f:goggles=Koruyucu gözlük; f:ring=Yüzük; f:gem-stone=Mücevher taş; f:watch=Kol saati; f:lipstick=Ruj makyaj;
f:nail-polish=Oje; f:ribbon=Kurdele toka; f:thread=Makara iplik; f:yarn=Yün yumak örgü; f:sewing-needle=Dikiş iğnesi;
f:safety-pin=Çengelli iğne; f:closed-umbrella=Şemsiye kapalı; f:umbrella=Şemsiye;
m:tshirt-crew=Tişört düz; m:tshirt-v=V yaka; m:hanger=Askı; m:coat-rack=Portmanto askılık; m:lingerie=İç giyim;
m:tie=Kravat düz; m:bow-tie=Papyon; m:hat-fedora=Fötr şapka; m:shoe-sneaker=Spor ayakkabı düz; m:shoe-formal=Klasik ayakkabı;
m:shoe-heel=Topuklu; m:shoe-ballet=Babet düz; m:shoe-cleat=Krampon; m:shoe-print=Ayakkabı izi numara; m:glasses=Gözlük düz;
m:sunglasses=Güneş gözlüğü düz; m:watch=Saat kol; m:ring=Yüzük alyans; m:diamond-stone=Pırlanta elmas; m:diamond=Elmas şekli;
m:necklace=Kolye; m:crown=Taç kral; m:purse=Çanta; m:wallet=Cüzdan; m:bag-personal=Sırt çantası düz; m:lipstick=Ruj;
m:hair-dryer=Saç kurutma; m:mirror=Ayna; m:needle=İğne; m:tape-measure=Mezura ölçü beden; m:ruler=Cetvel;
m:scissors-cutting=Makas kesim; m:content-cut=Makas; m:tag=Fiyat etiketi; m:sale=İndirim; m:percent=Yüzde;
m:hand-coin=Ödeme; m:shopping=Alışveriş çantası; m:store=Mağaza; m:gift=Hediye; m:washing-machine=Makinede yıkama;
m:iron=Ütü; m:umbrella=Şemsiye düz
"""),
('isaret', 'Oklar, sayılar ve işaretler', """
m:arrow-up-bold=Yukarı ok; m:arrow-down-bold=Aşağı ok; m:arrow-left-bold=Sol ok; m:arrow-right-bold=Sağ ok;
m:arrow-up=İnce yukarı ok; m:arrow-down=İnce aşağı ok; m:arrow-left=İnce sol ok; m:arrow-right=İnce sağ ok;
m:arrow-top-left=Sol üst ok; m:arrow-top-right=Sağ üst ok; m:arrow-bottom-left=Sol alt ok; m:arrow-bottom-right=Sağ alt ok;
m:arrow-up-bold-circle=Yuvarlak yukarı ok; m:arrow-down-bold-circle=Yuvarlak aşağı ok; m:arrow-left-bold-circle=Yuvarlak sol ok;
m:arrow-right-bold-circle=Yuvarlak sağ ok; m:arrow-up-bold-box=Kare yukarı ok bu taraf yukarı; m:arrow-down-bold-box=Kare aşağı ok;
m:arrow-left-bold-box=Kare sol ok; m:arrow-right-bold-box=Kare sağ ok; m:chevron-up=Yukarı işareti; m:chevron-down=Aşağı işareti;
m:chevron-left=Sol işareti; m:chevron-right=Sağ işareti; m:swap-horizontal-bold=Sağ sol değiş; m:swap-vertical-bold=Yukarı aşağı değiş;
m:subdirectory-arrow-right=Dönüş oku; m:call-split=Ayrılan yol; m:call-merge=Birleşen yol; m:refresh=Yenile döngü;
m:rotate-right=Sağa çevir; m:rotate-left=Sola çevir; m:undo=Geri dön; m:redo=İleri;
m:hand-pointing-right=Sağı gösteren el; m:hand-pointing-left=Solu gösteren el; m:hand-pointing-up=Yukarıyı gösteren el;
m:hand-pointing-down=Aşağıyı gösteren el;
m:check-bold=Onay tik; m:check=İnce tik; m:check-circle=Yuvarlak tik tamam; m:check-all=Çift tik; m:check-decagram=Onaylı mühür;
m:close-thick=Çarpı; m:close=İnce çarpı; m:close-circle=Yuvarlak çarpı hayır; m:plus-thick=Artı; m:plus-circle=Yuvarlak artı;
m:minus-thick=Eksi; m:minus-circle=Yuvarlak eksi; m:equal=Eşittir; m:percent=Yüzde; m:asterisk=Yıldız işareti;
m:pound=Kare diyez numara; m:at=Et işareti e-posta; m:infinity=Sonsuz; m:exclamation-thick=Ünlem; m:help-circle=Soru işareti;
m:information=Bilgi; m:currency-try=Türk lirası TL; m:currency-usd=Dolar; m:currency-eur=Euro; m:currency-gbp=Sterlin;
m:numeric-0-circle=Sıfır 0; m:numeric-1-circle=Bir 1; m:numeric-2-circle=İki 2; m:numeric-3-circle=Üç 3; m:numeric-4-circle=Dört 4;
m:numeric-5-circle=Beş 5; m:numeric-6-circle=Altı 6; m:numeric-7-circle=Yedi 7; m:numeric-8-circle=Sekiz 8; m:numeric-9-circle=Dokuz 9;
m:numeric-1-box=Kare 1; m:numeric-2-box=Kare 2; m:numeric-3-box=Kare 3; m:numeric-4-box=Kare 4; m:numeric-5-box=Kare 5;
m:numeric-6-box=Kare 6; m:numeric-7-box=Kare 7; m:numeric-8-box=Kare 8; m:numeric-9-box=Kare 9; m:numeric-0-box=Kare 0;
m:alpha-a-circle=A harfi; m:alpha-b-circle=B harfi; m:alpha-c-circle=C harfi; m:alpha-d-circle=D harfi; m:alpha-e-circle=E harfi;
m:alpha-f-circle=F harfi; m:alpha-s-circle=S harfi beden; m:alpha-m-circle=M harfi beden; m:alpha-l-circle=L harfi beden;
m:alpha-x-circle=X harfi;
m:star=Yıldız; m:star-four-points=Dört köşeli yıldız parıltı; m:heart=Kalp; m:circle=Daire nokta; m:square=Kare;
m:triangle=Üçgen; m:hexagon=Altıgen; m:rhombus=Baklava; m:flag=Bayrak; m:bookmark=Yer imi; m:pin=Raptiye;
m:map-marker=Konum; m:home=Ev; m:phone=Telefon; m:cellphone=Cep telefonu; m:email=E-posta zarf; m:web=İnternet site;
m:wifi=Wi-Fi kablosuz; m:qrcode=QR kod; m:barcode=Barkod; m:clock=Saat; m:lightbulb=Fikir ampul; m:new-box=Yeni;
m:sale=İndirim; m:tag=Etiket; m:thumb-up=Beğen; m:thumb-down=Beğenme
"""),
('ifade', 'İfadeler ve el işaretleri', """
f:grinning-face=Gülen yüz; f:beaming-face-with-smiling-eyes=Sırıtan yüz; f:face-with-tears-of-joy=Gülmekten ağlayan;
f:smiling-face-with-smiling-eyes=Mutlu yüz; f:smiling-face-with-heart-eyes=Kalp gözlü aşık; f:smiling-face-with-hearts=Sevgi dolu yüz;
f:star-struck=Yıldız gözlü hayran; f:winking-face=Göz kırpan; f:face-blowing-a-kiss=Öpücük gönderen;
f:smiling-face-with-sunglasses=Gözlüklü havalı; f:partying-face=Kutlama parti yüzü; f:thinking-face=Düşünen yüz;
f:sleeping-face=Uyuyan yüz; f:crying-face=Ağlayan yüz; f:loudly-crying-face=Hüngür ağlayan; f:angry-face=Kızgın yüz;
f:astonished-face=Şaşkın yüz; f:flushed-face=Utanmış yüz; f:nerd-face=İnek çalışkan; f:zany-face=Şapşal yüz;
f:shushing-face=Sus işareti yapan; f:yawning-face=Esneyen yüz; f:face-with-medical-mask=Maskeli hasta yüz;
f:nauseated-face=Midesi bulanan; f:hot-face=Sıcaklamış yüz; f:cold-face=Üşüyen yüz; f:exploding-head=Kafası patlayan;
f:smiling-face-with-halo=Melek yüz; f:smiling-face-with-horns=Şeytan yüz; f:ghost=Hayalet; f:alien=Uzaylı; f:robot=Robot;
f:clown-face=Palyaço; f:skull=Kuru kafa; f:pile-of-poo=Kaka;
f:thumbs-up=Başparmak yukarı beğen; f:thumbs-down=Başparmak aşağı; f:clapping-hands=Alkış; f:folded-hands=Teşekkür dua eller;
f:ok-hand=Tamam el; f:victory-hand=Zafer işareti; f:waving-hand=El sallayan merhaba; f:raised-hand=Dur el; f:handshake=El sıkışma;
f:flexed-biceps=Güçlü kol; f:backhand-index-pointing-left=Solu gösteren parmak; f:backhand-index-pointing-up=Yukarıyı gösteren parmak;
f:backhand-index-pointing-down=Aşağıyı gösteren parmak; f:index-pointing-up=İşaret parmağı dikkat; f:crossed-fingers=Şans dile;
f:love-you-gesture=Seni seviyorum işareti; f:call-me-hand=Ara beni; f:writing-hand=Yazan el; f:raising-hands=Yaşasın eller;
f:heart-hands=Kalp yapan eller; f:pinching-hand=Azıcık;
f:red-heart=Kırmızı kalp; f:broken-heart=Kırık kalp; f:sparkling-heart=Parlayan kalp; f:two-hearts=İki kalp;
f:heart-with-arrow=Oklu kalp; f:growing-heart=Büyüyen kalp; f:hundred-points=Yüz puan tam not; f:collision=Patlama çarpma;
f:sparkles=Parıltı; f:fire=Ateş harika; f:star=Yıldız; f:glowing-star=Parlayan yıldız; f:dizzy=Dönen yıldız;
f:speech-balloon=Konuşma balonu; f:thought-balloon=Düşünce balonu; f:zzz=Uyku; f:eyes=Gözler bak; f:kiss-mark=Öpücük dudak;
f:check-mark-button=Onay kutusu; f:cross-mark=Çarpı işareti; f:exclamation-question-mark=Ünlem soru; f:red-exclamation-mark=Ünlem işareti;
f:red-question-mark=Soru işareti
"""),
('hobi', 'Spor, hobi ve seyahat', """
f:soccer-ball=Futbol topu; f:basketball=Basketbol topu; f:volleyball=Voleybol topu; f:tennis=Tenis; f:american-football=Amerikan futbolu;
f:baseball=Beyzbol; f:ping-pong=Masa tenisi; f:badminton=Badminton; f:bowling=Bovling; f:boxing-glove=Boks eldiveni;
f:martial-arts-uniform=Karate judo kıyafeti; f:goal-net=Kale; f:ice-skate=Buz pateni; f:skis=Kayak; f:sled=Kızak;
f:fishing-pole=Olta balık tutma; f:flag-in-hole=Golf; f:trophy=Kupa; f:sports-medal=Madalya; f:1st-place-medal=Birincilik madalyası;
f:2nd-place-medal=İkincilik madalyası; f:3rd-place-medal=Üçüncülük madalyası; f:bicycle=Bisiklet; f:kick-scooter=Scooter;
f:skateboard=Kaykay; f:roller-skate=Paten; f:person-swimming=Yüzme; f:person-running=Koşu; f:person-biking=Bisiklet süren;
f:person-lifting-weights=Halter ağırlık; f:person-in-lotus-position=Yoga meditasyon;
m:dumbbell=Dambıl spor salonu; m:weight-lifter=Ağırlık çalışan; m:yoga=Yoga; m:karate=Karate; m:hiking=Yürüyüş doğa; m:run=Koşan;
m:swim=Yüzen; m:bike=Bisiklet düz; m:whistle=Düdük; m:podium=Kürsü; m:trophy=Kupa düz; m:medal=Madalya düz;
f:guitar=Gitar; f:violin=Keman; f:trumpet=Trompet; f:saxophone=Saksafon; f:drum=Davul; f:musical-keyboard=Org piyano;
f:musical-note=Nota; f:musical-notes=Notalar müzik; f:microphone=Mikrofon; f:headphone=Kulaklık; f:radio=Radyo;
f:artist-palette=Boya paleti resim; f:paintbrush=Boya fırçası; f:crayon=Pastel boya; f:camera=Fotoğraf makinesi;
f:movie-camera=Film kamerası; f:clapper-board=Film klaket; f:film-frames=Film şeridi; f:television=Televizyon;
f:video-game=Oyun kolu; f:joystick=Atari kolu; f:game-die=Zar oyun; f:puzzle-piece=Yapboz parçası; f:chess-pawn=Satranç piyon;
f:teddy-bear=Oyuncak ayı; f:kite=Uçurtma; f:yo-yo=Yoyo; f:books=Kitaplar; f:open-book=Açık kitap okuma;
m:cards=Oyun kartları iskambil; m:puzzle=Yapboz; m:chess-knight=Satranç atı; m:piano=Piyano; m:palette=Palet; m:draw=Çizim;
f:airplane=Uçak; f:automobile=Otomobil araba; f:sport-utility-vehicle=Arazi aracı; f:pickup-truck=Kamyonet; f:bus=Otobüs; f:taxi=Taksi;
f:train=Tren vagon; f:locomotive=Lokomotif; f:ship=Gemi; f:sailboat=Yelkenli; f:canoe=Kano; f:motorcycle=Motosiklet;
f:motor-scooter=Skuter mobilet; f:tractor=Traktör; f:delivery-truck=Kamyon; f:helicopter=Helikopter; f:rocket=Roket;
f:fuel-pump=Benzin pompası yakıt; f:luggage=Bavul valiz; f:tent=Çadır; f:camping=Kamp; f:beach-with-umbrella=Plaj şemsiye;
f:desert-island=Ada; f:mountain=Dağ; f:snow-capped-mountain=Karlı dağ; f:national-park=Milli park doğa; f:world-map=Dünya haritası;
f:compass=Pusula; f:ticket=Bilet; f:admission-tickets=Giriş biletleri; f:ferris-wheel=Dönme dolap lunapark; f:circus-tent=Sirk çadırı;
f:anchor=Çapa tekne;
m:passport=Pasaport; m:bag-suitcase=Valiz düz; m:bag-carry-on=Kabin bagajı; m:caravan=Karavan; m:campfire=Kamp ateşi;
m:binoculars=Dürbün; m:map=Harita; m:gas-station=Akaryakıt istasyonu; m:car=Araba düz; m:ferry=Feribot vapur
"""),
]

# Material Symbols (s) ile boşlukları dolduran ekler.
EXTRA = {
'alet': """s:tools-power-drill=Matkap şarjlı vidalama; s:tools-pliers-wire-stripper=Kablo sıyırma pensesi yan keski;
s:tools-ladder=Katlanır merdiven; s:tools-level=Su terazisi; s:tools-wrench=Açık ağız anahtar;
s:tools-installation-kit=Montaj seti dübel vida; s:tools-flat-head=Düz uç tornavida; s:tools-phillips=Yıldız uç tornavida;
s:hardware=Çekiç nalbur hırdavat; s:handyman=Tamirat usta; s:plumbing=Tesisat boru anahtar; s:carpenter=Marangoz testere;
s:construction=İnşaat aletleri; s:home-repair-service=Tamir çantası; s:measuring-tape=Mezura metre;
s:square-foot=Ölçü gönye; s:straighten=Cetvel ölçü; s:design-services=Çizim cetvel kalem; s:architecture=Pergel;
s:imagesearch-roller=Boya rulosu; s:propane-tank=Tüp; s:tire-repair=Lastik tamiri; s:car-repair=Araba tamiri;
s:garden-cart=Bahçe arabası""",
'elektrik': """s:cable=Kablo; s:charger=Şarj aleti adaptör; s:outlet=Priz; s:electric-bolt=Elektrik şimşek;
s:electrical-services=Elektrik tesisatı; s:electric-meter=Elektrik sayacı; s:settings-input-hdmi=HDMI kablo;
s:settings-input-component=Bağlantı uçları kablo; s:settings-input-antenna=Anten girişi; s:sim-card=SIM kart;
s:sd-card=SD kart; s:memory=Bellek çip; s:sensors=Sensör; s:smart-outlet=Akıllı priz; s:battery-full=Dolu pil;
s:light=Aydınlatma lamba; s:wall-lamp=Aplik; s:table-lamp=Masa lambası; s:mode-fan=Fan pervane;
s:water-heater=Şofben termosifon; s:heat-pump=Isı pompası kombi; s:wind-power=Rüzgar enerjisi;
s:gas-meter=Doğalgaz sayacı; s:device-thermostat=Termostat; s:motion-sensor-active=Hareket sensörü;
s:plug-connect=Fiş bağlantı""",
'ev': """s:cleaning-bucket=Temizlik kovası; s:mop=Paspas; s:household-supplies=Temizlik malzemeleri deterjan;
s:cleaning-services=Temizlik; s:laundry=Çamaşır sepeti kirli; s:dry-cleaning=Kuru temizleme askı;
s:local-laundry-service=Çamaşır makinesi; s:blanket=Battaniye nevresim; s:checkroom=Askılık vestiyer;
s:shelves=Raflar; s:king-bed=Çift kişilik yatak; s:single-bed=Tek kişilik yatak; s:chair=Koltuk;
s:weekend=Kanepe; s:countertops=Mutfak tezgahı; s:kitchen=Mutfak; s:door-front=Dış kapı; s:window=Pencere;
s:yard=Bahçe avlu; s:roofing=Çatı; s:water-heater; s:soap=Sabunluk; s:sanitizer=Dezenfektan;
s:pest-control=Böcek ilacı; s:pest-control-rodent=Fare ilacı; s:pets=Evcil hayvan pati;
s:table-restaurant=Yemek masası; s:bedroom-baby=Bebek odası; s:bedroom-child=Çocuk odası; s:house=Ev;
s:cottage=Yazlık kulübe""",
'mutfak': """s:kitchen; s:oven=Fırın; s:skillet=Tava; s:skillet-cooktop=Ocakta tava; s:cooking=Yemek pişirme;
s:flatware=Çatal kaşık; s:countertops; s:egg=Yumurta; s:grocery=Market alışveriş; s:bakery-dining=Fırın ürünleri kruvasan;
s:nutrition=Meyve beslenme; s:lunch-dining=Öğle yemeği hamburger; s:dinner-dining=Akşam yemeği;
s:soup-kitchen=Çorba kazan; s:ramen-dining=Kase yemek; s:restaurant=Restoran çatal bıçak; s:icecream=Dondurma;
s:water-drop=Su damlası; s:outdoor-grill=Mangal; s:inventory-2=Saklama kutusu stok; s:ac-unit=Soğuk dondurucu kar""",
'cocuk': """s:child-care=Çocuk bakımı bebek yüzü; s:child-friendly=Bebek arabası; s:stroller=Puset;
s:crib=Bebek karyolası; s:high-chair=Mama sandalyesi; s:baby-changing-station=Alt değiştirme ünitesi;
s:bedroom-baby; s:bedroom-child; s:pediatrics=Çocuk sağlığı emzik; s:toys=Oyuncak; s:toys-and-games=Oyuncaklar;
s:toys-fan=Fırıldak; s:child-hat=Bebek şapkası; s:breastfeeding=Emzirme; s:pregnancy=Hamilelik;
s:kid-star=Yıldız çocuk; s:family-star=Aile; s:escalator-warning=Çocuğun elini tutun; s:no-stroller=Bebek arabası giremez;
s:account-child=Ebeveyn çocuk; s:backpack=Çanta; s:roller-skating=Paten; s:sports-soccer=Futbol;
s:sports-basketball=Basketbol; s:sports-esports=Oyun kolu; s:celebration=Kutlama; s:parent-child-dining=Çocuklu aile""",
'saglik': """s:medication=İlaç; s:medication-liquid=Şurup; s:vaccines=Aşı; s:syringe=Şırınga;
s:medical-services=İlk yardım çantası; s:healing=Yara bandı; s:health-and-safety=Sağlık güvenlik kalkan;
s:emergency=Acil; s:health-cross=Sağlık artı; s:ecg-heart=Kalp ritmi; s:bloodtype=Kan grubu; s:dentistry=Diş;
s:allergy=Alerji; s:allergies=Alerjiler; s:masks=Maske; s:medical-mask=Tıbbi maske; s:sanitizer; s:soap;
s:wash=El yıkama; s:sick=Hasta; s:coronavirus=Virüs; s:hearing-aid=İşitme cihazı; s:elderly=Yaşlı;
s:pregnant-woman=Hamile; s:accessible=Engelli; s:medical-information=Sağlık bilgisi; s:home-health=Evde sağlık;
s:pediatrics; s:nutrition; s:wheat=Buğday glüten; s:no-food=Yiyecek yasak aç karnına;
s:cruelty-free=Hayvan dostu tavşan; s:eco=Çevre dostu yaprak; s:skull=Kuru kafa""",
'yasak': """s:do-not-touch=Dokunmayın; s:do-not-step=Basmayın; s:no-food; s:no-drinks=İçecek yasak;
s:smoke-free=Sigara içilmez; s:no-stroller; s:block=Yasak; s:dangerous=Tehlikeli dur; s:no-backpack=Çanta yasak;
s:pill-off=İlaç yok; s:not-accessible=Engelli erişimi yok; s:hearing-disabled=İşitme engelli""",
'uyari': """s:warning=Uyarı üçgeni; s:dangerous; s:emergency-home=Acil durum; s:skull; s:propane-tank; s:coronavirus;
s:pest-control; s:escalator-warning; s:electric-bolt; s:health-and-safety; s:emergency""",
'geri': """s:recycling=Geri dönüşüm; s:compost=Kompost; s:eco; s:laundry; s:dry-cleaning; s:local-laundry-service;
s:wash; s:water-drop; s:cruelty-free; s:nest-eco-leaf=Eko yaprak; s:household-supplies; s:cleaning-bucket;
s:wind-power""",
'kargo': """s:local-shipping=Kargo kamyonu; s:package-2=Koli; s:inventory-2; s:pallet=Palet; s:hand-package=Elden teslim;
s:moped-package=Motorlu kurye; s:sell=Fiyat etiketi; s:new-label=Yeni etiket; s:redeem=Hediye çeki;
s:delivery-truck-bolt=Hızlı kargo""",
'bahce': """s:yard; s:grass=Çim; s:potted-plant=Saksı; s:park=Park ağaç; s:eco; s:agriculture=Tarım traktör;
s:garden-cart; s:outdoor-garden=Bahçe; s:pest-control; s:emoji-nature=Arı doğa; s:water-drop; s:compost;
s:home-and-garden=Ev ve bahçe""",
'okul': """s:backpack; s:menu-book=Ders kitabı; s:science=Deney kimya; s:biotech=Mikroskop; s:calculate=Hesap;
s:architecture; s:square-foot; s:sports-soccer; s:sports-basketball; s:sports-volleyball=Voleybol;
s:sports-tennis=Tenis; s:sports-handball=Hentbol; s:sports-gymnastics=Jimnastik; s:theater-comedy=Tiyatro;
s:award-star=Ödül yıldızı; s:kid-star""",
'ofis': """s:new-label; s:inventory-2; s:shelves; s:signature=İmza; s:edit=Düzenle kalem;
s:punch-clock=Mesai saati; s:calculate""",
'sus': """s:celebration; s:redeem; s:favorite=Kalp; s:auto-awesome=Parıltı yıldız; s:diamond=Elmas;
s:mood=Gülen yüz; s:sentiment-very-satisfied=Çok mutlu yüz; s:sentiment-excited=Heyecanlı yüz;
s:sentiment-calm=Sakin yüz; s:award-star; s:kid-star""",
'hayvan': """s:pets; s:cruelty-free; s:pest-control=Böcek; s:pest-control-rodent=Fare; s:emoji-nature; s:bug-report=Böcek""",
'yiyecek': """s:egg; s:egg-alt=Sahanda yumurta; s:bakery-dining; s:nutrition; s:lunch-dining; s:dinner-dining;
s:ramen-dining; s:icecream; s:wheat; s:grocery; s:soup-kitchen; s:restaurant""",
}
