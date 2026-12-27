import {inspectConquest} from './map-campaign-report.mjs';
import {income,dispatch,deliver,occupy,validateExtra,fieldTile} from './map-campaign-land.mjs';
import {createRealm} from './realm.mjs';
import {resolveBattle,CLASSES} from './battle-prototype.mjs';
export const tableNames=['build','build_level','faction','troop','hero'];
export async function readCampaignTables(request,language='tr',names=tableNames){
 const read=async path=>{
  const response=await request('/contents/'+path,{headers:{Accept:'application/vnd.github.raw+json'}});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
 };
 const index=(await read('catalog/tables/summary.json')).tables;
 const get=async module=>{
  const t=index.find(x=>x.module===module);
  if(!t||!/^catalog\/tables\/table-[a-f0-9]{8}\.json$/.test(t.path))throw Error('Tablo bulunamadı · '+module);
  const d=await read(t.path);
  if(!d.rows||d.status!==t.status||Object.keys(d.rows).length!==t.rows)throw Error('Tablo uyuşmazlığı · '+module);
  return d;
 };
 return Object.fromEntries(await Promise.all(names.map(async name=>{
  const path='/tb_cfg_'+name+'.py',d=await get('db_data/cfg'+path);
  if(['hero','troop','faction','build','equipment','skill','multiple_effect'].includes(name)){
   const labels=await get('locale/cfg/'+language+path).catch(()=>null);
   const col=labels?.keyMap?.name;
   if(Number.isInteger(col))for(const [id,row] of Object.entries(d.rows)){
    const label=labels.rows[id]?.[col];if(typeof label==='string'&&label)row.name=label;
   }
  }
  return [name,d.rows];
 })));
}
export function targetId(x,y){
 if(![x,y].every(n=>Number.isInteger(n)&&n>=1&&n<=2143))throw Error('X ve Y 1–2143 aralığında olmalı');
 return x*10000+y;
}
export function nextEvent(v){
 return Math.min(...v.building.map(q=>q.end),...v.training.map(q=>q.end),...v.armies.filter(a=>a.march).map(a=>a.march.end));
}
export function campaign({tables,home,factionId,heroid,level,storage}){
 const key=['rtw-campaign-v1',home,factionId,heroid].join('-');
 const realm=createRealm({tables,home,factionId,heroes:[{heroid,level}],now:0,field:s=>income(tables,s)});
 let log=[],saved=storage.getItem(key);
 if(saved!==null){
  if(saved.length>500000)throw Error('Kayıt boyutu');
  const data=JSON.parse(saved);
  if(!data?.state?.heroes?.[heroid]||!Array.isArray(data.log)||data.log.length>30||!data.log.every(v=>typeof v==='string')||!realm.restore(data.state))throw Error('Geçersiz kayıt korundu');
  validateExtra(tables,data.state,realm.view());
  log=data.log;
 }
 const apply=s=>{if(!realm.restore(s))throw Error('Sefer durumu geçersiz')};
 function execute(action,args){
  const s=realm.snapshot(),q=s.supply;
  if(action==='replay'){
   const army=s.armies.find(a=>a.id===args[0]);
   if(!army||q)return {ok:false,reason:'Ordu uygun değil'};
   const checked=inspectConquest(args[1],army,s.heroes[army.hero].level);
   const result=occupy(tables,s,realm.view(),army.id,true);
   if(!result.ok)return result;
   army.troops=checked.troops;apply(s);
   return {...result,...checked};
  }
  if(action==='winScenario'){
   const [id,attack,defense,count]=args,army=s.armies.find(a=>a.id===id);
   if(!army||q||Object.keys(army.troops).length!==1)return {ok:false,reason:'Tek birlikli ordu gerekli'};
   const r=encounter(army,attack,defense,count);
   if(r.winner!=='attacker'||!r.attackerRemaining[attack])return {ok:false,reason:'Fetih için zafer gerekli'};
   const result=occupy(tables,s,realm.view(),id,true);
   if(!result.ok)return result;
   army.troops[Object.keys(army.troops)[0]]=r.attackerRemaining[attack];
   apply(s);return {...result,lost:r.attackerLosses[attack]};
  }
  if(action==='occupy'||action==='supply'){
   const result=action==='occupy'?occupy(tables,s,realm.view(),args[0]):dispatch(tables,s,realm.view(),...args);
   if(result.ok)apply(s);
   return result;
  }
  if(q&&['march','dissolve','createArmy'].includes(action))return {ok:false,reason:'Önce takviye ulaşmalı'};
  if(action==='advance'&&q&&q.end<=args[0]){
   const events=realm.advance(q.end),state=realm.snapshot();
   events.push(deliver(state));apply(state);
   return events.concat(realm.advance(args[0]));
  }
  return realm[action](...args);
 }
 function act(action,...args){
  if(!['replay','winScenario','occupy','supply','startBuild','cancelBuild','train','cancelTraining','createArmy','dissolve','march','collectTax','advance'].includes(action))throw Error('Geçersiz işlem');
  if(storage.getItem(key)!==saved)throw Error('Kayıt başka sekmede değişti. Yeniden açın.');
  const before=realm.snapshot(),old=log;
  try{
   const result=execute(action,args);
   if(result.ok===false)return result;
   const rows=action==='replay'?[before.now+' s · Yerel rapor · '+result.events+' hasar olayı · kayıp '+result.lost]:action==='advance'?result.map(e=>e.kind==='varış'?
    e.at+' s · #'+e.army+' → '+e.to+' · '+e.state:
    e.at+' s · '+e.kind+' · '+(e.build?tables.build[e.build].name+' Lv.'+e.level:tables.troop[e.troop].name+' × '+e.soldiers)):
    [before.now+' s · '+action+' '+JSON.stringify(args)+(result.end?' → '+result.end+' s':'')];
   if(result.tile)rows.push(before.now+' s · '+(action==='winScenario'?'Deneysel fetih · kayıp '+result.lost:'Sahiplik')+' · '+result.tile.wid);
   log=[...log,...rows].slice(-30);
   const next=JSON.stringify({state:realm.snapshot(),log});
   if(next.length>500000)throw Error('Kayıt boyutu');
   storage.setItem(key,next);saved=next;
   return {ok:true,result};
  }catch(e){log=old;realm.restore(before);throw e}
 }
 function territory(){
  const s=realm.snapshot();
  return {fields:(s.fields??[]).map(x=>fieldTile(tables,x)),supply:s.supply,rates:income(tables,s)};
 }
 return {realm,act,territory,history:()=>log.slice(),home,heroid};
}
// An explicitly selected scenario. Neither resolveBattle nor this view changes campaign state.
export function encounter(army,attackClass,defenseClass,count){
 if(army?.state!=='savaş bekliyor'||!CLASSES.includes(attackClass)||!CLASSES.includes(defenseClass)||!Number.isSafeInteger(count)||count<1)throw Error('Karşılaşma bilgileri eksik');
 const force=(type,n)=>Object.fromEntries(CLASSES.map(k=>[k,k===type?n:0]));
 return resolveBattle(force(attackClass,Object.values(army.troops).reduce((sum,n)=>sum+n,0)),force(defenseClass,count));
}
