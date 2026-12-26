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

**Bilinmeyen veya eksik:** halkanın alfa geçişi (`resland_alpha_*` çözülmedi; şimdilik halka sert kenarlı ve gövdelerin altında), normal haritası ve yükseklik uygulanmadı, dünya Y yönünün ekrandaki yönü [B].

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

85/86 yerleşim doğrulanmış orijinal dokularla yükleniyor [Ö]. Kod: `facade-bindings.mjs`. Denetim: `tools/match-facade-textures.mjs`.

**Yöntem.** Aynı 3B kenarın iki yanındaki yüzler dokunun ayrı yerlerini kullanır; doğru dokuda iki yan aynı renktedir. Puan 0 = kusursuz, 1 = ilişki yok. Karar: en iyi ≤ 0,75 ve ikinciden ≥ 0,15 iyi. Önceden çözülmüş 27 yüzeyde: 13 doğru, 0 yanlış, 14 kararsız. O eşleşmeler de ad ve sınır karşılaştırmasıyla kurulduğundan bu tam bağımsız bir doğrulama değildir.

| Şehir | Facade | Mesh | Yüzey (orijinal ad) | Seçilen doku | Kanıt (seçilen / rakip) |
|---|---|---|---|---|---|
| Erebor | 55005 | 9bf15270 | 0 airuibo_0 | 268c8fca | dikiş 0,42 / 0,64 |
| | | | 1 airuibo_1 | cd3caf10 | dikiş 0,53 / 0,96 |
| Minas Morgul | 55022 | 8738630a | 0 zhuzi | 138e6973 | dikiş 0,58 / 0,86 |
| | | | 1 zhuti… | 6e23834b | kalan tek doku; dikiş kararsız |
| Barad-dûr | 55013 | 4f0bac79 | 0 polySurface1129 | 284531c3 | dikiş 0,71 / 0,99 |
| | | | 1 polySurface001 | feda3ae4 | kalan tek doku; dikiş kararsız |
| Caras Galadhon | 55006 | f4a9891f | 0 kalasijiadun_1 | 3eadf1bc | dikiş 0,51 / 0,87; dosya adındaki numara ters |
| | | | 1 kalasijiadun_2 | 60e5aa78 | kalan tek doku; dikiş kararsız |
| Helm's Deep | 34011 | 66211d0c | 0 objshengkuigu_hongpei | 4dcf0ff2 | dikiş 0,72 / 0,97 |
| | | | 1 objshan | d46a0dd0 | dikiş 0,40 / 0,99 |
| Elvenking's Halls | 55007 | 27eae6d9 | 0 | 4367f589 | dikiş 0,44 / 0,97 |
| | | | 1 | 4f0871fa | dikiş 0,16 / 0,83 |
| | | | 2 | e80cdea9 | dikiş 0,56 / 0,87 |
| Edoras | 54012 | 5e4442ea | 0 | c494f358 | dikiş 0,34 / 0,99 |
| | | | 1 polySurface2159 | 56ec7bf2 | dikiş 0,57 / 0,92 |
| Lake-town | 43019 | 7b2594d9 | 0 objshui | 8281ea39 (gölge) | görsel |
| | | | 1 objdimian | 5dd8a551 | görsel; dikiş 0,81 / 0,91 |
| Weathertop | 11047 | a0353c2a | 0 | 49686e2a | görsel; dikiş kararsız |
| | | | 1 | 8df7e5c9 | görsel; dikiş kararsız |
| Mount Doom | 99021 | 78a61c60 | 0 | **yok** | Model 24 noktalı yer tutucu kutu |

Model dosyaları: `catalog/uv-preview/<mesh>.glb`; 11047, 55007, 55013 ve 99021 için `catalog/uv-extra-preview/<mesh>.glb`. Dokular: `catalog/rgba-preview/<doku>.png`. Bilgi: `catalog/facade-unresolved-review.json`.
f05c68a1, Erebor dağının normal haritasıdır ve henüz uygulanmadı. Hüküm Dağı arazi yapısı olarak çizilmeli: `catalog/terrain-morihuoshan*`.
Saydamlık eşiği (0,5) yaklaşıktır; orijinal gölgelendirici bilinmiyor.

## 4. RADE kuyruğu

| Hata | Etki | Düzeltme |
|---|---|---|
| `proposal-ready` zamanlayıcının bekleme listesinde yoktu | Her tur yeniden planlandı, 3 denemede `blocked`; kuyruk 10 turda durdu | `proposal-ready` ve `tested` listeye eklendi |
| Hata veren sağlayıcı aynı işe bir daha atanmıyordu | Tek sağlayıcıda iş sonsuza dek `failed` kaldı | Tek uygun sağlayıcı varsa yeniden denenir, sınır 3 |
| Konsensüs ayardaki model adını yazıyordu | Tek model kendi kendisiyle uzlaşabiliyordu | Gerçekten yanıt veren model kaydedilir; en az 2 farklı model şart |

### Yürütme güvenliği

| Risk | Koruma | Gerçek Docker denemesi |
|---|---|---|
| Dosya sistemi, gizli dosyalar | Salt okunur kök ve kopya, ev dizini ve Docker soketi yok | Geçti |
| Ana süreç, ortam değişkenleri | Ayrı süreç alanı, boş ortam | Geçti |
| Alt süreç | Node izin katmanı + en çok 64 süreç | Geçti |
| Bağlantılar, dizin dışı | `lstat` + `realpath`, bağlantılı depo reddi, yalnız içerik değişikliği | Birim testi |
| CPU, RAM, disk | 1 çekirdek, 512 MB, 32 MB geçici alan | Geçti (RAM, disk) |
| Sonsuz döngü, sonsuz çıktı | 90 sn, 2 MB çıktı, kapsayıcı kaldırma | Geçti |
| Test sonucu sahteciliği | Güvenilir temeldeki her test adı + kanarya + yetenek artışı taraması | Geçti |
| Sahte CI kaydı | Yalnız `github-actions` uygulaması, beklenen iki iş ve aynı commit | Birim testi |
| Yetkisiz GitHub değişikliği | Yalnız `rade/` dalı, tek commit, test edilen ağaç; yayın kapalı | Birim testi |

Docker yoksa çalıştırma yapılmaz. **Kalan risk:** aynı süreçte çalışan kod, kanaryayı tanıyıp atlatmayı deneyebilir; çekirdek açığı da kapsam dışıdır. Bu yüzden test kanıtı tek başına yeterli sayılmaz, taslak PR ve insan incelemesi şarttır. İmaj `node:22-slim` etiketiyle çekilir; özeti kanıta yazılır ama sabitlenmedi.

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
node tools/match-facade-textures.mjs ../vault   # şehir kaplama eşleşmeleri
node tools/audit-game-rules.mjs ../vault        # saygı, yetenek, ekipman, bina kuralları
node tools/list-unresolved-cities.mjs ../vault  # aday dokuların SHA-256 denetimi
cd ../rade && node --test
docker pull node:22-slim && RADE_SANDBOX_IMAGE=node:22-slim node --test test/sandbox-attacks.test.js
```

Vault araçları için Node 22 yeterlidir. Araçlar yalnız okur.

## 6. Oynanış algoritmaları

RTW-Local-Studio içindeki `docs/oyun-algoritmalari.md` dosyasına taşındı.

## 7. Durum

**Dalda, inceleme bekliyor:** arazi parçaları, eksen düzeltmesi, 9 şehir kaplaması, saydamlık, oyun kuralları, komutan paneli, kum havuzu, yerel sunucu.

**Doğrulanmadı:** Safari, iPhone, iPad; tam 3D sahne; canlı model çağrısı; `rade-execute.yml`; yerel kurulumun gerçek bilgisayarda çalışması; kuralların çalışan oyunla eşliği.

**Açık görevler:** savaş raporu ayrıştırıcısı; arazi alfa geçişi, normal haritası ve yükseklik; Hüküm Dağı arazisi; örnek sahne ve katman görünümünün ekseni; tek dosyalık doku atlası; `native-map.js` ve `world-3d.js` satırlara bölme; şehir ölçeği; kalıcı tek renderer; `consensus-progress.json` içindeki önceki açık işler.
