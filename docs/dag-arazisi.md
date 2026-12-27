# Dağ arazisi

Dağlar GLB modeli değildir; istemci onları zemine işlenen arazi parçaları olarak tutar. Eski bağ (`FFFF`, `FF03` gibi değerleri model ailesi saymak) yanlıştı. Kod: `mountain-terrain.mjs`. Parçalar özel Vault'un `integration/city-ground` dalındadır (`catalog/mountain-tiles.json`, 32 tepe, 392 parça).

**Dünya kodu.** Her kare iki bayttır: `[desc, type]`. 4.592.449 karede bilinmeyen kod yok.

| Kod | Anlam | Kare |
|---|---|---|
| desc 1–16, type 1–3 | tepenin çapası; kayıt = 8000000 + mevsim·100000 + type (mevsim 2 yalnız karda) | 64.296 |
| 3, 255 (`FF03`) | bir tepenin örttüğü dolgu karesi | 117.613; hepsi bir çapanın altında |
| 255, 241–248 (`F1FF`–`F8FF`) | 2×2 karelik 0–20 birim yükselti | 411.884 |
| 255, 255 (`FFFF`) | boş | 3.998.656 |

Dolgu karesi eksen sınaması: doğru yönde 117.613/117.613, yanlış yönlerde en çok 113.887.

**Yerleşim.** 1 kare = 320 birim, dönme yok, kenar yüksekliği 0. Ayrı bir ölçek veya kayma ayarı kullanılmaz.

**Örtüşme.** İstemcinin yerel kuralı (`libclient.so` 0xeb5c34) her dörtgende yüksek olan parçayı kopyalar, eşitse ortalar, kesişirse köşe ağırlığıyla karıştırır. Kare kenarı izinin nedeni bu karışımın eksik olmasıydı; gölgelendiriciyle gizleme yapılmadı.

**Kenar örtüsü.** `mountain_edage` yüzeyleri 20001 ve 20002'nin kaydı yoktur; yayın kipinde istemci bu işi kapatır (`OVERLAY_MOUNTAIN_TASK=False`). Dağların arasında çim görünmesi özgün davranıştır.

**Yükleme.** Dokular `decode-pool.mjs` ile işçilerde açılır. 60 parçada en uzun donma 98 ms'den 12 ms'nin altına indi; işçi yoksa aynı sonuç sayfada üretilir.

Base64 çözümü `base64.mjs` ile ortaklaştırıldı: Minas Tirith yüklemesinde ana iş parçacığındaki iki uzun adım 896 ve 726 ms yerine 69 ve 57 ms sürdü (bu ölçüm masaüstü Chrome). Görüntü pikseli pikseline aynı.

**Denetim.** `node tools/audit-mountains.mjs <Vault>`.

**Doğrulanmayanlar.**
- `F1FF`–`F8FF` yükseltileri okunur ama henüz çizilmez.
- 700 pikselden dar ekranda doku karesi 64 piksele iner (özgün 256).
- Oyunun ekran görüntüsüyle ve fiziksel iPhone'da karşılaştırılmadı.
