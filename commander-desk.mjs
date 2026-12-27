// Komutan ekranının durumu: puan dağıtma, sıfırlama, ekipman, birlik yetenekleri ve savaşa hazır taraf. DOM yoktur.
// Her işlem {ok:true,…} ya da {ok:false,reason} döner; reddedilen işlem durumu değiştirmez. Hesaplar combat-bonuses.mjs içindedir.
// Kanıt: HeroSkillRevertUI (bütün puanlar geri döner, SKILL_RESET_COST), Troop.getSkillCurrentLevel / getSkillUpgradeResCount, HeroEquipmentViewUI._canEquip.
import {commanderLoadout,skillGroups,skillCap,skillPointAudit,canEquip,commanderSkillBonuses,EQUIP_ANY,RELIC_SLOT,MAX_TROOPS} from './combat-bonuses.mjs';
import {attributeShown,commandAtLevel,commandCost,respectLevel,respectProgress,refineStep,LIMITS} from './game-rules.mjs';
export const DESK_VERSION=1,SKILL_RESET_COST=20,SLOTS=Object.freeze([1,2,3,4]);
// LEADERSHIP_SKILL_STRENGTH / MIND / SPEED: her komutanın güç, odak ve hızını birliklerine yansıtan üç doğal yetenek.
export const LEADERSHIP=Object.freeze([290997,290998,290999]);
const no=(reason,more={})=>({ok:false,reason,...more}),nat=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max,copy=o=>JSON.parse(JSON.stringify(o)),obj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
export function createCommanderDesk({tables,heroid,level=1,respect,buff=0}){
 const {hero:heroes,pay_skill_points:points,equipment,equipment_rarity:rarities,multiple_effect:effects,troop,skill}=tables,hero=heroes[heroid];
 if(!hero?.is_release||!hero.require_influence_level)throw Error('Komutan yayınlanmamış '+heroid);
 const groups=skillGroups(hero.skill);let s={version:DESK_VERSION,heroid:hero.heroid,level,respect:respect??hero.respect,buff,learned:{},equipment:{},troopSkills:{}};
 const worn=d=>Object.values(d.equipment).map(e=>({...e,item:equipment[e.item],rarity:rarities[equipment[e.item]?.rarity],sub:e.sub||undefined}));
 const load=(d,troops=[])=>commanderLoadout({hero,points,level:d.level,respect:d.respect,buff:d.buff,learned:d.learned,equipment:worn(d),troops},effects);
 // Aday durum bütün kurallardan geçerse yerine konur.
 const commit=(d,more={})=>{const r=load(d);if(r.errors.length)return no(r.errors.join('; '),{errors:r.errors});s=d;return {ok:true,...more}};
 const rank=()=>respectLevel(hero,points,s.respect),equipAny=()=>commanderSkillBonuses(groups,s.learned,effects).bonuses.some(b=>b.effect===EQUIP_ANY);
 const first=load(s);if(first.errors.length)throw Error(first.errors.join('; '));
 const setLevel=v=>commit({...s,level:v}),setRespect=v=>commit({...s,respect:v});
 function learnOption(id){
  const g=groups.find(g=>g.includes(Number(id)));if(!g)return no('yetenek bu komutanda yok');const now=s.learned[id]||0,cap=skillCap(g.indexOf(Number(id)));if(now>=cap)return no('en yüksek seviye',{level:now,cap});
  const a=skillPointAudit(groups,{...s.learned,[id]:now+1},{level:s.level,respect:rank(),buff:s.buff});return a.errors.length?no(a.errors.join('; '),{level:now,cap}):{ok:true,level:now,cap};
 }
 const learn=id=>{const o=learnOption(id);return o.ok?commit({...s,learned:{...s.learned,[id]:o.level+1}},{level:o.level+1}):o};
 // Oyunda tek puan geri alınmaz; sıfırlama harcanan bütün puanları döndürür ve SKILL_RESET_COST mücevher tutar; mücevheri düşmek çağıranın işidir.
 function reset(){const spent=Object.values(s.learned).reduce((a,b)=>a+b,0);if(!spent)return no('harcanmış puan yok');return {...commit({...s,learned:{}},{points:spent,cost:SKILL_RESET_COST})}}
 function slotOptions(position){
  const any=equipAny(),r=rank();return Object.values(equipment).filter(i=>i.position===position&&(!i.limited_hero||i.limited_hero===hero.heroid)).map(i=>canEquip(hero,i,{respect:r,equipAny:any})?{ok:true,item:i.equipment_id,rarity:i.rarity}:no(position===RELIC_SLOT&&r<1?'yuva R1 ile açılır':'ırk uygun değil',{item:i.equipment_id,rarity:i.rarity}));
 }
 function equip(id,{strengthen=0,refine=0,mastery=100,sub=0}={}){const i=equipment[id];if(!i)return no('ekipman yok');if(i.special_effect.length&&!sub)return no('alt özellik seçilmedi',{choices:i.special_effect.map(([x])=>x)});return commit({...s,equipment:{...s.equipment,[i.position]:{item:i.equipment_id,strengthen,refine,mastery,sub}}})}
 function unequip(position){if(!s.equipment[position])return no('yuva boş');const equipmentLeft={...s.equipment};delete equipmentLeft[position];return commit({...s,equipment:equipmentLeft})}
 // Birlik yetenekleri 1. seviyeden başlar.
 const troopSkillLevel=(t,id)=>s.troopSkills[t]?.[id]??1;
 function setTroopSkill(t,id,lv){const row=troop[t];if(!row?.troop_skill.includes(Number(id)))return no('birlikte bu yetenek yok');if(!nat(lv,skill[id].max_level)||lv<1)return no('seviye 1–'+skill[id].max_level);s={...s,troopSkills:{...s.troopSkills,[t]:{...s.troopSkills[t],[id]:lv}}};return {ok:true}}
 const base=()=>({3:attributeShown(hero.strength_base,hero.strength_grow,s.level),4:attributeShown(hero.mind_base,hero.mind_grow,s.level),7:attributeShown(hero.speed_base,hero.speed_grow,s.level)});
 function view(troopIds=[]){
  const r=rank(),audit=skillPointAudit(groups,s.learned,{level:s.level,respect:r,buff:s.buff}),rows=troopIds.map(id=>troop[id]),loadout=load(s,rows),p=respectProgress(hero,points,s.respect);
  return {hero:hero.heroid,level:s.level,respect:{amount:s.respect,rank:r,next:p?.next??null,missing:p?.missing??0},command:commandAtLevel(hero,s.level),attributes:base(),points:{total:audit.total,spent:audit.spent,left:audit.left},
   titles:groups.map((g,i)=>({index:i+1,spent:audit.used[i],skills:g.map((id,j)=>{const o=learnOption(id);return {id,title:j===0,level:s.learned[id]||0,cap:skillCap(j),canLearn:o.ok,reason:o.ok?null:o.reason}})})),
   slots:SLOTS.map(position=>{const e=s.equipment[position];return {position,locked:position===RELIC_SLOT&&r<1,item:e?{...e,refineCost:refineStep(rarities[equipment[e.item].rarity],e.refine)}:null}}),loadout};
 }
 // runBattle için hazır taraf. unapplied: niteliğe çevrilmeyen katkılar (savaşa sessizce atılmadan bildirilir).
 function battleSide(troops){
  const list=Object.entries(troops||{});if(!list.length||list.length>MAX_TROOPS)return no('1–'+MAX_TROOPS+' birlik gerekli');if(list.some(([id,n])=>!troop[id]||!nat(n)||!n))return no('asker sayısı');
  const need=list.reduce((n,[id,c])=>n+commandCost(c,troop[id]),0),l=load(s,list.map(([id])=>troop[id]));if(l.errors.length)return no(l.errors.join('; '));
  const b=base(),c=l.commander,bag=(o,k)=>Object.fromEntries(Object.entries(o).filter(([,a])=>a[k]).map(([id,a])=>[id,a[k]])),used=x=>x.owner==='komutan'&&[0,3,4,7,10].includes(x.attribute)||x.owner==='birlik'&&x.attribute!==undefined;
  return {ok:true,need,unapplied:l.bonuses.filter(x=>!used(x)&&x.id!==EQUIP_ANY).map(x=>({effect:x.id,value:x.raw})),equipmentBoost:l.equipmentBoost.percent,
   side:{commander:{id:hero.heroid,level:s.level,attackType:hero.attack_type,attributes:Object.fromEntries(Object.entries(b).map(([k,v])=>[k,v.base+v.add])),flat:{3:c.powerFlat,4:c.focusFlat,7:c.speedFlat},percent:{3:c.powerPercent,4:c.focusPercent,7:c.speedPercent}},
    troops:list.map(([id,soldiers],i)=>({troop:troop[id],soldiers,flat:bag(l.troops[i].attributes,'flat'),percent:bag(l.troops[i].attributes,'percent')})),
    skills:[...LEADERSHIP.map(k=>({owner:0,skill:k,level:1})),...l.battle.map(x=>({owner:0,skill:x.skill,level:x.level})),...list.flatMap(([id],i)=>troop[id].troop_skill.filter(k=>skill[k]).map(k=>({owner:i+1,skill:k,level:troopSkillLevel(id,k)})))]}};
 }
 // Kayıt bütünüyle denetlenir; bozuksa eldeki durum değişmez.
 function restore(d){
  const good=obj(d)&&d.version===DESK_VERSION&&d.heroid===hero.heroid&&nat(d.level,LIMITS.heroLevel)&&nat(d.respect)&&nat(d.buff)&&obj(d.learned)&&obj(d.equipment)&&obj(d.troopSkills)
   &&Object.entries(d.equipment).every(([p,e])=>obj(e)&&equipment[e.item]?.position===Number(p)&&(!equipment[e.item].special_effect.length||equipment[e.item].special_effect.some(([x])=>x===e.sub)))
   &&Object.entries(d.troopSkills).every(([t,o])=>troop[t]&&obj(o)&&Object.entries(o).every(([k,lv])=>troop[t].troop_skill.includes(Number(k))&&nat(lv,skill[k].max_level)&&lv>0));
  if(!good||load(d).errors.length)return false;s=copy(d);return true;
 }
 return {view,setLevel,setRespect,learnOption,learn,reset,slotOptions,equip,unequip,setTroopSkill,troopSkillLevel,battleSide,snapshot:()=>copy(s),restore};
}
