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
| Irk etkileri | Etki kimlikleri biliniyor, uygulama sırası bilinmiyor | `skill\skill_util.py` | race fe752ab5, skill_effect 359ce4d4 |
| Kaynak üretimi, altın toplama | **Kodlandı** | `user\user_res_data.py`, `city\tax_data.py` | res_output 54943319 |
| Şehir geliştirme | **Kodlandı**: maliyet ve süre. Ön koşullar açık | `city\build_data.py` | build_level 47f05133, build 0e9adec8 |
| Yürüyüş süresi, zindelik | **Kodlandı**; ordunun ham hızı sunucudan gelir | `army\army_data_new.py`, `army_operation\army_op_utils.py` | — |
| Savaş turları, tetiklenme sırası, hasar | **İstemcide formül bulunmadı** | `report\report_parser.py`; olay dili çözüldü | skill_detail e9569cad |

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

## Savaş

**Hasar formülü istemcide yok.** Okunabilen istemci betiklerinde adı hasar veya savaş hesabı olan işlev bulunmadı; kaydı sunucu üretir, istemci oynatır. Aday formül yazılmadı.

**Çözülen: rapor dili.** Kod `battle-report.mjs`. Olaylar `#`, alanlar `,` ile ayrılır; ilk iki karakter 36 tabanında olay numarasıdır.

- Akış: 1 başlar → 2–3 hazırlık → 4–7 ön tur → 8 asıl savaş → her tur 9 … 12, her birlik 10 … 11 → 13 biter.
- Etkilerin raporda adı geçen tetikleme anları: 7 tur başı, 9 eylem öncesi, 13/14 yetenek öncesi/sonrası, 17/18 saldırırken/saldırıya uğrarken, 19–22 etki öncesi/sonrası.
- Hasar olayı 45: kaynak, yetenek, hedef, **hasar**, tür, **kaybedilen asker**, kalan. 112/113 aynı bilgiyi normal saldırı için verir. 416 tek askerin canını verir.

Bu akış olay numaraları ve metinlerinden okundu; gerçek raporla sınanmadı. Bir birliğin tur içindeki sırası (hız) ve aynı andaki etkilerin önceliği rapordan ölçülecek.

**Sonraki adım.** `auditReport` rapor içi aritmetiği denetler, `damageSamples` ölçüm satırlarını çıkarır. Önce tek soru sınanır: kayıp = hasar / tek asker canı mı? Formül, ayrılmış raporlarda ortalama hata %1'in altına inene kadar kabul edilmez. Gereken: ham rapor metni. Oyun ekranında görünmez; ağ kaydı veya sunucu yanıtı gerekir.

## `_11` ve `_9001`

Sezon değil, sunucunun girişte gönderdiği yapılandırma kimliğidir (`cfg_db_id`). Kod `config-variants.mjs`.

| Kimlik | Sunucu | Açık fraksiyon | Başlıca fark |
|---|---|---|---|
| 1 | standart | 4 iyi, 2 kötü | taban tablolar |
| 11 | on fraksiyon | 6 iyi, 4 kötü | Lindon ve Arnor, kendi binaları, ilerleme eşikleri |
| 9001 | yalnız Özgür Halklar | 4 iyi, 0 kötü | Kötüler yapay kamp; takım 50, takas ve ganimet ayrı |

Tablonun o kimliğe özel kopyası yoksa taban tablo kullanılır. "On fraksiyon" ve "yalnız Özgür Halklar" adları içerikten verilen adlardır; oyundaki ticari sunucu adı bulunmadı.

## Sıradaki işler

1. Bina ön koşulları ve teknoloji ağacı (tech 196 kayıt, tech_level d6a44a1a)
2. Toplama süresi ve yaralı iyileştirme
