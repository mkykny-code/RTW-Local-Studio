import {runBattle,seeded} from './battle-flow.mjs';
import {createCommanderDesk} from './commander-desk.mjs';
import {parseReport,actionOrder} from './battle-report.mjs';
import {readCampaignTables} from './map-campaign.mjs';

export const extraNames=['pay_skill_points','equipment','equipment_rarity','multiple_effect','skill','skill_detail'];
export async function battleTables(request,base,language){
 return {...base,...await readCampaignTables(request,language,extraNames)};
}
// One deterministic action trace. No simulated losses are written into the realm.
export function traceEncounter({tables,army,level,saved,defender,troop,count}){
 if(army?.state!=='savaş bekliyor'||!Number.isSafeInteger(level)||level<1||level>50)throw Error('Önce savunulan hedefe ulaşın');
 const leader=createCommanderDesk({tables,heroid:army.hero,level});
 if(saved){
  if(saved.level!==level)throw Error('Komutan seviyesi şehir kaydından farklı. Sefer için kayıttaki seviyeyi kullanın.');
  if(!leader.restore(saved))throw Error('Komutan kaydı geçersiz');
 }
 const enemy=createCommanderDesk({tables,heroid:defender,level});
 const a=leader.battleSide(army.troops),d=enemy.battleSide({[troop]:count});
 if(!a.ok||!d.ok)throw Error(a.reason||d.reason);
 if(d.need>enemy.view().command)throw Error('Savunma komuta sınırı '+enemy.view().command);
 const r=runBattle({attacker:a.side,defender:d.side,tables,random:seeded(1)});
 const report=parseReport(r.text);
 if(report.issues.length)throw Error('Olay kaydı çözümlenemedi');
 return {rounds:r.rounds,events:r.events.length,actions:actionOrder(report),unsupported:r.unsupported,
  skipped:a.unapplied.length+d.unapplied.length,skills:a.side.skills.length,rank:leader.view().respect.rank,
  equipment:Object.keys(leader.snapshot().equipment).length,level,outcome:r.outcome};
}
