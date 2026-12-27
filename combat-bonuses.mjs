// Savaşa giren bonusların istemci tablolarından çözümü. Kaynak: tb_cfg_skill, skill_detail, skill_effect, effect, equipment, multiple_effect, troop; db_data/common_data.py; hero/hero_data.py; skill/skill_util.py.
// Hasar formülü YOKTUR: katkılar ayrı ayrı döner, birbirine çarpılmaz. Sunucunun bunları nasıl birleştirdiği istemcide yazmıyor.
import {skillEffect,skillChance,equipmentAttributes,refinedEffect,commandAtLevel,respectLevel,titlePointsMissing,equipmentShown,LIMITS} from './game-rules.mjs';
export const ATTRIBUTE=Object.freeze({0:'tümü',1:'hasar',2:'hasar aralığı',3:'güç',4:'odak',5:'savunma',6:'direnç',7:'hız',8:'kuşatma',9:'can',10:'komuta'});
export const SKILL_TYPE=Object.freeze({0:'normal saldırı',1:'ekipman',2:'taktik',3:'aktif',4:'takip',5:'komuta',6:'birlik özelliği'});
// 0-7 SkillAttackType sabitleridir. 8 ve 9 istemcide adlandırılmaz; yetenek metinlerinden okundu.
export const TARGET=Object.freeze({0:'kendisi',1:'düşman birlikler',2:'tek düşman',3:'düşman komutan',4:'dost birlikler ve komutan',5:'tek dost',6:'dost komutan',7:'saldırılan hedef',8:'kendi birlikleri',9:'kendi tek birliği'});
// Metinlerden okundu; 5-6 için param nitelik, 11 için birlik numarasıdır.
export const SELECT=Object.freeze({0:null,5:'niteliği en yüksek',6:'niteliği en düşük',7:'önce yakın dövüş',8:'önce menzilli',9:'yalnız yakın dövüş',10:'yalnız menzilli',11:'yalnız bu birlik'});
// calc_pos ile savaş raporundaki koşul numaraları aynı listedir. Tur içi sıra raporun olay akışındandır; aynı andaki etkilerin önceliği bilinmiyor.
export const TRIGGER=Object.freeze({0:'yetenek kullanılınca',7:'her tur başında',8:'savaş sonunda',9:'her eylemden önce',13:'yetenekten önce',14:'yetenekten sonra',17:'saldırı yaparken',18:'saldırıya uğrarken',19:'etki vermeden önce',20:'etki almadan önce',21:'etki verdikten sonra',22:'etki aldıktan sonra'});
export const ROUNDS=10; // oyun içi yardım metni: en çok 10 tur, sonra berabere ve 5 dakika sonra yeniden savaş
const int=Math.trunc;
// Yüzde değiştirici etkileri: onluk basamak kapsam, birlik basamağı yön. Savaş raporundaki 44 değiştiriciyle aynı düzendir.
const GROUP={10:'statusWhen',11:'effect',12:'skillType',13:'troopType',14:'attackType',15:'race',16:'character',17:'special',18:'heal',19:null,20:'higherTier',21:'land'};
export function effectKind(id){
 if(id>=1&&id<=4)return {kind:'hasar',damage:id,overTime:false};if(id===5)return {kind:'iyileşme'};if(id>=6&&id<=9)return {kind:'hasar',damage:id-5,overTime:true};
 if([11,12,21,22].includes(id))return {kind:'nitelik',sign:id<20?1:-1,percent:id%10===2};
 const g=Math.floor(id/10),n=id%10;if(g in GROUP&&n>=1&&n<=4)return {kind:g===18?'iyileşme değiştirici':'hasar değiştirici',side:n<3?'verilen':'alınan',sign:n%2?1:-1,scope:GROUP[g]==='heal'?null:GROUP[g]};
 if(id>=301&&id<=335)return {kind:'durum'};if(id>=401&&id<=420)return {kind:'durum',preparing:true};if(id>=501&&id<=504)return {kind:'durum'};if(id===601||id===602)return {kind:'alt yetenek'};if(id===603)return {kind:'normal saldırıyı değiştirir'};if(id===604)return {kind:'nitelik yok sayma',percent:true};
 return {kind:'bilinmiyor'};
}
// Yetenek değeri: getEffectStr. property verilmezse istemcinin ekranda kullandığı 80 alınır; savaşta komutanın gerçek niteliği girer (getPropArmyAddtion).
export function detailValue(d,{level=1,max=1,property=80}={}){const v=skillEffect(d,level,max,property);return d.effect_id===11||d.effect_id===21?v/100:v}
export const detailChance=(d,{level=1,max=1}={})=>skillChance(d,level,max);
// Aktif yeteneğin turları: ilk tur cd_init+1, sonra her cd+1 turda bir (getCdStr, getCdInitStr). Dört yetenek metnindeki açık tur sayılarıyla uyuşur.
export function activeRounds(skill,rounds=ROUNDS){const out=[];for(let r=skill.cd_init+1;r<=rounds;r+=skill.cd+1)out.push(r);return out}
export function describeDetail(d,options={}){
 const kind=effectKind(d.effect_id);return {id:d.detail_id,...kind,effect:d.effect_id,effectParam:d.effect_param||null,value:detailValue(d,options),chance:detailChance(d,options),dependsOn:d.attribute_type?ATTRIBUTE[d.attribute_type]:null,
  target:TARGET[d.target_type]??null,targetMax:d.target_max,targetRace:d.target_race_id||null,select:SELECT[d.select_type]??null,selectParam:d.select_param||null,
  trigger:TRIGGER[d.calc_pos]??null,triggerEffect:d.calc_param||null,fromRound:d.delay_round+1,rounds:d.available_round||null,hits:d.available_hit||null,wholeBattle:d.available_round>=ROUNDS};
}
// Komutan niteliğinin orduya katkısı (yetenek 290997-290999): her 20 güç %1 verilen hasar, her 20 odak −%1 alınan hasar, her 20 hız %1 birlik hızı.
export function commanderBonus({power=0,focus=0,speed=0},details){const v=(id,p)=>detailValue(details[id],{property:p});return {damageDealt:v(29099701,power),damageTaken:-v(29099801,focus),speed:v(29099901,speed)}}
// Etki numarası: 3xxx komutan, 4xxx birlik; son iki basamak nitelik. Yüzler basamağı işlem ve kapsamı verir (tb_cfg_effect adları).
export function decodeEffect(id,param=0,value=0){
 const owner=id>=3000&&id<3800?'komutan':id>=4000&&id<4800?'birlik':null;if(!owner)return null;const h=Math.floor(id/100)%10,q=h%4,percent=owner==='komutan'?q===1||q===3:q>=2,sign=owner==='komutan'?(q<2?1:-1):(q%2?-1:1),attribute=id%100;
 // Düz can değeri dışındaki bütün değerler 100 katı saklanır (handleEffectValue).
 return {owner,attribute,name:ATTRIBUTE[attribute]??null,percent,limited:h>=4,scope:param||null,value:sign*(attribute===9&&!percent?value:value/100)};
}
// Kapsam: 1xx sınıf, 2xx saldırı türü, 3xx ırk, 4xx özel tür, 200001+ tek birlik (CfgEffectParam).
export function scopeMatches(param,troop){if(!param)return true;if(param>=1000)return troop.troop_id===param;const n=param%100;switch(int(param/100)){case 1:return troop.base_type===n;case 2:return troop.attack_type===n;case 3:return troop.race_id===n;case 4:return troop.special_type.includes(n)}return false}
// SkillUtil.handleEffectValueWithLevel: yalnız komutan (3000-3399), birlik (4000-4999) ve 5000-5499 etkileri seviyeyle çarpılır; 5500 ve üstü (iş gücü, her ekipmanı giyme) çarpılmaz.
export const scalesWithLevel=id=>(id>=3000&&id<3400)||(id>=4000&&id<5500);
const levelled=(id,value,level)=>scalesWithLevel(id)?refinedEffect(value,level-1):value;
const bonus=(effect,param,value,from)=>({...(decodeEffect(effect,param,value)??{effect,param:param||null,value}),id:effect,raw:value,from});
// Bir ekipmanın temel nitelikleri ve alt özellikleri. subs: [{id, refine}]. Alt özellik değeri (arıtma+1) ile çarpılır; savaş etkileri yetenektir, düzeyi arıtma+1'dir.
// Komutana özel ekipmanın değişmez etkisi (unique_effect) de aynı arıtmayla büyür; limited_hero yoksa istemci onu hesaba katmaz (isEquipmentHasEffect).
// rarity verilirse seviye sınırları denetlenir.
export function equipmentBonuses(item,{strengthen=0,mastery=100,subs=[],refine=0}={},effects={},rarity=null){
 if(rarity){if(!Number.isInteger(strengthen)||strengthen<0||strengthen>rarity.strengthen_level_max)throw Error('Güçlendirme sınırı '+rarity.strengthen_level_max);if([refine,...subs.map(s=>s.refine??0)].some(r=>!Number.isInteger(r)||r<0||r>rarity.refine_level_max))throw Error('Arıtma sınırı '+rarity.refine_level_max)}
 if(item.limited_hero>0&&item.unique_effect)subs=[...subs,{id:item.unique_effect,refine}];
 const bonuses=item.attributes.length?equipmentAttributes(item,strengthen,mastery).map(a=>bonus(a.effect,a.param,a.value,'nitelik')):[],battle=[];for(const {id,refine=0} of subs){const e=effects[id];if(!e)throw Error('Alt özellik '+id);for(const t of e.effects)bonuses.push(bonus(t[0],t[1],levelled(t[0],t[2],refine+1),id));for(const skill of e.battle_effects)battle.push({skill,level:refine+1,sub:id})}
 return {bonuses,battle};
}
// Olası alt özellikler ve tablodaki ağırlıkları. Ağırlığın kura payı olduğu çıkarımdır; kurayı sunucu çeker.
export function subEffectPool(item){const total=item.special_effect.reduce((s,[,w])=>s+w,0);return item.special_effect.map(([id,weight])=>({id,weight,share:total?weight/total:0}))}
// Birliğin her niteliği için taban, düz ek ve yüzde ek ayrı toplanır. Yüzdenin tabana mı düz ekli değere mi uygulandığı istemcide yazmaz; bu yüzden sonuç hesaplanmaz.
export function troopContributions(troop,bonuses){
 const base={1:troop.damage_base/100,5:troop.defense_base/100,6:troop.resistance_base/100,7:troop.speed_base/100,8:troop.siege_base/100,9:troop.hp},out=Object.fromEntries(Object.entries(base).map(([k,b])=>[k,{name:ATTRIBUTE[k],base:b,flat:0,percent:0}]));
 for(const b of bonuses){if(b.owner!=='birlik'||!scopeMatches(b.scope,troop))continue;
  // "Bütün nitelikler" can, saldırı, savunma, direnç ve hızdır; kuşatma dahil değildir (4200/4600 adları).
  for(const k of b.attribute===0?[1,5,6,7,9]:[b.attribute])if(out[k])out[k][b.percent?'percent':'flat']+=b.value}
 return out;
}

// — Komutan zinciri: seviye + saygı → yetenek puanı ve yuvalar → yetenekler + ekipman → birlik katkıları —
// HeroData.getSkillMaxLevelByCfgId: her unvanın ilk yeteneği 15, öteki ikisi 7. groups: hero.skill metninin çözümü.
export const skillGroups=text=>text.split(';').filter(Boolean).map(g=>g.split(',').map(Number));
export const skillCap=index=>index===0?LIMITS.titleSkillLevel:LIMITS.skillLevel;
// Unvan etkisi en yüksek seviyede max_effect_id kaydıyla değiştirilir ve o kayıt 1. seviyeden okunur (HeroData.getHeroLearnSpecificEffect).
// Tabloda 28 pasif etkinin 28'i bunu doğrular: son kayıt = seviye değeri × 15 + metindeki ek. 87 unvanda savaş yeteneği de değişir.
export function commanderSkillBonuses(groups,learned,effects){
 const bonuses=[],battle=[];for(const group of groups)group.forEach((id,j)=>{const level=learned[id]||0;if(!level)return;if(!Number.isInteger(level)||level<0||level>skillCap(j))throw Error('Yetenek seviyesi '+id);
  let row=effects[id],at=level,source=id;if(!row)throw Error('Yetenek '+id);if(level===skillCap(j)&&row.max_effect_id){source=row.max_effect_id;row=effects[source];at=1;if(!row)throw Error('Son seviye etkisi '+source)}
  for(const t of row.effects)bonuses.push(bonus(t[0],t[1],levelled(t[0],t[2],at),source));for(const skill of row.battle_effects)battle.push({skill,level,source,maxed:source!==id})});
 return {bonuses,battle};
}
// Puan = seviye + saygı kademesi + etkinlik (getRemainSkillPoint). Unvan sırası getPointToUnlockTitle, 3. ve 4. unvan R3 ve R5 (RESPECT_ACTION 1 ve 2).
export function skillPointAudit(groups,learned,{level,respect,buff=0}){
 const known=new Map(groups.flatMap(g=>g.map((id,j)=>[id,skillCap(j)]))),bad=Object.entries(learned).filter(([id,l])=>!known.has(Number(id))||!Number.isInteger(l)||l<0||l>known.get(Number(id)));if(bad.length)return {total:level+respect+buff,spent:NaN,left:NaN,used:[],errors:bad.map(([id,l])=>'geçersiz yetenek '+id+':'+l)};
 const used=groups.map(g=>g.reduce((n,id)=>n+(learned[id]||0),0)),total=level+respect+buff,spent=used.reduce((a,b)=>a+b,0),errors=[];
 if(spent>total)errors.push('puan '+spent+'/'+total);groups.forEach((g,i)=>{const own=learned[g[0]]||0;if(own&&titlePointsMissing(i,used)>0)errors.push((i+1)+'. unvan için '+titlePointsMissing(i,used)+' puan eksik');if(used[i]&&(i===2&&respect<3||i===3&&respect<5))errors.push((i+1)+'. unvan saygıyla açılmadı')});
 return {total,spent,left:total-spent,used,errors};
}
// HeroEquipmentViewUI._canEquip ve _getEquipmentGridState: ırk koşulunu 5501 yeteneği kaldırır, komutan koşulunu kaldırmaz. 3. yuva (yadigâr) R1 ister.
export const EQUIP_ANY=5501,RELIC_SLOT=3;
export function canEquip(hero,item,{respect=0,equipAny=false}={}){
 if(item.position===RELIC_SLOT&&respect<1)return false;if(item.limited_race.length&&!equipAny&&!item.limited_race.includes(hero.race_id))return false;return !item.limited_hero||item.limited_hero===hero.heroid;
}
// Bütün zinciri kurar. Kural dışı bir seçim sessizce düzeltilmez; errors dolu döner ve katkı hesaplanmaz.
// equipment: [{item, rarity, strengthen, mastery, refine, sub}] — sub, ekipmanın çektiği tek alt özelliktir. Hasar hesaplanmaz.
// 5004: "ekipmandan gelen temel nitelikler +%" (5005 azaltır; hiçbir kayıtta yok). Yalnız dört unvanda bulunur ve yalnız ekipmanın attributes satırını büyütür;
// alt özellik ve özel etki kapsam dışıdır. İstemcide bu numarayı okuyan hesap YOKTUR: sonuç, sunucudan gelen toplam nitelik ekinin içindedir.
export const equipmentBoost=bonuses=>bonuses.filter(b=>b.id===5004||b.id===5005).reduce((n,b)=>n+(b.id===5004?1:-1)*b.raw/100,0);
// Ustalık ve 5004 çarpmadır, yani sıra ancak ara yuvarlama varsa sonucu değiştirir. Olası beş yuvarlamanın en küçüğü ve en büyüğü döner; tek değer uydurulmaz.
// exact: hiç yuvarlama yok. shown: ustalık ekranda yazan tam sayıya uygulanır, sonra 5004.
export function equipmentBaseRange(item,{strengthen=0,mastery=100,boost=0}={}){
 return equipmentAttributes(item,strengthen,100).map(({effect,param,value})=>{const hp=effect%100===9,unit=hp?1:100,m=mastery/100,b=1+boost/100,t=v=>Math.trunc(v+1e-9),exact=value*m*b/unit,shown=equipmentShown(value,mastery,{hp});
  const all=[exact,t(value*m*b)/unit,t(t(value*m)*b)/unit,t(t(value*b)*m)/unit,shown*b,t(shown*b)];return {effect,param,exact,shown:shown*b,low:Math.min(...all),high:Math.max(...all)}});
}
export const MAX_TROOPS=3; // Army.MAX_TROOP_COUNT; aynı birlik iki kez konamaz
export function commanderLoadout({hero,points,level=1,respect:amount=0,buff=0,learned={},equipment=[],troops=[]},effects){
 // Girdi hatası da errors listesine yazılır; işlev kullanıcı girdisi yüzünden hata atmaz.
 const input=[];if(!Number.isInteger(level)||level<1||level>LIMITS.heroLevel)input.push('seviye 1–'+LIMITS.heroLevel+' olmalı');if(!Number.isFinite(amount)||amount<0)input.push('saygı geçersiz');if(!Number.isInteger(buff)||buff<0)input.push('etkinlik puanı geçersiz');
 if(!hero?.is_release||!hero.require_influence_level)input.push('komutan yayınlanmamış');if(troops.length>MAX_TROOPS)input.push('en çok '+MAX_TROOPS+' birlik');if(troops.some(t=>!t))input.push('birlik yok');else if(new Set(troops.map(t=>t.troop_id)).size<troops.length)input.push('aynı birlik iki kez');
 for(const e of equipment){if(!e?.item||!e.rarity){input.push('ekipman veya nadirlik satırı eksik');continue}const {strengthen=0,refine=0,mastery=100}=e,own=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;if(!own(strengthen,e.rarity.strengthen_level_max))input.push('güçlendirme '+strengthen);if(!own(refine,e.rarity.refine_level_max))input.push('arıtma '+refine);if(mastery!==50&&mastery!==100)input.push('ustalık oranı 50 ya da 100 olmalı')}
 if(input.length)return {respect:null,errors:input};
 const respect=respectLevel(hero,points,amount),groups=skillGroups(hero.skill),errors=[...skillPointAudit(groups,learned,{level,respect,buff}).errors];if(amount<hero.respect)errors.push('komutan katılmadı');if(errors.some(e=>e.startsWith('geçersiz')))return {respect,errors};
 const skills=commanderSkillBonuses(groups,learned,effects),equipAny=skills.bonuses.some(b=>b.effect===EQUIP_ANY),slots=new Set(),bonuses=[...skills.bonuses],battle=[...skills.battle];
 for(const e of equipment){const {item}=e;if(slots.has(item.position))errors.push('yuva '+item.position+' dolu');slots.add(item.position);if(!canEquip(hero,item,{respect,equipAny}))errors.push('giyilemez '+item.equipment_id);
  if(e.sub&&!item.special_effect.some(([id])=>id===e.sub))errors.push('alt özellik '+e.sub);const r=equipmentBonuses(item,{strengthen:e.strengthen,mastery:e.mastery,refine:e.refine,subs:e.sub?[{id:e.sub,refine:e.refine}]:[]},effects,e.rarity);bonuses.push(...r.bonuses);battle.push(...r.battle)}
 if(errors.length)return {respect,errors};
 const own={command:commandAtLevel(hero,level)};for(const [k,a] of [['power',3],['focus',4],['speed',7],['command',10]]){const mine=bonuses.filter(b=>b.owner==='komutan'&&(b.attribute===a||(b.attribute===0&&a!==10)));own[k+'Flat']=mine.filter(b=>!b.percent).reduce((n,b)=>n+b.value,0);own[k+'Percent']=mine.filter(b=>b.percent).reduce((n,b)=>n+b.value,0)}
 const boost=equipmentBoost(bonuses);
 return {respect,errors,commander:own,equipmentBoost:{percent:boost,items:boost?equipment.map(e=>({equipment:e.item.equipment_id,attributes:equipmentBaseRange(e.item,{strengthen:e.strengthen,mastery:e.mastery,boost})})):[]},bonuses,battle,troops:troops.map(t=>({troop:t.troop_id,attributes:troopContributions(t,bonuses)}))};
}
