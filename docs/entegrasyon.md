# Oyun kurallarını arayüze bağlama

Altı modül de saf işlevlerden oluşur: ağ, DOM, saat ve veri içermez. Tablo satırını çağıran verir. Kanıt ve sınırlar: `docs/oyun-algoritmalari.md`.
Bu belgedeki `js` bloklarını `node tools/check-integration-doc.mjs <vault>` gerçek tablolarla çalıştırır; `integration-doc.test.mjs` her dışa açık adın burada geçtiğini denetler.

## Tablolar

Vault yolu `catalog/tables/table-<kimlik>.json`, satırlar `rows` içinde, anahtarlar metindir. Tarayıcıda yalnız gerekenleri yükleyin ve bir kez saklayın.

| Ad | Kimlik | Ad | Kimlik |
|---|---|---|---|
| hero | 357954bd | skill | a430a666 |
| pay_skill_points | 240087a5 | skill_detail | e9569cad |
| equipment | 981964b5 | troop | d41d7740 |
| equipment_rarity | 16d7d3ad | build | 0e9adec8 |
| equipment_mastery_level | a9283dbc | build_level | 47f05133 |
| multiple_effect | cce75cd7 | faction | fafecf38 |
| hero_level | cafbc63b | res_output | 54943319 |

`_11` ve `_9001` sunucularında ad önce `tableName(ad, kimlik, varOlanlar)` ile seçilir (`VARIANTS`, `classifyFactions`, `diffTables`: `config-variants.mjs`).

## Birimler

| Değer | Tabloda | Ekranda |
|---|---|---|
| Nitelik, hasar, savunma, hız, kuşatma, komuta | 100 katı | 100'e böl, aşağı yuvarla |
| Birlik canı | olduğu gibi | bölünmez |
| Yüzde etkiler | 100 katı | `value` zaten yüzde |
| Zindelik | 10.000 = 1 puan | `vitality` puan döner |
| Yürüyüş hızı | 100 = saatte 1 kare | `marchSeconds` ham hızı ister, ×2 yürüyüş çarpanını kendisi uygular |
| Takviye hızı | — | `reinforceSeconds` **ekrandaki** hızı ister |
| Konum | `x·10000 + y` | `widToXY` |
| Kaynak türü | `RES`: 1 kereste, 2 taş, 3 demir, 4 yiyecek, 5 güç | güç ekranda 1/10 |
| Ustalık oranı | — | yalnız 50 ya da 100; ilerlemeden `equipmentMastery` ile gelir |

## Komutan ekranı

```js
const hero=T.hero[100001],groups=skillGroups(hero.skill); // 4 unvan × 3 yetenek
const respect=respectThreshold(hero,T.pay_skill_points,25); // R25 için gereken toplam saygı
const learned={[groups[0][0]]:15,[groups[0][1]]:5,[groups[1][0]]:15,[groups[1][1]]:5};
const item=Object.values(T.equipment).find(i=>i.position===1&&i.rarity===5&&canEquip(hero,i,{respect:25}));
const rarity=T.equipment_rarity[item.rarity];
const result=commanderLoadout({hero,points:T.pay_skill_points,level:50,respect,learned,
 equipment:[{item,rarity,strengthen:rarity.strengthen_level_max,mastery:100,refine:rarity.refine_level_max,sub:item.special_effect[0][0]}],
 troops:[T.troop[200001]??Object.values(T.troop)[0]]},T.multiple_effect);
if(result.errors.length)throw Error(result.errors.join('; ')); // ekranda: errors listesini göster, sayı gösterme
show(result.commander,result.troops[0].attributes,result.battle);
```

| Alan | Anlamı | Ekranda |
|---|---|---|
| `errors` | Kural dışı seçimler. Boş değilse öteki alanlar yoktur | Listeyi göster, hesabı gizle |
| `respect` | R seviyesi | R rozeti |
| `commander` | Temel komuta ile güç, odak, hız, komuta için düz ve yüzde ekler | Ayrı ayrı göster |
| `equipmentBoost` | 5004 etkisi: yüzde ve her nitelik için `low`–`high` | `low` ile `high` farklıysa aralık yaz |
| `troops[].attributes` | `base`, `flat`, `percent` | Üçünü ayrı göster; **tek sayıya çevirme** |
| `battle` | Savaşa giren yetenekler: `skill`, `level`, `source`/`sub` | `describeDetail` ile açıklama |

Hataya düşmeden önce düğmeleri kapatmak için: `skillPointAudit` (kalan puan ve unvan koşulu), `skillCap` (15 / 7), `canEquip` (ırk, komutan, R1 yuvası; `RELIC_SLOT`, `EQUIP_ANY`), `refineStep` (sonraki arıtma bedeli, sınırda `null`), `MAX_TROOPS` (3).

Tek parçalar: `commanderSkillBonuses`, `equipmentBonuses`, `subEffectPool`, `equipmentBoost`, `equipmentBaseRange`, `equipmentAttributes`, `equipmentShown`, `refinedEffect`, `refineTotal`, `troopContributions`, `decodeEffect`, `scopeMatches`, `scalesWithLevel`, `commanderBonus`, `ATTRIBUTE`.

Saygı ve seviye: `respectLevel`, `respectProgress`, `heroLevelForExp`, `commandAtLevel`, `titlePointsMissing`, `freeSkillPoints`. Nitelik penceresi: `attributeShown` (taban ve sunucu eki), `attribute` (toplam).

## Komutan ekranının durumu: `commander-desk.mjs`

Ekranı bununla kurun; `commanderLoadout` çağrılarını kendisi yapar.

```js
const desk=createCommanderDesk({tables:T,heroid:100001,level:50,respect:respectThreshold(T.hero[100001],T.pay_skill_points,25)});
const open=desk.view().titles.flatMap(t=>t.skills).filter(s=>s.canLearn);
show(desk.learn(open[0].id),desk.view().points);
const weapon=desk.slotOptions(1).find(o=>o.ok),refused=desk.equip(weapon.item); // alt özellik gerekiyorsa refused.choices dolu döner
const worn=refused.ok?refused:desk.equip(weapon.item,{sub:refused.choices[0]});
const armies=[{200001:300},{200002:300}].map(a=>desk.battleSide(a));
show(worn,armies[0].need,runBattle({attacker:armies[0].side,defender:armies[1].side,tables:{skill:T.skill,skill_detail:T.skill_detail},random:seeded(1)}).outcome);
```

| İşlev | Not |
|---|---|
| `view(birlikler)` | `points`, `titles[].skills[]` (`canLearn`, `reason`), `slots[]` (`locked`, `item`), `loadout` |
| `learnOption`, `learn` | Bir puan verir; ret nedeni `reason` |
| `reset()` | Bütün puanları döndürür; bedel `SKILL_RESET_COST` 20 mücevherdir, düşmek size kalır. Oyunda tek puan geri alınmaz |
| `slotOptions(yuva)`, `equip`, `unequip` | `SLOTS` 1–4; reddedilen ekipman `reason` taşır |
| `setTroopSkill`, `troopSkillLevel` | Birlik yetenekleri 1. seviyeden başlar |
| `setLevel`, `setRespect` | Harcanmış puan yetmezse reddedilir |
| `battleSide({birlik: asker})` | `runBattle` tarafı; `need` gereken komuta, `unapplied` savaş niteliğine çevrilmeyen etkiler |
| `snapshot()`, `restore(kayıt)` | JSON; bozuk kayıt reddedilir (`DESK_VERSION`) |

`LEADERSHIP`, her komutanın güç, odak ve hızını birliklerine yansıtan üç doğal yetenektir; `battleSide` bunları kendisi ekler.

## Yetenek açıklaması

```js
const own=Object.values(T.skill_detail).filter(d=>String(d.detail_id).startsWith(String(result.battle[0].skill)));
const skill=T.skill[result.battle[0].skill];
show(own.map(d=>describeDetail(d,{level:result.battle[0].level,max:skill.max_level,property:200})),skill.skill_type===3?activeRounds(skill):'sürekli',SKILL_TYPE[skill.skill_type]);
```

`property` komutanın gerçek niteliğidir; verilmezse istemcinin açıklamada kullandığı 80 alınır. İlgili adlar: `effectKind`, `detailValue`, `detailChance`, `skillEffect`, `skillEffectShown`, `skillChance`, `TARGET`, `SELECT`, `TRIGGER`, `ROUNDS`.

## Şehir, eğitim, yürüyüş

```js
const faction=T.faction[1],owned={},plan=buildPlan(10,10,T.build,T.build_level,faction);
show(plan.length,planTotals(plan,T.build_level));
for(const [id,level] of plan)owned[id]=level;
const city=cityEffects(owned,T.build_level),troop=Object.values(T.troop)[0];
const room=barracksRoom(troop,city.barracks??0,usedCommand([{troop,soldiers:100}]));
const n=maxRecruit(troop,{food:50000,iron:50000,lumber:50000,gold:50000},{room,commandMax:(city.recruitCommand??0)+ECONOMY.recruitCommandBase});
const seconds=recruitSeconds(troop,n,[(city.recruitTimeLess??0)/10000,troopTimeReduction(owned,T.build_level,troop.troop_id)]);
show(n,recruitCost(troop,n),trainingSeconds(seconds,n));
const command=commandAtLevel(hero,50);
show(troopCapacity(command,troop),gatherSeconds(command),marchSeconds(5000500,5100500,6000));
const points=vitality(400000,3600);
show(points,canMove(points),secondsUntilMove(100000));
```

| Konu | İşlevler |
|---|---|
| İnşaat | `buildVisible`, `nextBuildStep`, `missingConditions`, `buildPlan`, `planTotals`, `buildCost`, `cancelRefund`, `cityEffects`, `BUILD_EFFECT`, `nextTechStep` |
| Eğitim | `barracksRoom`, `usedCommand`, `maxRecruit`, `recruitCost`, `recruitSeconds`, `troopTimeReduction`, `trainingSeconds`, `troopStats`, `troopCapacity`, `commandCost` |
| Kaynak | `productionPerHour`, `stockAfter`, `landOutput`, `gatherSeconds`, `gatherOutput`, `canGather`, `taxCount`, `ringPower`, `ordersNow`, `secondsToNextOrder`, `manoeuvre`, `battleLoss` |
| Hareket | `distance`, `marchSeconds`, `reinforceSeconds`, `vitality`, `vitalityMax`, `vitalityRate`, `vitalityCost`, `eventVitalityCost`, `canMove`, `secondsUntilMove` |
| Sabitler | `LIMITS`, `ECONOMY` |

`marchSeconds` hız yoksa 0 döner: ekranda "0 sn" değil "hız yok" yazın.

## Oynanabilir şehir: `realm.mjs`

`city-game.mjs` uydurma sayılarla çalışır. `createRealm` aynı işi özgün kurallar ve fraksiyonun gerçek başlangıç satırıyla (20.000 kaynak, 4.500 altın, ilk birlik ve binalar) yapar.

```js
const realm=createRealm({tables:T,factionId:1,home:10001000,now:0,heroes:[{heroid:T.faction[1].first_hero,level:10}]});
const step=realm.startBuild(33); // {ok:true,id,end} ya da {ok:false,reason,missing}
const events=realm.advance(step.end); // biten işler, zaman sırasıyla
const army=realm.createArmy(T.faction[1].first_hero,{[T.faction[1].init_troops[0][0]]:50});
show(events,realm.trainOption(T.faction[1].init_troops[0][0]),realm.march(army.id,10001010),realm.view().armies[0]);
```

| İşlev | Not |
|---|---|
| `view()` | Ekran verisi; her çağrıda o anki kaynak, kuyruk, zindelik ve ordunun ara konumu (`x`, `y`) |
| `advance(saniye)` | Zaman yalnız ileri gider; sunucu saati yoksa `Date.now()/1000` tam saniyeye yuvarlanır |
| `buildOption`, `trainOption`, `marchOption` | Düğmeyi açıp kapatmak için; durumu değiştirmez |
| `startBuild`, `cancelBuild`, `train`, `cancelTraining`, `collectTax`, `createArmy`, `dissolve`, `march` | `ok:false` ise `reason` gösterilir |
| `snapshot()`, `restore(kayıt)` | JSON kaydı; bozuk kayıt reddedilir ve eldeki oyun korunur |

- `field: () => ({lumber:…})` ele geçirilen karelerin saatlik gelirini verir (`landOutput`). Verilmezse gelir yalnız binalardandır; oyuncu üretim binası kurmadan kaynağını bitirirse ilerleyemez.
- `march(…, {occupied:true})` dolu kareye gider. Ordu "savaş bekliyor" durumunda kalır, sonuç hesaplanmaz.
- `estimated:true` hızın tablodan geldiğini söyler: oyunda komutan ve fraksiyon ekleri sunucudan gelir. Bilinen hız `speed` ile verilir.
- Menzil `MARCH_RANGE` 50 karedir ve ordunun şehrinden ölçülür.
- Çıkarımlar: Meclis 1. seviyede başlar; vergi hakkı tek tek harcanır; eğitim bedeli yukarı yuvarlanır. `ownBuild`, `HALL`, `REALM_VERSION` yardımcı adlardır.

## Savaş raporu

```js
const report=parseReport('0e1,101#0e4,202#bj1,1000#bj4,800#09'+'1#0a1#344,50,3,10,790#0b1#0d');
show(report.usable,report.issues,report.unknown,damageSamples(report).filter(s=>s.trusted));
```

- `usable` yanlışsa raporu ölçümde kullanmayın; oynatmada sorunu yazın.
- Cümle kurmak için `renderReport`; metinler Vault'taki dil tablolarından verilir.
- Öteki adlar: `splitReport`, `eventProblem`, `auditReport`, `actionOrder`, `effectRef`, `conditionRef`, `signatureOf`, `MODIFIERS`, `PHASES`, `TRIGGERS`, `OUTCOMES`, `REPORT_LIMITS`.

## Savaş akışı: `battle-flow.mjs`

```js
const troopOf=(attack,k)=>Object.values(T.troop).filter(t=>t.attack_type===attack)[k];
const force=(id,speed)=>({commander:{id,level:20,attributes:{7:speed}},troops:[{troop:troopOf(1,0),soldiers:500},{troop:troopOf(2,0),soldiers:500}],skills:[]});
const fight=runBattle({attacker:force(1,120),defender:force(2,110),tables:{skill:T.skill,skill_detail:T.skill_detail},random:seeded(7)});
show(fight.outcome,fight.resolved,fight.rounds,parseReport(fight.text).issues,fight.ties.length);
```

- Sıra, hedef, bekleme süresi, durum etkileri ve tetiklenme anları işlenir; en çok 10 tur sürer.
- **Kendiliğinden hasar yoktur.** `resolve` verilmezse kimse asker kaybetmez, `outcome` `null` ve `resolved` `false` olur. Ekranda "sonuç hesaplanamıyor" yazın, kazanan uydurmayın.
- Hasar için aşağıdaki `createDamageResolver` kullanılır. Kendi `resolve({kind,source,target,skill,detail,effect,value,round})` tam sayı `{amount,lost}` döndürür. Ekranda "deneysel" etiketi şarttır.
- `text` özgün rapor biçimindedir; canlandırmayı `parseReport(fight.text).events` ile kurun. Hasarsız savaşta `usable` yanlıştır (ölçülecek hasar yok); okuma sorununu `issues` ile denetleyin.
- `skills` içinde `owner` 0 komutan, 1–3 birliktir. `land:1` boş arazidir.
- `ASSUMPTIONS` oyunda kanıtı bulunmayan seçimleri, `ties` hız eşitliklerini, `unsupported` işlenmeyen etkileri listeler. `STATUS` durum etkisi numaralarıdır.

## Savaş hasarı: `battle-formula.mjs`

```js
const dice=seeded(7),resolve=createDamageResolver({troops:T.troop,skills:T.skill,random:dice}),might=(id,m)=>{const f=force(id,120-id);f.commander.attributes[3]=m;return f};
const duel=runBattle({attacker:might(1,300),defender:might(2,200),tables:{skill:T.skill,skill_detail:T.skill_detail},random:dice,resolve});
show(duel.outcome,duel.resolved,resolve.report().byCertainty);
```

| Vuruş | Durum | Dayanak |
|---|---|---|
| Komutan, fiziksel (normal ve yetenek) | kesin | bir özgün rapordaki 63 vuruş, en büyük sapma %0,3 |
| Komutan, odak | kesin | 4 vuruş, %0,04'ün altında |
| İyileştirme | kesin | 5 iyileştirme, %0,04'ün altında |
| Birliğin normal saldırısı | yaklaşık | topluluk ölçümü, ortalama %5 |
| Sürekli hasar, karşı saldırı, birlik yeteneği, birlik iyileştirmesi | bilinmiyor | `null` döner; savaş `resolved:false` kalır |

- Yetenek oranları istemci tablosundan gelir ve raporla birebir uyuşur: `node tools/audit-battle-formula.mjs <vault>`.
- Raporlar 2022–2023 tarihlidir. 2.0.161 sunucusunda sınanmadı; ekranda "eski raporlarla doğrulandı" yazın, "oyunun kesin sonucu" yazmayın.
- `resolve.report().skipped` doluysa kapsamı çözülmemiş bir etki hesaba girmemiştir; bunu gösterin.

## Yapılmaması gerekenler

1. Hasarı `battle-formula.mjs` dışında hesaplamayın. `battle-prototype.mjs` oyunun kuralı değildir.
2. `flat` ile `percent` değerlerini tek sayıda birleştirmeyin; sıraları bilinmiyor.
3. `equipmentShown` sonucunu hesaba sokmayın; yalnız ekran değeridir.
4. Tablo satırını veya ham raporu açık depoya koymayın.
5. `errors` doluyken eski sonucu ekranda bırakmayın.
