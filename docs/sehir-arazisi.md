# Şehirlerin kendi arazisi

Erebor'un dağı ve Osgiliath'ın nehir yatağı kale modelinde (GLB) yoktur. İstemci bunları şehre özel arazi parçaları olarak tutar ve `MapController.create_npc_landscape` ile haritaya işler. Kod: `city-ground.mjs`. Parçalar özel Vault'un `integration/city-ground` dalındadır.

| | Erebor 55005 | Osgiliath 55015 |
|---|---|---|
| Kayıt (`map3d_landscape_auto_config`) | 10002600 | 10005400 |
| Alan (kare) | 5×5 | 7×7, kayma −1,−1 |
| Yükseklik (birim, 320 = 1 kare) | 0 … 500 | −35 … 0 |
| Yükseklik işlemi / doku işlemi | MODIFY / FUSE | MODIFY / FUSE |
| Su | yok | −25 (`river_bed_depth` −20, `river_surface_bias` −5) |

**Parça düzeni.** 512×256 ASTC 8×8. Sol yarı renk, alfa = 1 − parlaklık. Sağ yarı normal (R doğu, G kuzey), B keskinlik. Yükseklik ve ağırlık 17×17, alfa 64×64. Komşu parçaların kenar farkı 32 şehrin tümünde 0.

**Işık.** `terrain_fancy_extend_v8.fx` ve `building_fancy_extend_v8.fx`; değerler `map3d_setting`: yön (0,435; 0,682; 1), renk (1; 0,95; 0,9), şiddet 2,5, ortam (51, 51, 255). Renk karesi alınarak doğrusala çevrilir, sonuç karekökle geri çevrilir. Kale yüzeyleri `res_building_nolight_v1` kullanır, yani ışıksızdır. Bölge zemini ve dağlar da aynı arazi ışığını kullanır; "Özgün arazi ışığı" kutusu eski ışığa döndürür.

**Normal haritası.** `f05c68a1`, Erebor yüzey 0'ın `Tex1` dokusudur. R +U, G +V yönündedir, z kökten hesaplanır, B keskinliktir, renk uzayı doğrusaldır. Teğetler özgün MESH dosyasındadır (T·dU 0,99; N×T·dV 0,97). Ayrı bir yoğunluk katsayısı yoktur. Aynı yapı Ayrıkvadi 35008 yüzey 1'de vardır (`8cda4510`).

**Su.** `terrain_water_v3.fx`; dalga ve gökyüzü dokuları özgündür. Hareket "Nehir akışı" ile açılır, başlangıçta kapalıdır.

**Denetim.** `node tools/audit-city-ground.mjs <Vault>`: Osgiliath'ta kenardaki 5/5 yatak karesi dünya nehir rasterine bağlıdır (Pelargir 13/13, Gri Limanlar 4/4).

**Doğrulanmayanlar.**
- Sis: `fog_type` 4 ve renk 11581892 okundu, tür eşlemesi çözülmedi; sis uygulanmaz.
- Orthanc ve Barad-dûr'da normal haritası yükseklik eğimiyle ters yönlüdür; nedeni bilinmiyor.
- Bayrak ve savaş efektleri (`Socket_*`, `.sfx`) bağlanmadı.
- Şehir karesinin dışındaki nehir yatağı bu işin kapsamında değildir.
- Grey Havens yüzey 0'ın ışık haritası (`Tex2`, `huigang_tree_lightmap`) bağlanmadı.
- Oyunun kendi ekran görüntüsüyle karşılaştırma yapılmadı.
