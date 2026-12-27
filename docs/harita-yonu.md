# Dünya haritası yönü

**Neden.** 2B harita ham rasteri `kolon = x`, `satır = y` olarak doğrudan çiziyordu. Tuvalde satır aşağı arttığı için güney üstte kalıyordu. Ayrıca özgün istemcinin 45° dönmesi hiçbir görünümde yoktu. Dünya 3B görünümünde kuzey–güney doğruydu, yalnızca 45° eksikti.

**Kaynak.** `mini_map\minimap2d.py` ve `mini_map\minimap_object.py`, `convertWidToPosition` / `convertPositionToWid`; kamera `map3d_setting` (−45°).

**Dönüşüm** (`world-projection.mjs`, tek yer):

```
doğu  = (x + y) / √2      ekran x = genişlik/2 + (doğu − doğu₀)·k
kuzey = (y − x) / √2      ekran y = yükseklik/2 − (kuzey − kuzey₀)·k
x = (doğu − kuzey) / √2   y = (doğu + kuzey) / √2
özgün: percentX=((X−857)+(Y−1))/2572   percentY=((Y−1)−(X−857))/1712
```

Oyun koordinatı değişmez. 3B sahnede konumlar `x → x`, `y → −z` kalır; kamera 45° döner (`viewToScene`). Yön düğmeleri ekrandaki yöne gider: kuzey `(−1,+1)`, güney `(+1,−1)`, doğu `(+1,+1)`, batı `(−1,−1)`.

**Model yönü.** İstemci sol elli eksen kullanır (kuzey `+z`). three.js sahnesinde kuzey `−z` olduğundan GLB köşeleri `northToScene` ile z'de çevrilir, üçgen sırası korunur. Önceden şehir ve dağ modelleri kuzey–güney aynalıydı. Hüküm Dağı ayrı yoldan zaten çevriliyordu.

**Denetim.** `node --test world-projection.test.mjs`; tarayıcı: `node tools/check-world-orientation.mjs <playwright> chromium|webkit|msedge`. Betik oyun varlığı kullanmaz.
