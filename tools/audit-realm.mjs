// Kullanım: node tools/audit-realm.mjs <vault> [gün]   (yalnız okur)
// Bütün açık fraksiyonlarda gerçek başlangıç değerleriyle otomatik oyun oynar; her adımda korunum kurallarını denetler.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRealm} from '../realm.mjs';
import {tableName} from '../config-variants.mjs';
const [root,days='14']=process.argv.slice(2);if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),paths=new Map(json('catalog/tables/summary.json').tables.filter(t=>!t.module.includes('locale')).map(t=>[t.module.split('/').pop().replace(/\.py$/,''),t.path])),have=new Set(paths.keys());
let failed=0,checks=0;const HOME=10001000;
for(const id of [1,11,9001]){
 const T=n=>json(paths.get(tableName('tb_cfg_'+n,id,have))).rows,tables=Object.fromEntries(['build','build_level','faction','troop','hero'].map(n=>[n,T(n)]));
 for(const f of Object.values(tables.faction).filter(f=>f.open_status===1)){
  const bad=[],ok=(c,m)=>{checks++;if(!c)bad.push(m)},r=createRealm({tables,factionId:f.faction_id,home:HOME,now:1000,heroes:[{heroid:f.first_hero,level:20}]}),count={bina:0,'eğitim':0,'varış':0};let trained=0,moved=0,taxes=0,army=0,back=0;
  const own=Object.values(tables.build).filter(b=>b.city_type===1&&(b.faction_id.includes(0)||b.faction_id.includes(f.faction_id))),start=Object.values(r.view().troops).reduce((a,b)=>a+b,0),end=1000+Number(days)*86400;
  const verify=v=>{for(const [n,x] of Object.entries(v.resources))ok(Number.isSafeInteger(x.amount)&&x.amount>=0,'kaynak '+n+' '+x.amount);ok(v.gold>=0&&Number.isSafeInteger(v.gold),'altın '+v.gold);ok(v.barracks.used<=v.barracks.total+1e-6||v.now<2000,'kışla '+v.barracks.used+'/'+v.barracks.total);
   const all=Object.values(v.troops).reduce((a,b)=>a+b,0)+v.armies.flatMap(a=>Object.values(a.troops)).reduce((a,b)=>a+b,0);ok(all===start+trained,'asker '+all+' ≠ '+(start+trained));for(const h of Object.values(v.heroes))ok(h.vitality>=0&&h.vitality<=120,'zindelik');for(const a of v.armies)ok(Number.isFinite(a.x)&&Number.isFinite(a.y),'ordu yeri')};
  while(r.view().now<end){
   for(const b of [...own].sort((a,b)=>(r.view().builds[a.build_id]||0)-(r.view().builds[b.build_id]||0))){const before=r.view(),o=r.startBuild(b.build_id);if(o.ok){const after=r.view(),q=after.building.at(-1);for(const [n,c] of Object.entries(q.cost))ok((n==='gold'?before.gold-after.gold:before.resources[n].amount-after.resources[n].amount)===c,'bedel '+n)}}
   const full=r.view();if(full.builds[10]>=4&&['food','iron','lumber'].every(n=>full.resources[n].amount>full.storage*.1))for(const t of full.unlocked){const o=r.trainOption(t);if(o.ok)r.train(t,Math.min(o.max,300))}
   if(r.collectTax().ok)taxes++;
   let v=r.view();if(!army){const [t,n]=Object.entries(v.troops)[0]||[];if(t){const cap=Math.floor(v.heroes[f.first_hero].command*tables.troop[t].command_cost/100),o=r.createArmy(f.first_hero,{[t]:Math.min(n,cap)});ok(o.ok,'ordu '+o.reason);army=o.id}}
   else{const a=v.armies.find(a=>a.id===army);if(!a.march){const o=r.march(army,back?HOME:HOME+7);if(o.ok){back=!back;moved++}}}
   const s=JSON.stringify(r.snapshot());ok(r.restore(JSON.parse(s))&&JSON.stringify(r.snapshot())===s,'kayıt');
   for(const e of r.advance(Math.min(end,r.view().now+3600))){count[e.kind]++;if(e.soldiers)trained+=e.soldiers}verify(r.view());
  }
  const v=r.view(),lv=v.builds[10];ok(count.bina>20&&trained>0&&moved>10&&taxes>20,'oyun ilerlemedi '+JSON.stringify(count));if(bad.length)failed++;
  console.log((bad.length?'KALDI ':'GEÇTİ ')+id+'/'+f.faction_id+' | '+days+' günde bina adımı '+count.bina+', Meclis '+lv+', eğitilen '+trained+', yürüyüş '+moved+', vergi '+taxes+(bad.length?' | '+bad.length+' hata: '+[...new Set(bad)].slice(0,4).join('; '):''));
 }
}
console.log(checks+' denetim');process.exit(failed?1:0);
