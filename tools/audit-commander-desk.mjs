// Kullanım: node tools/audit-commander-desk.mjs <vault>   (yalnız okur)
// Her yayınlanmış komutanı R25 ve 50. seviyede rastgele puanlar, giydirir ve iki komutanı savaş akışına sokar.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createCommanderDesk,SLOTS} from '../commander-desk.mjs';
import {respectThreshold} from '../game-rules.mjs';
import {runBattle,seeded} from '../battle-flow.mjs';
import {parseReport} from '../battle-report.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),list=json('catalog/tables/summary.json').tables,T=Object.fromEntries(['hero','pay_skill_points','equipment','equipment_rarity','multiple_effect','troop','skill','skill_detail'].map(n=>[n,json(list.find(t=>t.module.endsWith('db_data/cfg/tb_cfg_'+n+'.py')).path).rows]));
const heroes=Object.values(T.hero).filter(h=>h.is_release&&h.require_influence_level),troops=Object.keys(T.troop),bad=new Map(),unapplied=new Map();let steps=0,worn=0,battles=0,desks=0;const fail=(h,m)=>bad.set(m,(bad.get(m)||[]).concat(h));
const sides=[];for(const h of heroes)for(let seed=1;seed<=4;seed++){
 const r=seeded(h.heroid+seed),pick=a=>a[Math.floor(r()*a.length)];try{
  const d=createCommanderDesk({tables:T,heroid:h.heroid,level:50,respect:respectThreshold(h,T.pay_skill_points,25)});desks++;
  for(;;){const open=d.view().titles.flatMap(t=>t.skills).filter(k=>k.canLearn);if(!open.length)break;const o=d.learn(pick(open).id);steps++;if(!o.ok){fail(h.heroid,'öğrenme: '+o.reason);break}}
  if(d.view().points.left!==0)fail(h.heroid,'puan kaldı '+d.view().points.left);
  for(const p of SLOTS){const o=d.slotOptions(p).filter(x=>x.ok);if(!o.length)continue;const id=pick(o).item,i=T.equipment[id],q=T.equipment_rarity[i.rarity],e=d.equip(id,{strengthen:q.strengthen_level_max,refine:q.refine_level_max,mastery:pick([50,100]),sub:i.special_effect.length?pick(i.special_effect)[0]:0});if(e.ok)worn++;else fail(h.heroid,'ekipman '+id+': '+e.reason)}
  const snap=d.snapshot(),again=createCommanderDesk({tables:T,heroid:h.heroid});if(!again.restore(snap)||JSON.stringify(again.view())!==JSON.stringify(d.view()))fail(h.heroid,'kayıt');
  const army={};while(Object.keys(army).length<3)army[pick(troops)]=200;const b=d.battleSide(army);if(!b.ok)fail(h.heroid,'taraf: '+b.reason);else{sides.push(b.side);for(const u of b.unapplied)unapplied.set(u.effect,(unapplied.get(u.effect)||0)+1)}
  if(d.reset().points!==75)fail(h.heroid,'sıfırlama');
 }catch(e){fail(h.heroid,'hata: '+e.message)}}
sides.forEach((a,k)=>{try{const f=runBattle({attacker:a,defender:sides[(k+7)%sides.length],tables:T,random:seeded(k),resolve:({kind,target})=>({amount:10,lost:kind==='iyileşme'?0:Math.min(5,target.soldiers)})}),p=parseReport(f.text);battles++;if(p.issues.length||p.unknown.length)fail(a.commander.id,'rapor '+p.issues[0]?.reason)}catch(e){fail(a.commander.id,'savaş: '+e.message)}});
console.log(heroes.length+' komutan, '+desks+' kurulum, '+steps+' puan, '+worn+' ekipman, '+battles+' savaş');if(unapplied.size)console.log('niteliğe çevrilmeyen etkiler:',[...unapplied].map(([k,n])=>k+' ×'+n).join(', '));
console.log(bad.size?'KALDI: '+[...bad].slice(0,10).map(([m,h])=>m+' ('+h.length+')').join(' | '):'GEÇTİ');process.exit(bad.size?1:0);
