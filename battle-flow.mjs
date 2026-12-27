// Özgün savaş AKIŞI: hazırlık → ön tur → en çok 10 tur; sıra, hedef seçimi, durum etkileri ve tetiklenme anları.
// HASAR BURADA HESAPLANMAZ. resolve({…}) işlevini çağıran verir (battle-formula.mjs); verilmezse kimse asker kaybetmez ve sonuç "belirsiz" olur.
// Çıktı, oyunun kendi rapor biçimindedir: parseReport, actionOrder ve renderReport doğrudan okur.
// Kanıt: tb_cfg_skill(_detail), skill_effect, client_report_normal_keyword cümleleri, guide_text 1047, yetenek 290001/290002 metinleri. Kanıtı olmayan seçimler ASSUMPTIONS listesindedir.
import {effectKind,detailValue,detailChance,activeRounds,ROUNDS} from './combat-bonuses.mjs';
import {MODIFIERS} from './battle-report.mjs';
export const ASSUMPTIONS=Object.freeze({
 tie:'Hızı eşit birliklerde sıra konum numarasına göredir; oyunda bilinmiyor (ties listesinde bildirilir)',
 speed:'Sıra ve yetenek hesabında nitelik = (taban + düz ek) × (1 + yüzde); birleştirme sırası bilinmiyor',
 order:'Sıra her turun başında kurulur; tur içinde değişen hız sonraki tura yansır',
 duration:'"n tur" süren etki, taşıyanın sonraki n eyleminin sonunda biter; kendi eyleminde aldığı etki o eylemden sayılmaz',
 continuous:'Sürekli hasar, taşıyanın eylemi başlarken işler',
 range:'Yakın dövüş, karşıda yakın dövüş birliği yaşadıkça menzilliye ulaşamaz',
 madness:'Delilikte hedef, yaşayan bütün öteki birliklerden rastgele seçilir',
 phase:'Bir eylemde önce hazır aktif yetenek, sonra normal saldırı gelir',
 stacking:'Aynı kaynak ve yetenekten gelen aynı etki yenilenir; farklı kaynaklar birlikte durur'});
export const STATUS=Object.freeze({stun:301,silence:302,madness:303,disarm:304,inspired:311,demoralize:312,cure:313,avoid:314,pursuit:315,twice:316,first:317,noStun:318,noSilence:319,noMadness:320,counter:332,protect:333,taunt:334,noHeal:335});
const S=STATUS,IMMUNE={[S.stun]:S.noStun,[S.silence]:S.noSilence,[S.madness]:S.noMadness},MELEE=290001,RANGED=290002,LIMIT=20000;
// effectKind → rapordaki değiştirici olayı.
const SCOPES={special:'specialArmy',higherTier:'opponent'},modifierEvent=k=>{const what=k.kind==='iyileşme değiştirici'?k.side+' iyileşme':k.scope==='statusWhen'?'etki altındayken alınan hasar':k.side+' '+(k.scope==='effect'?'etki':'hasar'),scope=k.kind==='iyileşme değiştirici'?null:k.scope==='statusWhen'?'effect':SCOPES[k.scope]??k.scope;return Number(Object.keys(MODIFIERS).find(i=>MODIFIERS[i].what===what&&MODIFIERS[i].scope===scope&&MODIFIERS[i].sign===k.sign))||null};
export function seeded(seed){let s=seed>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
// Taraf: {commander:{id,level,attackType,attributes:{3,4,7},flat?,percent?}, troops:[{troop,soldiers,level?,attributes?,flat?,percent?}], skills:[{owner:0-3, skill, level}]}. owner 0 komutan, 1-3 birlik.
// tables: {skill, skill_detail}. random: 0-1 veren işlev (seeded). land: 1 boş arazi (tablodaki tek savaş koşulu). resolve: ({kind,source,target,skill,detail,effect,value,round})=>({amount,lost}) ya da null.
export function runBattle({attacker,defender,tables,random,resolve=null,rounds=ROUNDS,land=0}){
 if(typeof random!=='function')throw Error('Rastgelelik kaynağı gerekli');
 const r2=v=>Math.round(v*100)/100,events=[],units=[],ties=[],unsupported=new Map(),details=new Map();let round=0,resolved=true,acting=null;
 const ev=(id,...data)=>{if(events.length>=LIMIT)throw Error('Savaş olay sınırı');events.push({id,data})},pick=a=>a[Math.min(a.length-1,Math.floor(random()*a.length))],hit=chance=>chance>=100||random()*100<chance,miss=k=>unsupported.set(k,(unsupported.get(k)||0)+1);
 const add=(side,base,def)=>{
  if(!def?.troops?.length||def.troops.length>3)throw Error('1–3 birlik gerekli');const c=def.commander;if(!c)throw Error('Komutan gerekli');
  const make=(pos,o)=>{const u={pos,side,listeners:[],status:[],mods:[],flat:{},percent:{},replace:null,skills:[],out:false,...o};units.push(u);return u},own={};
  own[0]=make(side?7:0,{hero:c.id,level:c.level??1,attack:c.attackType??1,attributes:{...c.attributes},flat:{...c.flat},percent:{...c.percent},soldiers:null});
  def.troops.forEach((t,i)=>{if(!t.troop||!Number.isSafeInteger(t.soldiers)||t.soldiers<1)throw Error('Birlik');own[i+1]=make(base+i,{troop:t.troop,level:t.level??1,attack:t.troop.attack_type,attributes:{1:t.troop.damage_base/100,5:t.troop.defense_base/100,6:t.troop.resistance_base/100,7:t.troop.speed_base/100,9:t.troop.hp,...t.attributes},flat:{...t.flat},percent:{...t.percent},soldiers:t.soldiers})});
  for(const s of def.skills||[]){const row=tables.skill[s.skill];if(!own[s.owner]||!row||!Number.isInteger(s.level)||s.level<1||s.level>row.max_level)throw Error('Yetenek '+s.skill);own[s.owner].skills.push({id:Number(s.skill),level:s.level,row,rounds:row.skill_type===3?activeRounds(row,rounds):null})}
 };
 add(0,1,attacker);add(1,4,defender);
 const byPos=p=>units.find(u=>u.pos===p),alive=u=>!u.out,foes=u=>units.filter(x=>x.side!==u.side&&x.troop&&alive(x)),friends=u=>units.filter(x=>x.side===u.side&&x.troop&&alive(x)),chief=side=>units.find(u=>u.side===side&&!u.troop);
 const detailsOf=id=>{if(!details.has(id))details.set(id,Object.values(tables.skill_detail).filter(d=>Math.floor(d.detail_id/100)===id).sort((a,b)=>a.detail_id-b.detail_id));return details.get(id)};
 const has=(u,id)=>u.status.find(s=>s.id===id),speed=u=>((u.attributes[7]||0)+(u.flat[7]||0))*(1+(u.percent[7]||0)/100),over=()=>[0,1].some(side=>!units.some(u=>u.side===side&&u.troop&&alive(u)));
 const matches=(d,u)=>(!d.target_race_id||u.troop?.race_id===d.target_race_id)&&(!d.target_base_type||u.troop?.base_type===d.target_base_type);
 // Hedefler: target_type kümeyi, target_* süzgeci, select_type sırayı, target_max sayıyı verir.
 function targets(d,u,ctx={}){
  let pool;switch(d.target_type){case 0:return [u];case 1:case 2:pool=foes(u);break;case 3:pool=[chief(1-u.side)];break;case 4:pool=friends(u);break;case 5:case 8:case 9:pool=friends(u);break;case 6:pool=[chief(u.side)];break;case 7:return ctx.other&&alive(ctx.other)?[ctx.other]:[];default:miss('hedef '+d.target_type);return []}
  // Tür 4 satırlarının 152'sinde de sınır 3'tür ve metin "bütün dostlar" der: sınır birlikleri sayar, komutan ayrıca eklenir.
  const lead=d.target_type===4&&!d.target_race_id&&!d.target_base_type?[chief(u.side)]:[];pool=pool.filter(x=>x&&matches(d,x));const many=[1,4,8].includes(d.target_type)?Math.max(d.target_max,1):Math.max(1,d.target_max);
  const value=x=>(x.attributes[d.select_param]||0)+(x.flat[d.select_param]||0);let first=null;
  switch(d.select_type){case 0:break;case 5:pool=[...pool].sort((a,b)=>value(b)-value(a)||a.pos-b.pos);return pool.slice(0,many);case 6:pool=[...pool].sort((a,b)=>value(a)-value(b)||a.pos-b.pos);return pool.slice(0,many);case 7:first=x=>x.attack===1;break;case 8:first=x=>x.attack===2;break;case 9:pool=pool.filter(x=>x.attack===1);break;case 10:pool=pool.filter(x=>x.attack===2);break;case 11:pool=pool.filter(x=>x.troop?.troop_id===d.select_param);break;default:miss('seçim '+d.select_type)}
  const out=[];let left=[...pool];while(left.length&&out.length<many){const g=first?left.filter(first):left,x=pick(g.length?g:left);out.push(x);left=left.filter(y=>y!==x)}return [...out,...lead];
 }
 function harm(kind,source,target,skill,detail,effect,value){
  if(!target.troop||!alive(target))return;
  const r=resolve?.({kind,source:snapshot(source),target:snapshot(target),army:friends(source).map(snapshot),skill,detail,effect,value,round});if(!r){resolved=false;return}
  if(![r.amount,r.lost].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('resolve tam sayı {amount, lost} vermeli');const lost=Math.min(r.lost,target.soldiers);target.soldiers-=lost;
  if(skill)ev(45,source.pos,skill,target.pos,r.amount,effect,lost,target.soldiers);else ev(kind==='karşı'?113:112,target.pos,r.amount,effect,lost,target.soldiers);
  if(!target.soldiers){target.out=true;ev(114,target.pos)}
 }
 const snapshot=u=>({position:u.pos,troop:u.troop?.troop_id??null,hero:u.hero??null,soldiers:u.soldiers,attributes:{...u.attributes},flat:{...u.flat},percent:{...u.percent},modifiers:u.mods.map(m=>({...m})),status:u.status.map(s=>s.id)});
 // Etkinin birliğe işlenmesi. depth: tetiklenen etkilerin birbirini sonsuza dek çağırmasını önler.
 function apply(d,u,t,s,ctx,depth){
  const k=effectKind(d.effect_id),e=d.effect_id,property=((u.attributes[d.attribute_type]||0)+(u.flat[d.attribute_type]||0))*(1+(u.percent[d.attribute_type]||0)/100),value=detailValue(d,{level:s.level,max:s.row.max_level,property}),turns=d.available_round,forever=turns>=rounds,life={skill:s.id,source:u.pos,left:forever?Infinity:Math.max(1,turns),hits:d.available_hit||Infinity,born:acting===t};
  if(k.kind==='hasar'){
   if(k.overTime){t.status=t.status.filter(x=>!(x.id===e&&x.source===u.pos&&x.skill===s.id));t.status.push({id:e,...life,detail:d,row:s.row,level:s.level,value});return ev(67,u.pos,s.id,t.pos,e)}
   if(depth<3){fire(19,u,{other:t,effect:e},depth);fire(20,t,{other:u,effect:e},depth)}if(dodge(t,u))return;harm('yetenek',u,t,s.id,d,e,value);if(depth<3){fire(21,u,{other:t,effect:e},depth);if(alive(t))fire(22,t,{other:u,effect:e},depth)}return;
  }
  if(k.kind==='iyileşme'){if(has(t,S.noHeal))return ev(223,u.pos,s.id,t.pos);const r=t.troop&&alive(t)&&resolve?.({kind:'iyileşme',source:snapshot(u),target:snapshot(t),army:friends(u).map(snapshot),skill:s.id,detail:d,effect:e,value,round});if(!r){if(t.troop)resolved=false;return}const back=r.lost;if(![r.amount,back].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('resolve tam sayı vermeli');t.soldiers+=back;return ev(46,u.pos,s.id,t.pos,r.amount,back,t.soldiers)}
  if(k.kind==='nitelik'){const bag=k.percent?t.percent:t.flat,v=k.sign*value,a=d.effect_param;const old=t.mods.findIndex(m=>m.source===u.pos&&m.skill===s.id&&m.detail===d.detail_id);if(old>=0){const m=t.mods[old];m.bag[m.attribute]-=m.value;t.mods.splice(old,1)}const total=()=>((t.attributes[a]||0)+(t.flat[a]||0))*(1+(t.percent[a]||0)/100),before=total();bag[a]=(bag[a]||0)+v;t.mods.push({...life,detail:d.detail_id,effect:e,param:a,attribute:a,value:v,percent:k.percent,bag});return ev(k.sign>0?(k.percent?38:37):(k.percent?42:41),u.pos,s.id,t.pos,a,r2(value),...(k.percent?[r2(Math.abs(total()-before))]:[]),r2(total()))}
  if(k.kind==='hasar değiştirici'||k.kind==='iyileşme değiştirici'){t.mods=t.mods.filter(m=>!(m.source===u.pos&&m.skill===s.id&&m.detail===d.detail_id));t.mods.push({...life,detail:d.detail_id,effect:e,param:d.effect_param,value:k.sign*value,side:k.side,scope:k.scope});const id=modifierEvent(k);return id?ev(id,u.pos,s.id,t.pos,d.effect_param||0,Math.round(value*100)/100):ev(20,t.pos,s.id)}
  if(k.kind==='alt yetenek'){const id=d.constant_param,row=tables.skill[id];if(!row||depth>=5)return miss(row?'iç içe alt yetenek':'alt yetenek '+id);return cast(u,{id,level:Math.min(s.level,row.max_level),row},{...ctx,only:t},depth+1)}
  if(k.kind==='normal saldırıyı değiştirir'){t.replace=d.constant_param;return ev(20,t.pos,s.id)}
  if(k.kind==='nitelik yok sayma'){t.mods.push({...life,detail:d.detail_id,effect:e,param:d.effect_param,value,ignore:true});return ev(29,u.pos,s.id,t.pos,Math.round(value*100)/100,d.effect_param)}
  if(k.kind==='durum'){
   const id=e>=500?e-200:e>=400?e-100:e;
   if(id===S.demoralize){const b=t.status.filter(x=>x.good);if(!b.length)return ev(74,t.pos);for(const x of b)ev(71,u.pos,s.id,t.pos,x.id);t.status=t.status.filter(x=>!x.good);return}
   if(id===S.cure){const b=t.status.filter(x=>!x.good);if(!b.length)return ev(78,t.pos);for(const x of b)ev(75,u.pos,s.id,t.pos,x.id);t.status=t.status.filter(x=>x.good);return}
   if(IMMUNE[id]&&(has(t,S.inspired)||has(t,IMMUNE[id])))return has(t,S.inspired)?ev(103,t.pos):ev(109,t.pos,id,id);
   const good=![S.stun,S.silence,S.madness,S.disarm,S.noHeal].includes(id),old=t.status.find(x=>x.id===id&&x.source===u.pos&&x.skill===s.id);if(old){Object.assign(old,life);return ev(32,t.pos,id)}t.status.push({id,good,...life});return ev(67,u.pos,s.id,t.pos,id);
  }
  miss('etki '+e);
 }
 // Kaçınma: "Pursuit" yoksa bütün hasarı bir kez siler (hits).
 function dodge(t,by){const a=has(t,S.avoid);if(!a)return false;if(has(by,S.pursuit)){ev(105,by.pos);return false}ev(104,t.pos);if(--a.hits<=0)t.status=t.status.filter(x=>x!==a);return true}
 // Koşullu etkiler, hedefin üzerinde bekler (rapor 25/26: "…{X} olunca {E} kazanacak/uğrayacak").
 function fire(pos,u,ctx={},depth=0){for(const l of [...u.listeners]){if(l.pos!==pos||round&&(round<l.from||round>l.to)||l.param&&ctx.effect!==l.param||l.hits<=0||over())continue;if(!hit(detailChance(l.d,{level:l.s.level,max:l.s.row.max_level})))continue;l.hits--;ev(24,u.pos,l.owner.pos,l.s.id);for(const t of l.d.target_type===7?targets(l.d,u,ctx):[u])if(alive(t)||!t.troop)apply(l.d,l.owner,t,l.s,ctx,depth+1)}}
 function cast(u,s,ctx={},depth=0){
  let used=false;for(const d of detailsOf(s.id)){if(over())break;const need=/^1,(\d+);?$/.exec(d.condition||'');if(d.condition&&!need)miss('koşul '+d.condition);if(d.condition&&Number(need?.[1])!==land)continue; // "boş arazide" koşulu: 1,<arazi>
   const list=ctx.only&&d.target_type!==0&&d.target_type!==7?(matches(d,ctx.only)?[ctx.only]:[]):targets(d,u,ctx);if(!list.length)continue;
   if(d.calc_pos||d.delay_round){const pos=d.calc_pos||7;for(const t of d.target_type===7?[u]:list){t.listeners=t.listeners.filter(l=>!(l.d===d&&l.owner===u));const from=Math.max(round,1)+d.delay_round,k=effectKind(d.effect_id);t.listeners.push({d,s,owner:u,pos,param:d.calc_param,from,to:d.available_round?from+d.available_round-1:d.calc_pos?rounds:from,hits:d.calc_pos?d.available_hit||Infinity:1});ev(k.sign===-1||[301,302,303,304,335].includes(d.effect_id)||k.kind==='hasar'?26:25,t.pos,d.effect_id,d.calc_param?pos*100000+d.calc_param:pos)}used=true;continue}
   for(const t of list)if(hit(detailChance(d,{level:s.level,max:s.row.max_level}))){used=true;apply(d,u,t,s,ctx,depth)}}
  return used;
 }
 const reach=(u,t)=>u.attack===2||t.attack===1||!foes(u).some(x=>x.attack===1);
 // Normal saldırı: 290001 yakın dövüşe öncelik verir, 290002 rastgele seçer; 603 etkisi birinin yerine ötekini koyar.
 function strike(u){
  const skill=u.replace??(u.attack===2?RANGED:MELEE),rows=detailsOf(skill);if(!rows.length)throw Error('Normal saldırı satırı '+skill);let t;
  if(has(u,S.madness)){const all=units.filter(x=>x!==u&&x.troop&&alive(x));if(!all.length)return;ev(100,u.pos);t=pick(all)}
  else{const bait=foes(u).filter(x=>has(x,S.taunt));if(bait.length){t=pick(bait);ev(102,u.pos,t.pos)}else t=targets(rows[0],u)[0];if(!t)return;
   const guard=friends(t).find(x=>x!==t&&t.status.some(s=>s.id===S.protect&&s.source===x.pos));if(guard){ev(101,t.pos,guard.pos);t=guard}}
  ev(110,u.pos);fire(17,u,{other:t});if(alive(t))fire(18,t,{other:u});if(!alive(u)||!alive(t))return;
  if(!dodge(t,u)){fire(19,u,{other:t,effect:1});fire(20,t,{other:u,effect:1});harm('normal',u,t,null,rows[0],1,100);fire(21,u,{other:t,effect:1});if(alive(t))fire(22,t,{other:u,effect:1})}
  const c=alive(t)&&u.troop&&has(t,S.counter);if(c&&!has(t,S.stun)){if(reach(t,u)){ev(107,t.pos);ev(111,t.pos);if(!dodge(u,t))harm('karşı',t,u,null,null,1,null)}else ev(115,t.pos,u.pos)}
  if(alive(u))for(const s of u.skills)if(s.row.skill_type===4&&!over()){const d=detailsOf(s.id)[0];if(d&&hit(detailChance(d,{level:s.level,max:s.row.max_level}))){ev(23,u.pos,s.id);cast(u,s,{other:t})}}
 }
 function end(u){const spent=x=>x.born?(x.born=false):--x.left<=0;for(const s of u.status)if(spent(s))ev(36,u.pos,s.id);u.status=u.status.filter(s=>s.left>0);for(const m of u.mods)if(spent(m)){if(m.bag)m.bag[m.attribute]-=m.value;ev(91,u.pos,m.source,m.skill)}u.mods=u.mods.filter(m=>m.left>0)}
 function act(u){
  acting=u;
  ev(10,u.pos);fire(9,u);
  for(const s of u.status.filter(s=>s.id>=6&&s.id<=9)){if(!alive(u))break;const from=byPos(s.source);if(!dodge(u,from))harm('sürekli',from,u,s.skill,s.detail,s.id,s.value)}
  if((!u.troop||alive(u))&&!over()){
   if(has(u,S.stun))ev(95,u.pos);else{
    const ready=u.skills.filter(s=>s.rounds?.includes(round));if(ready.length&&has(u,S.silence))ev(96,u.pos);else for(const s of ready){if(over())break;ev(21,u.pos,s.id);fire(13,u);if(!cast(u,s))ev(116,u.pos,s.id);fire(14,u)}
    if(has(u,S.disarm))ev(119,u.pos);else for(let n=has(u,S.twice)?2:1,i=0;i<n&&!over()&&(!u.troop||alive(u));i++){if(i)ev(106,u.pos);strike(u)}
   }}
  end(u);acting=null;ev(11,u.pos);
 }
 ev(1);for(const u of units){ev(14,u.pos,u.troop?.troop_id??u.hero);ev(205,u.pos,u.level);if(u.troop){ev(415,u.pos,u.soldiers);ev(416,u.pos,u.troop.hp)}if(u.skills.length)ev(206,u.pos,...u.skills.flatMap(s=>[s.id,s.level,s.row.cd]))}
 ev(2);ev(3);ev(4);
 const order=()=>{const live=units.filter(u=>!u.troop||alive(u)).sort((a,b)=>(has(b,S.first)?1:0)-(has(a,S.first)?1:0)||speed(b)-speed(a)||a.pos-b.pos);for(let i=1;i<live.length;i++)if(speed(live[i])===speed(live[i-1])&&!has(live[i],S.first)===!has(live[i-1],S.first))ties.push({round,positions:[live[i-1].pos,live[i].pos]});return live};
 for(const u of order()){ev(5,u.pos);for(const s of u.skills)if([1,2,5,6].includes(s.row.skill_type)){ev(18,u.pos,s.id);cast(u,s)}ev(6,u.pos)}
 ev(7);ev(8);
 while(round<rounds&&!over()){round++;ev(9,round);for(const u of units)if(!u.troop||alive(u))fire(7,u);for(const u of order()){if(over())break;if(!u.troop||alive(u))act(u)}ev(12,round)}
 for(const u of units)if(!u.troop||alive(u))fire(8,u);ev(13);
 const left=[0,1].map(side=>units.filter(u=>u.side===side&&u.troop).reduce((n,u)=>n+u.soldiers,0)),outcome=!resolved?null:!left[0]&&!left[1]?123:!left[1]?117:!left[0]?122:118;if(outcome)ev(outcome);
 return {text:events.map(e=>e.id.toString(36).padStart(2,'0')+e.data.join(',')).join('#'),events,rounds:round,outcome,remaining:Object.fromEntries(units.filter(u=>u.troop).map(u=>[u.pos,u.soldiers])),resolved,ties,unsupported:Object.fromEntries(unsupported),assumptions:ASSUMPTIONS};
}
