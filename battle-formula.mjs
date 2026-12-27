// Savaş hasarı. Formülün biçimi oyuncu topluluğunun tablosundan gelir; burada ÖZGÜN savaş raporlarındaki vuruşlarla yeniden sınanmıştır (fixtures/battle-hits.json).
// Sunucu kodu elimizde yoktur: istemci savaş hesaplamaz, sonucu oynatır. Raporlar 2022–2023 tarihlidir; 2.0.161 sunucusunun aynı formülü kullandığı kanıtlanmadı.
// Yetenek oranları uydurma değildir: rapordan çıkan 2,4 / 2,8 / 2,1 / 0,3 / 3,0 / 0,9 oranlarının hepsi 2.0.161 tablosunda aynen vardır (tools/audit-battle-formula.mjs).
//   kesin    komutan fiziksel (63 vuruş), odak (4), iyileştirme (5): tek katsayıyla en çok %0,3 sapma, çoğunda %0,05'in altında
//   yaklaşık birliklerin normal saldırısı: ortalama %5; saldırı değeri en az–en çok arasında çekilir, sabit 0,92–1,10 aralığındadır
//   bilinmiyor sürekli hasar, birlik yeteneği, karşı saldırı: null döner, savaş "çözülmedi" kalır
import {effectKind} from './combat-bonuses.mjs';
import {troopStats} from './game-rules.mjs';
export const CERTAINTY=Object.freeze({commanderPhysical:'kesin',commanderFocus:'kesin',healing:'kesin',troopNormal:'yaklaşık'});
const finite=(...v)=>{if(!v.every(Number.isFinite))throw Error('Hasar girdisi')};
// Komuta puanı = asker / (command_cost/100); küçük birlikte 100, şövalyede 50 asker bir puandır.
export const commandPoints=(soldiers,troop)=>{finite(soldiers,troop.command_cost);if(soldiers<0||troop.command_cost<=0)throw Error('Komuta');return soldiers/(troop.command_cost/100)};
export const armyFactor=command=>{finite(command);if(command<0)throw Error('Komuta');return 25*command/(75+command)};
// Bütün yüzdeler toplanır; savunma da aynı toplama girer. Taban 0,10'dur.
export const defenseShare=defense=>{finite(defense);const d=Math.max(0,defense);return d?-.9*d/(120+d):0};
export const damageCoefficient=({sum=0,defense=null}={})=>{finite(sum);return Math.max(.1,1+sum+(defense===null?0:defenseShare(defense)))};
export function commanderPhysical({might,command,rate=1,coefficient=1,normal=false}){finite(might,command,rate,coefficient);return coefficient*rate*might*((normal?4:2)+armyFactor(command))}
export function commanderFocus({focus,command,rate=1,coefficient=1}){finite(focus,command,rate,coefficient);return coefficient*(2*focus+rate*100*armyFactor(command))}
export function healing({command,rate=1,coefficient=1}){finite(command,rate,coefficient);return coefficient*rate*300*armyFactor(command)}
// Yaklaşık. command, vuran birliğin KENDİ komutasıdır, ordunun değil.
export function troopNormal({attack,command,perCommand=100,coefficient=1,scale=1}){finite(attack,command,perCommand,coefficient,scale);return scale*coefficient*attack*perCommand*command*(50/3)/(75+command)}
const attribute=(u,id)=>((u.attributes[id]||0)+(u.flat[id]||0))*(1+(u.percent[id]||0)/100);
// runBattle için resolve. Can havuzu birlik başına tutulur: 1.274 hasar art arda 25 ve 24 asker düşürür (özgün raporda olduğu gibi).
export function createDamageResolver({troops,skills={},random,troopScale=1}){
 if(typeof random!=='function'||!troops)throw Error('Birlik tablosu ve rastgelelik gerekli');const pool=new Map(),skipped=new Map(),log=[];
 const skip=k=>{skipped.set(k,(skipped.get(k)||0)+1);return null},row=id=>{const t=troops[id];if(!t)throw Error('Birlik '+id);return t};
 // Kapsamı bilinen değiştiriciler toplanır; ötekiler sayılır ve bildirilir, tahmin edilmez.
 const modifiers=(u,side,kind,effect,type)=>u.modifiers.reduce((sum,m)=>{const k=effectKind(m.effect);if(k.kind!==kind||k.side!==side)return sum;if(m.scope===null||m.scope===undefined||m.scope==='effect'&&(!m.param||m.param===effect)||m.scope==='skillType'&&m.param===type)return sum+m.value/100;if(!['effect','skillType'].includes(m.scope))skip('kapsam '+m.scope);return sum},0);
 function resolve({kind,source,target,army,skill,effect,value}){
  const t=target.troop===null?null:row(target.troop);if(!t)return null;const heal=kind==='iyileşme',hero=source.troop===null,type=kind==='normal'?0:skills[skill]?.skill_type,command=(army||[]).reduce((n,u)=>n+commandPoints(u.soldiers,row(u.troop)),0);
  const change=heal?'iyileşme değiştirici':'hasar değiştirici',sum=modifiers(source,'verilen',change,effect,type)+modifiers(target,'alınan',change,effect,type);let amount,certainty;
  if(heal){if(!hero)return skip('birlik iyileştirmesi');amount=healing({command,rate:value/100,coefficient:Math.max(0,1+sum)});certainty=CERTAINTY.healing}
  else if(kind==='sürekli')return skip('sürekli hasar');
  else if(kind==='karşı')return skip('karşı saldırı');
  else if(hero){
   if(effect===1){amount=commanderPhysical({might:attribute(source,3),command,rate:kind==='normal'?1:value/100,coefficient:damageCoefficient({sum,defense:attribute(target,5)}),normal:kind==='normal'});certainty=CERTAINTY.commanderPhysical}
   else{amount=commanderFocus({focus:attribute(source,4),command,rate:value/100,coefficient:damageCoefficient({sum})});certainty=CERTAINTY.commanderFocus}
  }else{
   if(kind==='yetenek'||effect!==1)return skip('birlik yeteneği');const s=row(source.troop),v=troopStats(s),shift=attribute(source,1)-s.damage_base/100;
   amount=troopNormal({attack:v.damageMin+random()*(v.damageMax-v.damageMin)+shift,command:commandPoints(source.soldiers,s),perCommand:s.command_cost/100,coefficient:damageCoefficient({sum,defense:attribute(target,5)}),scale:troopScale});certainty=CERTAINTY.troopNormal;
  }
  amount=Math.max(0,Math.round(amount));const hp=attribute(target,9),known=pool.get(target.position),now=known&&Math.ceil(known.left/hp-1e-9)===target.soldiers?known:{start:target.soldiers,left:target.soldiers*hp},before=target.soldiers;known||pool.set(target.position,now);if(known&&known!==now)pool.set(target.position,{...now,start:known.start});const p=pool.get(target.position);
  if(heal){p.left=Math.min(p.start*hp,p.left+amount);const back=Math.max(0,Math.ceil(p.left/hp-1e-9)-before);log.push({kind,certainty,amount,lost:-back});return {amount,lost:back}}
  p.left=Math.max(0,p.left-amount);const lost=before-Math.ceil(p.left/hp-1e-9);log.push({kind,certainty,amount,lost});return {amount,lost};
 }
 resolve.report=()=>({skipped:Object.fromEntries(skipped),byCertainty:log.reduce((o,h)=>(o[h.certainty]=(o[h.certainty]||0)+1,o),{}),hits:log.length});return resolve;
}
