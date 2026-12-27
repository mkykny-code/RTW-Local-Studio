# RTW teknik denetim

Tarih: 2026-12-26. **[Ö]** gerçek veride veya çalıştırılarak ölçüldü, **[S]** APK'dan statik kanıt, **[B]** bilinmiyor.
Statik kanıt, çalışan istemciyle birebir eşlik anlamına gelmez.

> Düzeltme: Bu raporun ilk sürümü, 9 ve 16 parçalı dokuların 3×3 ve 4×4 *kapladığını* varsayıyordu. Gerçek raster bunu yanlışladı: 811.832 çapanın 183.467'si uymadı. Aşağıdaki kural o sürümün yerine geçer.

## 1. Arazi parça algoritması

Girdi: `raw` 2143×2143×2 bayt, x-major. `i = 2·((x−1)·2143 + (y−1))`, `rid = raw[i]`, `o = raw[i+1]`.

**Yönlendirme.** `rid = 127` ise kare bir yapının devamıdır:

```
dx = o >> 4        dy = o & 15
çapa = (x − dx, y − dy)
```

Haritada yalnız `0x01, 0x10, 0x11` görülür; yani yapı tabanı 1×1 veya 2×2'dir [Ö].

**Taban kimliği** [S]:

```
aile = {1:1, 2:1, 3:3, 4:2, 5:2}[landscape(çapa)]
B    = 2000000 + aile·10000 + rid·100          (rid 11 ve 12 hariç)
```

**Parça.** `s` = taban kenarı (1 veya 2), `n` = doku ızgarası kenarı (1–4), `h = (n − s)/2`:

```
parça(sütun, satır) = 0                          n = 1
                    = 1 + sütun + n·satır        n > 1
hedef kare          = çapa + (sütun − h, satır − h)
doku kimliği        = B + parça
```

Tabandaki (dx,dy) karesinin kendi parçası bu nedenle `1 + (dx+h) + n·(dy+h)` olur.

| s | n | h | Çapa sayısı | Kullanım |
|---|---|---|---|---|
| 1 | 1 | 0 | 609.018 | Seviye 2–5, tür 1–3 |
| 1 | 3 | 1 | 177.638 | Seviye 2–5, tür 4 |
| 2 | 2 | 0 | 19.347 | Seviye 6–8, tür 1–3 |
| 2 | 4 | 1 | 5.829 | Seviye 6–8 tür 4 ve seviye 9 |

Örnek: seviye 9, `s=2, n=4, h=1`. Çapanın parçası `1+1+4·1 = 6`; dört gövde parçası 6, 7, 10, 11; kalan 12 parça çevre halkasıdır.

**Kanıt:**

- 811.832/811.832 çapa kurala uyuyor, 75.528 yönlendirmenin hiçbiri bozuk değil [Ö].
- Orijinal yapılandırmadaki 496/496 parçanın `bias_x`, `bias_y` değeri formülle aynı (16 birim = 1 kare) [Ö, statik kaynak].
- `fill_landscape_structure` her parçayı `grid + bias` konumuna yerleştiriyor [S].
- Dokunun sol yarısı renk, sağ yarısı normal haritası: 496/496. Komşu parça kenar farkı 6,13; yanlış sırada 30,05 [Ö].

**Alfa, normal ve yükseklik çözüldü.** Kod `resland-blend.mjs`, denetim `tools/audit-resland-blend.mjs`. "`resland_alpha_*` çözülmedi" ifadesi artık geçersizdir: dosyalar arşivde, yol kuralı `world3d/landscape/<ad>.png`.

| Konu | Bulgu |
|---|---|
| Kapsam | 496 parçanın hepsinde 64×64 alfa, 17×17 küçük alfa, 17×17 yükseklik var [Ö] |
| Dikiş | 10.608 ortak noktada alfa ve yükseklik farkı 0; dış kenarda küçük alfa 0 [Ö] |
| İşlem | `create_resland_task`: ADDITION aşaması, yükseklik BIAS (zemine eklenir), alfa BLEND [S] |
| Yükseklik | 0–255 → 0–40, 80, 100 veya 150 birim; 304 parçada üst sınır 0, yani düz [S] |
| Normal | R~dx −0,66; G~dy −0,64; çapraz −0,03 ve −0,02: Hüküm Dağı ile aynı yön [Ö] |
| Etki | 9 gerçek bölgede kare sınırındaki renk sıçraması 13,93 → 3,64 / 255 [Ö] |

**Renk karışımı makine koduyla sınandı.** `tools/audit-landscape-blend.mjs` 0xeaa3f8 işlevini yorumlar: 165.522 bayt, 0 fark [Ö].

**Düz zemin ve biyom geçişi.** Kod `ground-tiles.mjs`, denetim `tools/audit-ground-tiles.mjs`.

| Konu | Bulgu |
|---|---|
| Doku | 10001–10005 = biyom 1–5; her biri 4×4 kare, `world3d/landscape/tile/…_<n>.astc`, 512×256 (sol renk, sağ normal) [S] |
| Döşeme | n = (y mod 4)·4 + (x mod 4); kenar farkı 3,99, öteki üç sırada 6,04–8,27 [Ö] |
| Geçiş | Numarası büyük komşu biyom, 3×3 `overlay2001` maskesiyle taşar; alfa BLEND [S]. Sınırdaki sıçrama 32,89 → 4,24 / 255 [Ö] |
| Biyom 0 | 2.852.341 kare; hepsi geçilmez. Özgün kod 0 değerini 1 sayar (`read_landscape_type`) [S] |

**Kaynak envanteri (arşivde bulunan / kodda adı geçen):** kaynak arazisi 1.396/1.396, şehir zemini 6.201/6.201, dağ 1.568/1.568, su 360/360, yol 71/71, yükselti 20/20, bataklık 32/32, sınır 16/16. Eksik arazi dosyası yok.

**Açık:** yüksekliği karışık kenarlı dörtgenlerin alfa yolu (0xeaa6fc) çözülmedi; toplanan katmanın zemine bindirilişi ve komşu biyomların sırası çıkarımdır; bataklık, yol, nehir ve dağ bu bileşime henüz girmedi; çalışan oyunla karşılaştırılmadı.

## 2. Eksen hatası

`cropWindow` dağ, nehir ve yol rasterlerini y-major okuyordu; bu katmanlar 3D bölgede X/Y yer değiştirmiş çiziliyordu. Raster x-major'dır:

| Ölçüm | x-major | y-major (eski) |
|---|---|---|
| Dağ kodlu karedeki şehir | 0/86 | 18/86 |
| Nehirdeki şehir | 0/86 | 15/86 |
| Nehirdeki kaynak karesi | 9 | 201.301 |
| Yoldaki kaynak karesi | 0 | 10.965 |

Aynı varsayımla önceden üretilmiş `mountain-scene-*.json` örnek sahneleri ve `world-layers.js` katman görünümü **henüz düzeltilmedi**.

## 3. Şehir kaplamaları

34 modelin 64 dokulu yüzeyinin tamamı oyunun **kendi malzeme dosyalarından** bağlandı [Ö]. Tahmin kalmadı. Kod: `facade-bindings.mjs`, çözücü: `neox-xml.mjs`, denetim: `tools/audit-facade-materials.mjs`.

**Zincir.** `<model>.gim` SubMesh/Sub_i.MtlIdx → `<model>.mtg` Material_n → ParamTable/Tex0 → yol karması → doku. Dosyalar `world3d_1.npk` içindedir; ikisi de NeoX ikili XML'dir (imza `c1 59 41 0d`).

**Sonuç.** 64/64 yüzey önceki eşleşmelerle aynı. Kararsız 14 yüzey, "kalan tek doku" ve "görsel" seçimler artık doğrudan kanıtlı.

**Sınır.** 55002, 55006 ve 34011'in gim sınır kutuları bugünkü geometriden eskidir. 55006 ve 34011'de yüzey sırası dikiş ölçümüyle ayrıca doğrulandı; 55002 tek yüzeylidir.

**Alfa.** Malzemede iki kip var: `TransparentMode 1` (AlphaRef 0, 18 yüzey) opak çizilir; `3` için eşik `AlphaRef/255`. Eski sabit 0,5 eşiği opak yüzeylerin görünen alanını siliyordu: Weathertop %30, Barad-dûr kayalığı %28, Minas Morgul %22. Kip 3 yalın alfa testidir, karışım değildir: native liste `UNSET 0, OPAQUE 1, ALPHA 2, ALPHA_TEST 3, ALPHA+Z 4, ADD 5, ALPHA+Z+TEST 6` (libclient 0x12a6000) [S]. Gölgelendirici `res_building_nolight` ışık hesabı yapmaz: renk = doku × ışık haritası.

**Mount Doom (99021).** Özgün malzemede Tex0 boş dizedir: kutunun dokusu yoktur. Dağ aşağıdaki arazidir.

### Hüküm Dağı arazisi

Kod: `mount-doom.mjs`. Denetim: `tools/audit-mount-doom.mjs`. Kaynak: `map3d_landscape_auto_config` 10000400, `LandscapeStructure.__init__` alan sırası.

| Veri | Kural | Kanıt |
|---|---|---|
| Yerleşim | 9×9 parça, i → sütun i%9, satır i/9; her biri 16×16 ızgara | config bias; 144 iç dikişte fark 0 |
| Yükseklik | 17×17, 0–255 → 0–630 birim (tepe 1,97 kare) | config lowest/highest |
| Doku | sol yarı renk, sağ yarı normal | normal ile eğim korelasyonu −0,90; öteki 7 yönde en çok −0,35 |
| Alfa | 64×64; küçük kopyası 17×17 | dış kenarda 0 |
| Alfa 57 | Arşivde sıkıştırılmış (bayrak 1) duruyor; zlib ile açılınca geçerli 64×64 PNG | Vault kataloğunda eksik; görüntüleyici aynı parçanın küçük alfasını kullanır (öteki 80 parçada ortalama fark 12,8/255) |

**`weight_mini` karışımı.** Kod `landscape-blend.mjs`. Dağ MODIFY işlemiyle yazılır; `n` parçanın, `h` altındaki arazinin yüksekliği, `w` ağırlık (0–255 → 0–1):

```
FUSE 1     h·n < 0 ? h+n : mutlak değeri büyük olan
BIAS 2     h + n
ASSIGN 3   n
FILTER 4   h·n < 0 ? n·k + h·(1−k), k = (min(|h|/|n|,1) − 1)² : mutlak değeri büyük olan
MODIFY 5   n·w + h·(1−w)
```

Beş işlem, `libclient.so` içindeki özgün arm64 kodunu yorumlayan bir araçla karşılaştırıldı: 4.455 nokta, 0 bit fark [Ö]. Uygulanınca dağın 21.025 noktasından 8.449'u değişti, en çok 51,1 birim. Açık: kenarı karışık dörtgenlerin alfa yolu (0xeaa6fc) çözülmedi.

### Hüküm Dağı dumanı

Kod: `volcano-effect.mjs`. Kaynak: `huoshan01.sfx`, ona bağlı 12 model, okunabilir `flow_water_mask_96` gölgelendirici kaynağı.

| Konu | Bulgu |
|---|---|
| Kalite | Düşük 5, orta 10, yüksek 15 katman; `RenderLevel` 0 / 2 / 4 |
| Kıvılcım parçacığı | Özgün dosyada `FxIgnore` ile **kapalı**; oyunda çizilmez. Eklenmedi |
| Çizilen | 15 katmanın 15'i: 10 duman ve ışık, 3 lav nehri (`uvmapnew_nx`), 2 parıltı karesi |
| `uvmapnew_nx` | Okunabilir kaynağı `scenes3d.npk` içinde 40348327 numaralı gölgelendirici paketindedir. **Önceki "kaynağı arşivde yok" ifadesi yanlıştı.** Kayma = zaman · hız · yön, döndürme = 2π · açı |
| Karışım kipi 2 | kaynak alfa / 1 (toplamalı), kazanç ×1 (0x9d4414, 0x9cfb1c, 0x126e64c) |
| Karışım kipi 7 | kaynak alfa / 1 − kaynak alfa, kazanç ×2; öteki yedi kip de aynı tablodan okundu |
| UV kayması | saat · işaret / süre; saat hızla ilerler, süre dolunca kalanla başa döner (0x12e9bf4, 0x14d766c) |

**Zaman birimi kanıtlandı [S].** İki saat de aynı kare süresini toplar. UV saati milisaniyedir: aynı değeri kullanan `SfxFrameTimeControl` onu 1000'e böler (0x9beb74). Gölgelendiriciye giden `FrameTime` saniyedir ve 100 saniyede başa döner: `modf(ms·1e-5)·100` (0x128a890); tam sayı kısmı `FrameTimeIndex` olur.

**Denetim.** `tools/audit-smoke-shader.mjs` özgün ve taşınan piksel gölgelendiricisini gerçek Chrome'da karşılaştırır: 3 durum × 262.144 kanal, 0 fark [Ö]. Yüksek kalitede 15, düşükte 5 katman hatasız çizildi. Son renk ve hız çalışan oyunla karşılaştırılmadı.

### ASTC çözücü

Özgün dokular ASTC'dir ve çoğu masaüstü tarayıcı bunu açmaz. `astc-decode.mjs` aynı dokuyu yazılımda çözer. Vault'taki 67 `astcenc` çıktısıyla karşılaştırıldı: 141,6 milyon piksel, 0 fark [Ö]. 2048×1024 civarı bir doku ortalama 0,37 sn sürer; ana iş parçacığında değil, Worker içinde çalıştırılmalıdır. ASTC destekleyen cihazda donanım yolu kullanılır.

### Şehir yeri ve boyutu

Kod: `city-placement.mjs`. Deneysel ölçek kalktı. Boyut = facade'ın ilk iki basamağı (55003 → 5×5); 1 kare = 320 model birimi; model ölçeği 1. Aynı kuralla 34 modelin ölçülen genişliği beklenen kareye uyar (Minas Tirith 5,95×4,73; Lake-town 4,00×3,00; Weathertop 1,06×1,10). İstisna: Erebor 1,1 ve Durin's Tower 0,4 kare; ikisi de daha geniş alanda küçük yapıdır.

**Açık, ChatGPT'nin alanı:** haritada y kuzeye artar (Erebor 1689, Minas Tirith 1088), sahne y'yi +z'ye, yani kameraya doğru çizer. NeoX sol elli, three.js sağ ellidir. Dünya bugün kuzey-güney aynalanmış görünür; öneri sahne kökünde z = −y.

## 4. RADE kuyruğu

| Hata | Etki | Düzeltme |
|---|---|---|
| `proposal-ready` zamanlayıcının bekleme listesinde yoktu | Her tur yeniden planlandı, 3 denemede `blocked`; kuyruk 10 turda durdu | `proposal-ready` ve `tested` listeye eklendi |
| Hata veren sağlayıcı aynı işe bir daha atanmıyordu | Tek sağlayıcıda iş sonsuza dek `failed` kaldı | Tek uygun sağlayıcı varsa yeniden denenir, sınır 3 |
| Konsensüs ayardaki model adını yazıyordu | Tek model kendi kendisiyle uzlaşabiliyordu | Gerçekten yanıt veren model kaydedilir; en az 2 farklı model şart |

### Görev paylaşımı, kota ve çıktı doğrulaması

Üçüncü denetim. Her satır önce başarısız olan bir testle yeniden üretildi (`test/autonomous-audit.test.js`), sonra düzeltildi.

| Kusur | Etki | Düzeltme |
|---|---|---|
| Boştaki sağlayıcıların hep ilki seçiliyordu | Bir sağlayıcı tükenirken ötekiler boş kalıyordu | Önce en az işi olan, sonra kotasının en azını harcayan |
| Öneri üretemeyen sağlayıcı kaydedilmiyordu | Aynı iş 12 kez aynı modele gidebiliyordu | Sonraki deneme başka sağlayıcıya geçer |
| Yönlendirici kota beklemesini "ağ hatası" yazıyordu | Kota dolunca işler başarısız sayılıp `blocked` oluyordu | Kota ve 429 bekleme sayılır, deneme hakkından düşmez |
| Geç dönen başarılı yanıt, 429 süresini siliyordu | Sağlayıcı yasaklıyken yeniden çağrılıyordu | Bekleme süresi yalnız uzar |
| Kalan hak başlıkları okunmuyordu | Dakikalık belirteç sınırı ancak 429 ile anlaşılıyordu | `x-ratelimit-*` başlıkları önceden ara verdirir |
| Bulut turu kota kaydını kullanmıyor, her turda yoklama yapıyordu | Günde en çok 288 boşa çağrı | Yoklama kalktı; plan ve öneri kalıcı kotadan geçer |
| Aynı model iki sağlayıcıdan gelince iki görüş sayılıyordu | Yapay uzlaşma | Model ailesi karşılaştırılır; denetçiler de farklı olmalı |
| Hizmetin bildirdiği model kaydedilmiyordu | `openrouter/free` arkasındaki gerçek model bilinmiyordu | Yanıttaki model adı yazılır |
| CI yeşili hedefi tamamlanmış sayıyordu | Zararsız bir yorum satırı bile V65'i bitirip V66'yı açabilirdi | Test edilen commit'i bir insanın ana dala birleştirmesi şart |
| Hiçbir testin kullanmadığı dosyada değişiklik "test edildi" sayılıyordu | Sonuç bir şey kanıtlamıyordu | Dosya bozulup testler yinelenir; fark etmezse `needs-review` |

Son satırın gerçek ölçümü [Ö]: Studio'nun bu dalında 145 testin hiçbiri `native-map.js`, `world-3d.js` ve `asset-core.js` dosyalarını kullanmaz. V71 ve V74 önerileri bu dosyalara dokunursa insana gider.

**Sınırlar.** Denetim dosya düzeyindedir, değişen satırın sınandığını göstermez. Dakikada 10, günde 90 çağrı varsayılanı ölçüme dayanır: Groq bu hesapta günde 100 istek ve dakikada 8.000 belirteç bildirdi (Actions 52000490203). Eski varsayılan 200'dü, yani sınırın üstündeydi. Model ailesi ad benzerliğinden bulunur. Zamanlanmış bulut akışındaki değişiklikler ana dala birleşmeden çalışmaz.

### Canlı görev denemesi

Akış `.github/workflows/rade-live-check.yml`: gerçek Groq (`openai/gpt-oss-120b`), gizli bilgisiz ikinci işte Docker kum havuzu. Depoya yazmaz, dal açmaz.

| Deneme | Sonuç |
|---|---|
| Ana daldaki zamanlanmış turlar (bugün, son dördü) | Sağlayıcı yanıt verdi, hepsi başarısız. Boş öneri "patch-rejected" yazıldığı için gerçek neden görünmüyordu |
| 51995183192 | 4 çağrı, 4 yanıt, 3 "değişiklik yok". Neden: görev yalnız "terrain-id" başlığıydı; planda GDAL, Blender ve olmayan bir PDF vardı |
| 51995780206 | **Geçti.** 2 çağrı; tek satırlık değişiklik; 41 test, 0 hata; dosyayı testler kullanıyor; hedef sınaması önce kaldı, sonra geçti |

Yapılan: görev tek ve ölçülebilir cümleye çevrildi (`BRIEF`), red gerekçesi sonraki denemede modele veriliyor, hedef sınaması modelden bağımsız yazıldı (`lib/autonomous-acceptance.js`). Yalnız V65'in böyle bir tanımı var; öteki 15 görev için yazılmadan canlı koşulmamalı. Yalnız Groq denendi; hesabın ücretsiz planda olduğu depo ayarına dayanır, buradan doğrulanamaz.

**Sağlayıcı denetimi** (`rade-provider-check.yml`, 52000013683). Her ayarlı sağlayıcıya bir gerçek çağrı yapılır ve yanıtın içeriği denetlenir. Sonuç: Groq doğru yanıt verdi. NVIDIA, Gemini, OpenRouter, Cerebras, Mistral, SambaNova, Hugging Face, CLOD ve Cloudflare için **GitHub Actions'ta anahtar yok**; bu yüzden denenemedi. Ana daldaki "NVIDIA yedeği" de anahtar olmadığı için çalışmaz. Vercel ortamındaki anahtarlar buradan görülmez.

**Kota ve yineleme** (`lib/autonomous-retry.js`):

| Durum | Önce | Şimdi |
|---|---|---|
| Başarılı bir görev | 3 çağrı (yoklama, plan, öneri) | 1 çağrı |
| İş olmayan tur | 1 yoklama; 5 dakikada bir, günde 288'e kadar | 0 çağrı |
| Aynı girdiyle başarısızlık | 12 deneme, beklemesiz | En çok 3; 15 dk, 30 dk… bekleme |
| "Değişiklik gerekmiyor" yanıtı | 12 deneme | 2 deneme |
| Kota doldu | Deneme hakkı gidiyordu | Hak gitmez; doğrulanmış yedek varsa bir kez ona geçer |
| Tanımı olmayan görev | Planlanıp boşa harcanıyordu | Canlı koşmaz (`isReady`) |

Görev tanımı, kaynak dosya veya model listesi değişirse sayaç sıfırlanır. Canlı doğrulama 52000013553: tek çağrıyla öneri, sonraki turda 0 çağrı, 41 test ve hedef sınaması geçti. Bu kurallar ana dala birleşmeden zamanlanmış akışlarda çalışmaz.

`vercel.json` bu iki geliştirme dalında otomatik dağıtımı kapatır; son commitlerde Vercel kaydı oluşmadı.

### Yürütme güvenliği

| Risk | Koruma | Gerçek Docker denemesi |
|---|---|---|
| Dosya sistemi, gizli dosyalar | Salt okunur kök ve kopya, ev dizini ve Docker soketi yok | Geçti |
| Ana süreç, ortam değişkenleri | Ayrı süreç alanı, boş ortam | Geçti |
| Alt süreç | Node izin katmanı + en çok 64 süreç | Geçti |
| Bağlantılar, dizin dışı | `lstat` + `realpath`, bağlantılı depo reddi, yalnız içerik değişikliği | Birim testi |
| CPU, RAM, disk | 1 çekirdek, 512 MB, 32 MB geçici alan | Geçti (RAM, disk) |
| Sonsuz döngü, sonsuz çıktı | 90 sn, 2 MB çıktı, kapsayıcı kaldırma | Geçti |
| Test sonucu sahteciliği, kanaryayı tanıma | Koruma katmanı + ayırt edilemeyen sınama koşusu + temel test adları + yetenek taraması | Geçti: 14 kaçış denemesinin 14'ü yakalandı; eski denetim 13'ün 9'unu geçiriyordu |
| Sahte CI kaydı | Yalnız `github-actions` uygulaması, beklenen iki iş ve aynı commit | Birim testi |
| Yetkisiz GitHub değişikliği | Yalnız `rade/` dalı, tek commit, test edilen ağaç; yayın kapalı | Birim testi |

Docker yoksa çalıştırma yapılmaz.

**Koruma katmanı** (`lib/sandbox-harness/guard.mjs`): önerilen modül hiçbir yoldan `node:*` modülü, süreç, çıktı akışı veya test dosyası alamaz; yerleşik nesneler dondurulur. **Sınama koşusu** (`challenge`, `lib/autonomous-bridge.js`): gerçek testlerle aynı yol ve argümanlarda, rastgele adlı 17 başarısız ve 4 başarılı denetim eklenir; sonuç birebir tutmalıdır. İkisi birlikte gerekir: tek denetimi susturup geri alan kod sınamayı geçer, onu yalnız koruma katmanı durdurur.

**Kalan risk:** kod test ortamında olduğunu (`document` yokluğu gibi) anlayıp yalnız tarayıcıda farklı davranabilir; Node veya çekirdek açığı da kapsam dışıdır. Bu yüzden taslak PR ve insan incelemesi şarttır.

**İmaj** `lib/sandbox-image.js` içinde `node:22-slim@sha256:c88745c2…4b31e` olarak sabittir. Aynı özet Docker Hub ve Amazon ECR Public'ten çekildi; üretim kaydı `nodejs/docker-node@b2c4882` gösterir. Yalın etiket reddedilir.

**Herkese açık depolar.** `node scripts/audit-exposure.mjs <depo>` tüm geçmişi tarar. 26 Aralık 2026: yalnız RTW `integration/aider-pilot` dalında iki dosya, toplam yaklaşık 1 KB ham bytecode (`integration/team/source-evidence.json`, `v65-consensus-evidence.json`). Silinmedi; karar kullanıcınındır.

### Windows, WSL ve Docker

`deploy/diagnose-docker.sh` ve `deploy/install-windows.ps1` bilinen hataları tanır, tek çözüm yazar, hiçbir şey kurmaz.

| Sorun | Etki | Koruma |
|---|---|---|
| cgroup sürücüsü `none` veya `cpu` devredilmemiş | Docker sınır bayraklarını yok sayar; üretilen kod sınırsız çalışır | Kurulum durur |
| Docker root yetkisiyle veya Docker Desktop ile çalışıyor | Kapsayıcıdan kaçış bilgisayarın tamamını açar | Kurulum durur |
| Kullanıcı oturumu veya `linger` yok | Hizmet başlamaz ya da oturumla kapanır | Hata / uyarı |
| 0x80370102, 0x8007019e, 0x800701bc ve 11 kural daha | WSL açılmaz | Koda göre çözüm; bilinmeyen kod için öneri uydurulmaz |
| Yerleşik Administrator, WSL 1, `.wslconfig` tuzakları | Dağıtım görünmez veya Docker çalışmaz | Kurulumdan önce denetim |

Karar işlevleri testli; WSL kurulumu gerçek bir bilgisayarda denenmedi.

### Uzun satırlar

`splitSource` dosyayı kayıpsız parçalara böler; `chunkBatches` hiçbir parçayı atmadan 14.000 karakterlik gruplara dağıtır. Her öneri denemesi sıradaki grubu alır (V65: 1, V71: 8, V74: 8 grup). Modeller artık fark dosyası yerine tam bir kez eşleşmesi gereken `find/replace` düzenlemesi üretir; 28 KB'lık satır da değiştirilebilir.

## 5. Vault denetim komutları

```
git clone --depth 1 https://github.com/mkykny-code/RTW-Asset-Vault vault
git clone -b integration/claude-world-engine https://github.com/mkykny-code/RTW-Local-Studio studio
git clone -b integration/claude-rade-engine https://github.com/mkykny-code/RTW rade

cd studio && node --test
node tools/audit-terrain.mjs ../vault          # 4 satır GEÇTİ, çıkış kodu 0
node tools/audit-terrain.mjs ../vault --json   # ayrıntılı kanıt
node tools/audit-facade-materials.mjs ../vault world3d_1.npk.part01.zip   # özgün malzeme bağı; zip Vault sürümünde
node tools/match-facade-textures.mjs ../vault   # bağımsız çapraz denetim: dikiş sürekliliği
node tools/audit-mount-doom.mjs ../vault        # Hüküm Dağı arazisi
node tools/audit-landscape-blend.mjs libclient.so # yükseklik karışımı; llvm-objdump gerekir
node tools/audit-astc-decode.mjs ../vault       # doku çözücü; ImageMagick gerekir
node tools/pack-volcano-effect.mjs ../vault scenes3d.npk.part01.zip /tmp/duman.json   # çıktı yalnız Vault'a konur
node tools/audit-smoke-shader.mjs scenes3d.npk.part01.zip <playwright> # özgün/taşınan gölgelendirici
node tools/audit-combat-bonuses.mjs ../vault    # yetenek, ekipman, birlik bonusları
node tools/audit-combinations.mjs ../vault      # komutan × ekipman × yetenek × birlik
node tools/check-integration-doc.mjs ../vault    # entegrasyon belgesindeki örnekler
node tools/audit-realm.mjs ../vault             # şehir motorunu 14 gün oynatır
node tools/audit-dependencies.mjs ../vault      # bina → eğitim → yürüyüş zinciri
node tools/audit-economy.mjs ../vault           # bina, üretim, tüketim
node tools/audit-battle-report.mjs ../vault     # rapor dili
node tools/audit-config-variants.mjs ../vault   # _11 ve _9001 tabloları
node tools/audit-game-rules.mjs ../vault        # saygı, yetenek, ekipman, bina kuralları
node tools/list-unresolved-cities.mjs ../vault  # aday dokuların SHA-256 denetimi
cd ../rade && node --test
image=$(node --input-type=module -e "import {SANDBOX_IMAGE} from './lib/sandbox-image.js';console.log(SANDBOX_IMAGE)")
docker pull "$image" && RADE_SANDBOX_IMAGE="$image" node --test test/sandbox-attacks.test.js
```

Vault araçları için Node 22 yeterlidir. Araçlar yalnız okur.

## 6. Oynanış algoritmaları

RTW-Local-Studio içindeki `docs/oyun-algoritmalari.md` dosyasına taşındı.

## 7. Durum

**Dalda, inceleme bekliyor:** arazi parçaları, eksen düzeltmesi, 34 modelin malzeme bağı, Hüküm Dağı arazisi, şehir ölçeği, yükseklik karışımı, volkan dumanı, ASTC çözücü, ekonomi kuralları, savaş raporu okuyucusu, saydamlık, oyun kuralları, komutan paneli, kum havuzu, yerel sunucu.

**Doğrulanmadı:** Safari, iPhone, iPad; tam 3D sahne; Groq dışındaki sağlayıcılar; `rade-execute.yml`; yerel kurulumun gerçek bilgisayarda çalışması; kuralların çalışan oyunla eşliği.

**Açık görevler:** kuzey-güney aynası; kaynak arazisinin alfa geçişi, normal haritası ve yüksekliği; örnek sahne ve katman görünümünün ekseni; tek dosyalık doku atlası; `native-map.js` ve `world-3d.js` satırlara bölme; kalıcı tek renderer; `consensus-progress.json` içindeki önceki açık işler.
