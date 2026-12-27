# Oyun algoritmaları: envanter ve çözüm planı

Kanıt: orijinal istemci betiklerinin statik çözümü (`decoded-51866562103-1` sürümündeki `script-marshal-51867853769.zip`, 4.597 betik). Çalışan istemciyle karşılaştırılmadı.
Tablolar: `catalog/tables/table-<kimlik>.json`. Kod: `game-rules.mjs`. Denetim: `node tools/audit-game-rules.mjs ../vault`.

| Sistem | Durum | Betik | Tablo |
|---|---|---|---|
| R25 saygı | **Kodlandı** | `hero\hero_data.py` | hero 357954bd, pay_skill_points 240087a5, pay_skill_points_action |
| Komutan seviyesi, komuta, unvan | **Kodlandı**; güç/odak/hız ekleri sunucudan gelir | `hero\hero_data.py` | hero_level cafbc63b |
| Yetenek değeri ve olasılığı | **Kodlandı** | `skill\skill_util.py` | skill a430a666, skill_detail e9569cad, skill_effect 359ce4d4 |
| Ekipman, ustalık, alt özellik, arıtma | **Kodlandı** | `equipment\equipment_data.py`, `equipment_util.py` | equipment 981964b5, rarity 16d7d3ad, mastery a9283dbc |
| Asker nitelikleri, kapasite, eğitim süresi | **Kodlandı** | `troop_tech\troop_tech_data.py`, `army\army_data_new.py`, `army\troop_data.py` | troop d41d7740 |
| Irk ve birlik etkileri | **Kodlandı**: kimlik, kapsam, değer (`combat-bonuses.mjs`); aynı andaki etkilerin sırası bilinmiyor | `skill\skill_util.py` | race fe752ab5, skill_effect 359ce4d4 |
| Kaynak üretimi, altın toplama | **Kodlandı** | `user\user_res_data.py`, `city\tax_data.py` | res_output 54943319 |
| Şehir geliştirme | **Kodlandı**: ön koşul, sıra, maliyet, süre, iptal iadesi (`economy-rules.mjs`) | `city\build_data.py` | build_level 47f05133, build 0e9adec8 |
| Yürüyüş süresi, zindelik | **Kodlandı**; ordunun ham hızı sunucudan gelir | `army\army_data_new.py`, `army_operation\army_op_utils.py` | — |
| Savaş turları, tetiklenme sırası, hasar | **İstemcide formül yok; komutan hasarı, odak ve iyileştirme özgün raporlarla doğrulandı** (`battle-formula.mjs`) | `report\report_parser.py`; olay dili çözüldü | skill_detail e9569cad |

## Çözülen kurallar

```
R seviyesi  = eşik(i) > saygı olan ilk i−1;  eşik(i) = komutan.respect + puan[kademe·100 + i]
komuta(L)   = ⌊(command_base + (L−1)·command_grow) / 100⌋
yetenek     = (init + (100−init)·L/Lmax)/100 · (sabit + nitelik_payı/200 · nitelik)
olasılık    = ilk + L/Lmax · (son − ilk)
hasar       = ⌊base/100⌋+1 … ⌊base/100⌋+⌊range/100⌋         (birim nitelik aralığı, savaş hasarı değil)
kapasite    = ⌊komuta · command_cost / 100⌋
eğitim      = ⌊süre · Π(1−indirim) · asker⌋
ustalık     = %100 altında özelliklerin yarısı, %100'de tamamı;  alt özellik · (arıtma+1)
yürüyüş     = ⌊mesafe / (⌊hız·2⌋/100) · 3600⌋ sn;  aktarımda ×2, kendi bölgesinde ×3
zindelik    = en çok 120; saniyede 0,0055; yürüyüş 20
üretim/saat = (arazi+bina+şehir+birlik)·(100+güçlendirme+yüzük+fraksiyon)/100 + bina·yüzük_katkısı/100
altın       = 2 saatte 1 hak, en çok 5
```

R25 toplam saygı: 81.080 / 142.600 / 208.500 (komutan kademesi 1 / 2 / 3). R1 aksesuar yuvasını, R3 üçüncü unvanı, R5 dördüncü unvanı, R10 özel ekipman görevlerini açar.

## Özgün istemciyle karşılaştırma

Özgün istemci işlevleri, Vault'taki betiklerden yalıtılmış bir yorumlayıcıda çalıştırıldı ve aynı girdilerle bizim kod karşılaştırıldı: **81.193 karşılaştırma, 0 fark** (22.436 + 49.132 + beşinci turda 9.625). Kapsam: bina ön koşulları, inşaat sırası, güç, stok, toplama hızı, mesafe, yetenek değeri ve olasılığı, komutan, birlik, eğitim süresi, en çok asker; ayrıca bütün yayınlanmış komutanların R1–R25 sınırları, unvan etkileri, giyme kuralı, bütün ekipmanların arıtma ve etki değerleri, zindelik, yürüyüş, takviye ve kışla. Küçük örnek `client-replay.json`, sınama `client-replay.test.mjs`.

Bulunan hata: stok hesabı istemcide tam sayıya yuvarlanıyor, bizde yuvarlanmıyordu (1.500 örneğin 39'u farklıydı). Düzeltildi: `stok + ⌊saatlik · saniye / 3600⌋`.

## Savaş bonusları

Kod `combat-bonuses.mjs`, denetim `tools/audit-combat-bonuses.mjs`: 102 etki, 1.112 yetenek ayrıntısı, 153 ekipman (2.982 bonus, 383 alt özellik), 88 birlik, 124 birlik özelliği.

```
her 20 güç   +%1 ordunun verdiği hasar        her 20 odak  −%1 ordunun aldığı hasar
her 20 hız   +%1 ordunun hızı                 savunma fiziksel hasarı, direnç odak/yanık/zehir hasarını azaltır
etki kimliği = 3xxx komutan, 4xxx birlik; son iki basamak nitelik: 1 hasar 2 menzil 3 güç 4 odak
               5 savunma 6 direnç 7 hız 8 kuşatma 9 can 10 komuta; değerler ×100
kapsam       = 1xx sınıf, 2xx yakın/menzilli, 3xx ırk, 4xx özel, 200001+ tek birlik
alt özellik  = değer · (arıtma + 1); savaş etkisi olan ekipman, arıtma + 1 seviyesinde bir yetenektir
               yalnız 3000–3399, 4000–4999 ve 5000–5499 etkileri çarpılır; 5500 (iş gücü) ve 5501 çarpılmaz
arıtma       = en çok 5 (4, 5 ve 6. nadirlik), öteki nadirliklerde yok; güçlendirme en çok 3 ya da 5
özel etki    = komutana özel ekipmanın değişmez etkisi, alt özellik gibi arıtmayla büyür
```

### Komutan zinciri

`commanderLoadout`: saygı → R seviyesi → puan ve yuvalar → yetenekler + ekipman → birlik katkıları. Kural dışı seçim hata döndürür, düzeltilmez.

- Puan = seviye + R + etkinlik; 50. seviye R25'te 75. Dört unvanın dördü birden 15 olabilir, geriye 15 puan kalır; R24'te yetmez.
- Unvan en çok 15, öteki yetenekler 7. Unvan 15'e gelince **etki kaydı değişir**: 200 unvanın hepsinde ek bonus vardır, 87'sinde savaş yeteneği de yenisiyle değişir. 28 pasif etkinin 28'i "seviye değeri × 15 + metindeki ek" kuralına uyar.
- Üçüncü yuva (yadigâr) R1 ister. Irk koşulunu 5501 yeteneği kaldırır, komutan koşulunu kaldırmaz.
- Girdi hatası (seviye 0 ya da 51, sayı olmayan değer, bilinmeyen yetenek, sınır üstü arıtma, 3'ten çok veya yinelenen birlik, yayınlanmamış komutan) `errors` listesiyle döner; işlev hata fırlatmaz.

**Ustalık: ekranda yuvarlanır, savaşta bilinmiyor.** Oranı uygulayan iki istemci parçası (`EquipmentUtil.setEquipmentEffect` 1287–1413, `EquipmentListUI._refreshEquipmentEffect` 406–538) olduğu gibi çalıştırıldı: 1.625 durumda ikisi de `int(ekranda yazan tam sayı × oran)` verdi (15,5 → 15 → %50'de 7). İstemcide ustalığı okuyan başka hesap yoktur. Komutanın gerçek niteliği `strength_add` gibi alanlarla sunucudan **toplam ve 100 katı** olarak gelir; hangi ara yuvarlamayla kurulduğu istemciden görülemez.

**5004: sıra istemcide yok, ama etkisi sınırlandı.** "Ekipmandan gelen temel nitelikler +%" etkisi yalnız dört unvandadır: Aragorn (iki sürüm), Frodo ile Sam, Sauron; seviye başına %2, 15'te %30. Bu numarayı okuyan istemci işlevi yoktur. Metne göre yalnız ekipmanın temel satırını büyütür. Ustalık da çarpma olduğundan sıra, ara yuvarlama yoksa sonucu değiştirmez; bütün ekipmanlarda olası yuvarlamalar arasındaki en büyük fark 2,07 nitelik puanıdır. `equipmentBaseRange` tek değer uydurmaz, `low`–`high` aralığı verir.

**Oyunda ayırt etme yolu.** Ayrıntı penceresindeki "ek" değeri iki ondalıklıdır (`attributeShown`; özgün işlevle 6.000 karşılaştırma, 0 fark).
1. Güçlendirilmemiş *Khazad-dûm Baltası* (güç 21) ustalığı %100'ün altındayken takılır. Güç eki 10,50 artarsa sunucu ham değeri, 10,00 artarsa yuvarlanmış değeri kullanır.
2. Aynı ölçüm 5004 unvanı olan bir komutanda, unvan yükseltilmeden önce ve sonra yinelenirse 5004'ün yuvarlaması da görülür.

**Önceki sürümün eksikleri.** 51 özel ekipmanın değişmez etkisi ve 200 unvanın son seviye bonusu hesaba katılmıyordu; 5500 etkisi yanlışlıkla arıtmayla çarpılıyordu. Üçü de düzeltildi.

**Kombinasyon denetimi** (`tools/audit-combinations.mjs`): yaklaşık 776 bin denetim, 0 hata. Bütün seçimlerin tam çarpımı sayılamaz; her parça bütün seviyelerinde, etkileşen her çift tek tek ve 10.000 rastgele tam dizilim "bütün = parçaların toplamı" kuralıyla sınanır.

**Tetiklenme sırası.** Savaş en çok 10 tur sürer; bitmezse berabere kalır ve 5 dakika sonra yinelenir. Tur içinde komutanların sırasını hız belirler. Etkin yetenek ilk kez `cd_init + 1`. turda, sonra her `cd + 1` turda gelir. `delay_round + 1` ilk etkin turdur; `available_round = 10` bütün savaş demektir. Tetik anları: 7, 8, 9, 13, 14, 17–22.

Bilinmeyen: eşit hızda öncelik, aynı anda tetiklenen etkilerin sırası. Alt özellik ağırlıklarının (`special_effect`) çıkma olasılığı olması çıkarımdır.

## Savaş

**Hasar formülü istemcide yok.** Okunabilen istemci betiklerinde adı hasar veya savaş hesabı olan işlev bulunmadı; kaydı sunucu üretir, istemci oynatır. Tablolarda ve native kütüphanede de formül ya da gömülü ham rapor yok. Web'de bu oyuna özgü kaynaklı bir formül bulunmadı. Aday formül yazılmadı.

**Çözülen: rapor dili.** Kod `battle-report.mjs`. Olaylar `#`, alanlar `,` ile ayrılır; ilk iki karakter 36 tabanında olay numarasıdır.

- Akış: 1 başlar → 2–3 hazırlık → 4–7 ön tur → 8 asıl savaş → her tur 9 … 12, her birlik 10 … 11 → 13 biter.
- Etkilerin raporda adı geçen tetikleme anları: 7 tur başı, 9 eylem öncesi, 13/14 yetenek öncesi/sonrası, 17/18 saldırırken/saldırıya uğrarken, 19–22 etki öncesi/sonrası.
- Hasar olayı 45: kaynak, yetenek, hedef, **hasar**, tür, **kaybedilen asker**, kalan. 112/113 aynı bilgiyi normal saldırı için verir. 416 tek askerin canını verir.

Bu akış olay numaraları ve metinlerinden okundu; gerçek raporla sınanmadı. Eşit hızdaki sıra ve aynı andaki etkilerin önceliği rapordan ölçülecek.

**Sonuç (27 Aralık 2026).** Oyuncu topluluğunun formülü özgün rapordaki 72 vuruşla yeniden sınandı; oranlar rapora uydurulmadı, 2.0.161 tablosundan okundu ve hepsi tuttu (en büyük sapma %0,3).

- C = ordudaki asker / (command_cost/100); ACF = 25·C/(75+C); katsayı = max(0,10; 1 + bütün yüzdeler − 0,9·savunma/(120+savunma)).
- Komutan fiziksel: katsayı·oran·Güç·(2+ACF), normal saldırıda (4+ACF). Odak: katsayı·(2·Odak+oran·100·ACF). İyileştirme: katsayı·oran·300·ACF.
- Seviye kuralı da tuttu: Cull 1/7 seviyede 0,30, 7/7 seviyede 2,10. Sustain 0,30+0,10·Odak = 0,90 (Odak 600); ekrandaki %38, istemcinin sabit 80 niteliğidir.
- Açık: birliklerin hasarı (%5 yaklaşık), sürekli hasar, karşı saldırı, birlik yeteneği, sabit 187'lik iyileştirme. Raporlar 2022–2023 tarihlidir; 2.0 raporu gelmeden bugünkü sunucu için kesin denmez.

**Ölçüm yöntemi.** `auditReport` rapor içi aritmetiği denetler, `damageSamples` ölçüm satırlarını çıkarır. Önce tek soru sınanır: kayıp = hasar / tek asker canı mı? Formül, ayrılmış raporlarda ortalama hata %1'in altına inene kadar kabul edilmez. Gereken: ham rapor metni. Oyun ekranında görünmez; ağ kaydı veya sunucu yanıtı gerekir.

**Rapor dili tamamlandı.** 149 alanlı olayın hepsinin alan sırası kodda; 194 + 92 özgün cümleyle karşılaştırıldı, 726 alanda 0 fark (`tools/audit-battle-report.mjs`). Okuyucu artık şunları da izler:

- 44 yüzde değiştirici: verilen/alınan hasar ve iyileşme; kapsam etki, yetenek türü, saldırı türü, karakter, özel birlik, ırk, **birlik türü** (önceki sürüm yanlışlıkla "ekipman" diyordu), üst kademe, rakip veya arazi.
- Nitelik olayları (37, 38, 41, 42) değişimden **sonraki** değeri, 39–44 hasar aralığının öncesini ve sonrasını verir. Formül ölçümünde kullanılacak girdiler bunlardır.
- Her hasar satırı, o anda bilinen nitelikleri ve değiştiricileri taşır. Bir yeteneğin hangi etkisinin söndüğü raporda belirsizse `certain: false` olur.
- **Bozuk veri.** Eksik alan, sayı olmayan değer, geçersiz konum, geri giden tur ve eksi hasar olayı uygulanmaz; `issues` listesine yazılır. Tanınmayan olay ham hâliyle `unknown` listesinde kalır. İkisinden sonraki hasar satırları `trusted: false` taşır. Kesik veya sorunlu rapor `usable: false` olur ve formül ölçümüne girmez. 4.000 rastgele bozulmuş raporda çökme yok.
- Aynı yetenek iki kez yazılmışsa istemcideki gibi ilki geçerlidir; eski okuyucu sonuncuyu alıyordu.
- Komutanlar 0 ve 7 konumundadır. Eski okuyucu 0'ı reddediyordu; düzeltildi.

Raporun yazmadığı: değiştiricilerin toplanarak mı çarpılarak mı birleştiği.

## Ekonomi

Kod `economy-rules.mjs`, denetim `tools/audit-economy.mjs`.

```
yükseltme   = ön koşul binaları + kaynak + sıra;   iptal iadesi %80
kayıp       = ölü · eğitim maliyeti + yaralı · tedavi maliyeti
toplama     = 1800 · (1 − komuta · %1) sn, en az 60
komut puanı = en çok sınır;  saatlik hızla dolar (1000 birim = 1 puan)
```

- Üç yapılandırmada açık her fraksiyon bütün binaları tıkanmadan bitirebiliyor (312–318 adım).
- Meclis 10 için 72 adım; tek sırada 228 saat.
- Teknoloji ağacı kullanılmıyor: 196 teknolojinin 187'si 32 numaralı binayı ister, o bina hiçbir yapılandırmada yok.

Sunucuda kalan: gerçek kaynak düşümü ve eş zamanlılık. İstemci yalnız gösterir ve ister.

### Bağımlılık zinciri

`tools/audit-dependencies.mjs`, üç yapılandırmada açık 20 fraksiyonun hepsinde sınar: bina → depo → kaynak → kışla → eğitim → komuta → toplama ve yürüyüş.

- Bina ağacı, bedel depoya sığmadan başlamama koşuluyla da tamamlanıyor. En pahalı adım 980.000, son depo 2.000.000.
- Eğitim kuyruğu = 1 + bina etkisi; tek seferlik eğitim komutası = (100 + bina etkisi)/100 (`BuildData.getRealEffectValue`). Önceki belgede bu taban eksikti: 1. seviyede hiç asker eğitilemez görünüyordu.
- Yürüyüş menzili 50 karedir; ordunun şehrinden ölçülür, uzaklık onda bire yukarı yuvarlanır (`OpPanelBase.isInRange`, `getShowNum`).
- **Hepsi birlikte:** `realm.mjs`, fraksiyonların gerçek başlangıç satırlarıyla çalışan şehir motorudur. `tools/audit-realm.mjs` 20 yapılandırmada 14'er gün otomatik oynar; kaynak, asker, kışla, zindelik ve kayıt korunumu her saat denetlenir.
- Kışla = 20 + kışla etkisi (komuta); ordudaki, eğitimdeki, yaralı ve tedavideki askerler yer kaplar. Hesap 0 çıksa bile eğitim en az 1 saniyedir.
- Zindelik üst sınırı 120 + yüzük puanı; artış 0,0055 · (1 + fraksiyon). Hareket bedeli 20 · (100 + etkinlik)/100. Dolu komutan 6 kez yürür, tek yürüyüş 3.636 saniyede döner.
- Takviye 5 kat hızlıdır; hızı tam kareye yuvarlanır, normal yürüyüşte yüzde bire. İstemcide iki ayrı kural vardır. Aktarımda yüzük eki orana eklenir.

## `_11` ve `_9001`

Sezon değil, sunucunun girişte gönderdiği yapılandırma kimliğidir (`cfg_db_id`). Kod `config-variants.mjs`.

| Kimlik | Sunucu | Açık fraksiyon | Başlıca fark |
|---|---|---|---|
| 1 | standart | 4 iyi, 2 kötü | taban tablolar |
| 11 | on fraksiyon | 6 iyi, 4 kötü | Lindon ve Arnor, kendi binaları, ilerleme eşikleri |
| 9001 | yalnız Özgür Halklar | 4 iyi, 0 kötü | Kötüler yapay kamp; takım 50, takas ve ganimet ayrı |

Tablonun o kimliğe özel kopyası yoksa taban tablo kullanılır. "On fraksiyon" ve "yalnız Özgür Halklar" adları içerikten verilen adlardır; oyundaki ticari sunucu adı bulunmadı.

## Savaş akışı

Kod `battle-flow.mjs`; hasar `battle-formula.mjs` ile verilir (bkz. entegrasyon.md). Denetim `tools/audit-battle-flow.mjs`: tablodaki 781 yeteneğin hepsi birer savaşta çalıştı, çıkan raporları rapor okuyucusu sorunsuz okudu. Bu, akışın çökmediğini ve kendi içinde tutarlı olduğunu gösterir; **oyunun gerçek savaşıyla karşılaştırma değildir** (ham rapor yok).

| Kural | Dayanak |
|---|---|
| Hazırlık → ön tur → 1–10. tur, her birliğin eylem başı ve sonu | rapor olayları 1–13 |
| Yüksek hız önce, İnisiyatif herkesten önce | nitelik açıklaması, etki 317, olay 108 |
| Yakın dövüş önce yakın dövüşe, menzilli rastgele hedefe | yetenek 290001 ve 290002 |
| Sersemletme, susturma, delilik, kışkırtma, koruma, kaçınma, karşı saldırı, çift vuruş | etki 301–335 metinleri |
| Aktif yetenek bekleme süresi | `cd`, `cd_init` |

Kanıtı olmayan dokuz seçim `ASSUMPTIONS` içinde yazılıdır (hız eşitliği, etki süresinin sayımı, sürekli hasarın anı, eylem içi sıra ve ötekiler).

**Rapor okuyucusu düzeltildi.** Yüzdeyle nitelik değişiminde (olay 38 ve 42) altıncı alan miktar, yedinci alan yeni değerdir. Önceden altıncı alan yeni değer sayılıyordu. Yeni sıra, düz değişim cümlesiyle (olay 37 ve 41) karşılaştırarak yapılan çıkarımdır.

## Komutan ekranı

Kod `commander-desk.mjs`. Denetim `tools/audit-commander-desk.mjs`: yayınlanmış 50 komutanın her biri 4 kez kuruldu, 15.000 puan ve 800 ekipman reddedilmeden yerleşti, 200 savaşın raporu sorunsuz okundu.

- Sıfırlama bütün puanları döndürür ve 20 mücevher ister (`HeroSkillRevertUI`, `SKILL_RESET_COST`).
- Birlik yeteneği 1. seviyeden başlar (`Troop.getSkillCurrentLevel`).
- Her komutanın üç doğal yeteneği vardır: 290997–290999 (`LEADERSHIP_SKILL_*`).
- Komuta değerini artıran ekipman veya yetenek etkisi tabloda yoktur; komuta seviye ve binadan gelir.
- "Bütün dostlar" hedefinde (tür 4) sınır birlikleri sayar, komutan ayrıca eklenir: 152 satırın hepsinde sınır 3'tür.

## Sıradaki işler

1. Ham savaş raporuyla kayıp = hasar / tek asker canı sınaması
2. Eşit hızda ve aynı anda tetiklenen etkilerde öncelik
