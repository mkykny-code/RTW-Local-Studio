import {parseReport,auditReport,damageSamples,splitReport,OUTCOMES} from './battle-report.mjs';

// Local replay only. Matching the army and coordinate does not authenticate a server result.
export function inspectConquest(text,army,level){
 if(typeof text!=='string'||!text.length||text.length>262144||army?.state!=='savaş bekliyor')throw Error('Rapor veya hedef geçersiz');
 if(!Number.isSafeInteger(army.at)||army.at<1||!Number.isSafeInteger(army.hero)||army.hero<1||!Number.isSafeInteger(level)||level<1||!army.troops||typeof army.troops!=='object'||Array.isArray(army.troops)||!Object.keys(army.troops).length||Object.values(army.troops).some(v=>!Number.isSafeInteger(v)||v<1))throw Error('Ordu veya komutan kaydı geçersiz');
 const parts=splitReport(text),r=parseReport(text,{strict:true}),audit=auditReport(r);
 const only=id=>parts.filter(e=>e.id===id);
 const outcomes=parts.filter(e=>OUTCOMES[e.id]),lands=parts.filter(e=>[137,138,139].includes(e.id));
 if(!r.usable||r.skipped||audit.errors.length||!audit.checked||only(1).length!==1||only(13).length!==1||parts[0]?.id!==1)throw Error('Eksik veya tutarsız savaş raporu');
 if(outcomes.length!==1||outcomes[0].id!==117||lands.length!==1||lands[0].data[0]!==String(army.at))throw Error('Rapor bu hedefte fetih göstermiyor');
 if(r.armies[0]?.type!==army.hero||r.armies[0].level!==level)throw Error('Komutan veya seviye farklı');
 for(const id of [14,205,415,224]){
  const keys=only(id).map(e=>Number(e.data[0]));
  if(new Set(keys).size!==keys.length)throw Error('Yinelenen birlik kaydı');
 }
 const units=Object.values(r.armies).filter(a=>a.kind==='birlik');
 if(!units.some(a=>a.position>=4)||!units.some(a=>a.position<=3))throw Error('Savaş tarafı eksik');
 const troops={},seen=new Set();
 let lost=0;
 for(const u of units){
  if(!Number.isSafeInteger(u.soldiers)||u.soldiers<1||!Number.isSafeInteger(u.remaining)||u.remaining<0||u.remaining>u.soldiers)throw Error('Birlik son sayısı geçersiz');
  if(u.position>=4)continue;
  if(seen.has(u.type)||army.troops[u.type]!==u.soldiers)throw Error('Ordu rapora uymuyor');
  seen.add(u.type);if(u.remaining)troops[u.type]=u.remaining;lost+=u.soldiers-u.remaining;
 }
 if(!Object.keys(troops).length||seen.size!==Object.keys(army.troops).length)throw Error('Mevcut ordu kaydı eksik');
 for(const e of r.events.filter(e=>['hasar','iyileşme'].includes(e.kind))){
  const u=r.armies[e.target];
  if(!u||u.kind!=='birlik'||!Number.isSafeInteger(e.remaining)||e.remaining<0||e.remaining>u.soldiers||!Number.isSafeInteger(e.lost??e.gained)||(e.lost??e.gained)<0)throw Error('Geçersiz asker hareketi');
 }
 const samples=damageSamples(r);
 return {troops,lost,events:samples.length,rounds:r.rounds,damage:samples.reduce((n,e)=>n+e.amount,0)};
}
