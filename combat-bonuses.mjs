// Savaşa giren bonusların istemci tablolarından çözümü. Kaynak: tb_cfg_skill, skill_detail, skill_effect, effect, equipment, multiple_effect, troop; db_data/common_data.py; hero/hero_data.py; skill/skill_util.py.
// Hasar formülü YOKTUR: katkılar ayrı ayrı döner, birbirine çarpılmaz. Sunucunun bunları nasıl birleştirdiği istemcide yazmıyor.
import {skillEffect,skillChance,equipmentAttributes,refinedEffect} from './game-rules.mjs';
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
const bonus=(effect,param,value)=>decodeEffect(effect,param,value)??{effect,param:param||null,value};
// Bir ekipmanın temel nitelikleri ve alt özellikleri. subs: [{id, refine}]. Alt özellik değeri (arıtma+1) ile çarpılır; savaş etkileri yetenektir, düzeyi arıtma+1'dir.
export function equipmentBonuses(item,{strengthen=0,mastery=100,subs=[]}={},effects={}){
 const bonuses=item.attributes.length?equipmentAttributes(item,strengthen,mastery).map(a=>bonus(a.effect,a.param,a.value)):[],battle=[];for(const {id,refine=0} of subs){const e=effects[id];if(!e)throw Error('Alt özellik '+id);for(const t of e.effects)bonuses.push(bonus(t[0],t[1],refinedEffect(t[2],refine)));for(const skill of e.battle_effects)battle.push({skill,level:refine+1,sub:id})}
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
