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

## 3. Kaplaması eksik 10 şehir

Bu dokular Vault'ta **mevcut**; eksik olan, hangi dokunun hangi yüzeye ait olduğudur.

| Şehir | FacadeID | Model | Yüzey | Aday doku kimlikleri |
|---|---|---|---|---|
| Weathertop | 11047 | a0353c2a | 2 | 49686e2a (yapı), 8df7e5c9 (kaya) |
| Caras Galadhon | 55006 | f4a9891f | 2 | 60e5aa78 (1), 3eadf1bc (2) |
| Helm's Deep | 34011 | 66211d0c | 2 | 4dcf0ff2 (yapı), d46a0dd0 (dağ) |
| Elvenking's Halls | 55007 | 27eae6d9 | 3 | e80cdea9 (1), 4f0871fa (2), 4367f589 (3) |
| Erebor | 55005 | 9bf15270 | 2 | cd3caf10 (yapı), 268c8fca (dağ renk), f05c68a1 (dağ normal) |
| Edoras | 54012 | 5e4442ea | 2 | 56ec7bf2 (yapı), c494f358 (dağ) |
| Lake-town | 43019 | 7b2594d9 | 2 | 5dd8a551 (yapı), 8281ea39 (gölge) |
| Minas Morgul | 55022 | 8738630a | 2 | 138e6973 (1), 6e23834b (2) |
| Barad-dûr | 55013 | 4f0bac79 | 2 | 284531c3 (yapı), feda3ae4 (dağ) |
| Mount Doom | 99021 | 78a61c60 | 1 | Aday yok; efekt modeli olabilir, malzeme dosyası aranmalı |

Roller dosya adlarından çıkarıldı; yüzey eşleşmesi doğrulanmadı.

## 4. RADE kuyruğu

| Hata | Etki | Düzeltme |
|---|---|---|
| `proposal-ready` zamanlayıcının bekleme listesinde yoktu | Her tur yeniden planlandı, 3 denemede `blocked`; kuyruk 10 turda durdu | `proposal-ready` ve `tested` listeye eklendi |
| Hata veren sağlayıcı aynı işe bir daha atanmıyordu | Tek sağlayıcıda iş sonsuza dek `failed` kaldı | Tek uygun sağlayıcı varsa yeniden denenir, sınır 3 |
| Konsensüs ayardaki model adını yazıyordu | Tek model kendi kendisiyle uzlaşabiliyordu | Gerçekten yanıt veren model kaydedilir; en az 2 farklı model şart |

### Yürütme köprüsü

`rade-execute.yml` üç aşamadır; birleştirme yapmaz:

1. **execute:** gizli bilgi yok, ağ kapalı. Öneri sabit commit'e uygulanır, sabit komutlarla test edilir, `git write-tree` kimliği alınır.
2. **publish:** varsayılan kapalı. Temiz kopyada aynı ağacı yeniden üretir, üretilen kodu çalıştırmaz, taslak PR açar.
3. **record:** kuyruğu günceller. `passed` için aynı commit'in CI başarısı şarttır.

Açmak için: `RADE_PUBLISH_ENABLED=true` değişkeni ve yalnız RTW-Local-Studio'da Contents + Pull requests yetkili `STUDIO_PR_TOKEN` sırrı. İş akışı varsayılan dala girmeden çalışmaz; **GitHub üzerinde henüz çalıştırılmadı**.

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
node tools/list-unresolved-cities.mjs ../vault # 10 şehir ve doku SHA-256 denetimi
cd ../rade && node --test
```

Node 22 yeterlidir; ek paket ve ağ gerekmez. Araçlar yalnız okur.

## 6. Oynanış algoritmaları için gereken Vault dosyaları

Çözülmüş tablolar `catalog/tables/table-<kimlik>.json`:

| Alan | Tablolar |
|---|---|
| Komutan | hero 357954bd, hero_level cafbc63b, hero_influence_level 871f9c69, hero_label 4a73b6ac |
| Asker | troop d41d7740, troop_series f989dab7, troop_skill_level fe45a355, army 4d4812d1, army_count 2e0f92b8 |
| Ekipman | equipment 981964b5, rarity 16d7d3ad, mastery_level a9283dbc, unique_equipment ad46c414 |
| Savaş | skill a430a666, skill_detail e9569cad, skill_effect 359ce4d4, skill_level b8eb9f64, buff c59f5068, battle_drop aabc185a |
| Ekonomi | res_output 54943319, build 0e9adec8, build_level 47f05133, world_build f56cc118 |

`_11` ve `_9001` sonekli tablolar farklı sunucu veya sezon türleri olabilir [B]; önce hangisinin geçerli olduğu belirlenmeli.

Vault'ta yalnız dizini bulunan, içeriği **çıkarılması gereken** betikler (`catalog/scripts/script-index.json` kimliği):

- Komutan: `hero\hero_data.py` 67c5355f, `hero_detail_page_attribute.py` 4d8eb839
- Asker: `army_operation\army_op_utils.py` 3360d420, `troop_tech\troop_tech_data.py` 1fe51678, `map3d_march_controller.py` 28e94e20
- Ekipman: `equipment\equipment_data.py` 082f49b2
- Savaş: `battle_scene\battle_show.py` b62dc369, `report_task.py` 69e0c2a0, `common.py` 16c2ddb3
- Ekonomi: `user\user_res_data.py` 29a65271, `city\tax_data.py` a2cfdcb1

İstemci savaş raporunu sunucudan istiyor (`get_battle_report_cmd`, `get_battle_report_detail_cmd`). Hasar formülü büyük olasılıkla sunucudadır ve APK'da bulunmayabilir [S]; o durumda gerçek savaş raporlarından ölçülmesi gerekir.

## 7. Durum

**Dalda, inceleme bekliyor:** arazi parçaları, eksen düzeltmesi, WebGL bağlam bırakma, RADE düzeltmeleri, yürütme köprüsü, parça aktarımı.

**Doğrulanmadı:** Safari, iPhone, iPad; `world-3d.js` tam 3D sahnesi (yalnız sözdizimi); canlı model çağrısı; `rade-execute.yml`in GitHub'da çalışması.

**Açık görevler:** alfa geçişi, normal haritası ve yükseklik; örnek sahne ve katman görünümünün ekseni; 10 şehrin yüzey eşleşmesi; tek dosyalık doku atlası; `native-map.js` ve `world-3d.js`in satırlara bölünmesi; şehir ölçeği; kalıcı tek renderer; oynanış algoritmaları; `consensus-progress.json` içindeki önceki açık işler.
