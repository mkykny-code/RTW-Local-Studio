// Kullanım: node tools/audit-dependencies.mjs <vault>   (yalnız okur)
// Bina → depo → kaynak → kışla → asker eğitimi → ordu komutası → toplama, yürüyüş ve zindelik zincirini her yapılandırma ve fraksiyonda sınar.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as E from '../economy-rules.mjs';
import * as G from '../game-rules.mjs';
import {tableName} from '../config-variants.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),paths=new Map(json('catalog/tables/summary.json').tables.filter(t=>!t.module.includes('locale')).map(t=>[t.module.split('/').pop().replace(/\.py$/,''),t.path])),have=new Set(paths.keys());
let failed=0;const check=(name,ok,info='')=>{if(!ok)failed++;console.log((ok?'GEÇTİ ':'KALDI ')+name+' | '+info)},RES={1:'lumber',2:'stone',3:'iron',4:'food'};
for(const id of [1,11,9001]){
 const T=n=>json(paths.get(tableName(n,id,have))).rows,builds=T('tb_cfg_build'),levels=T('tb_cfg_build_level'),troops=Object.values(T('tb_cfg_troop'));
 for(const f of Object.values(T('tb_cfg_faction')).filter(f=>f.open_status===1)){
  // 1. İnşaat, ancak bedeli depoya sığarsa başlar. Ağaç bu koşulla da sonuna kadar gidiyor mu?
  const city=Object.values(builds).filter(b=>b.city_type===1&&E.buildVisible(b,f)),owned={},tight=[];let moved=true,peak=0;
  while(moved){moved=false;for(const b of city)for(;;){const s=E.nextBuildStep(b,levels,owned,f);if(!s.allowed)break;const cost=G.buildCost(levels,b.build_id,s.level),room=E.cityEffects(owned,levels).storage||0,need=Math.max(0,...cost.resources.filter(([t])=>RES[t]).map(([,n])=>n));if(room&&need>room){tight.push(b.build_id+':'+s.level);break}peak=Math.max(peak,need);owned[b.build_id]=s.level;moved=true}}
  const top=E.cityEffects(owned,levels),stuck=city.filter(b=>(owned[b.build_id]||0)<b.max_level&&(b.faction_id.includes(0)||b.faction_id.includes(f.faction_id)));
  check(id+'/'+f.faction_id+' bina ağacı depo sınırıyla tamamlanıyor',!stuck.length,'depo '+top.storage+', en pahalı adım '+peak+', beklenen depo yükseltmesi '+new Set(tight).size);
  // 2. Bina etkisi seviyeyle gerilemez: üretim, depo, kışla, eğitim hızı.
  const falls=city.flatMap(b=>{let last={};const out=[];for(let l=1;l<=b.max_level;l++){const e=E.cityEffects({[b.build_id]:l},levels);for(const k of Object.keys(last))if((e[k]||0)<last[k])out.push(b.build_id+':'+l+' '+k);last=e}return out});check('  etkiler gerilemiyor',!falls.length,falls.slice(0,3).join());
  // 3. Birlik: açan bina erişilebilir; süre indirimi süreyi sıfırlamaz; tek seferlik eğitim kışlaya sığar; kaynak depoya sığar.
  const unlock=new Map();for(const b of city)for(let l=1;l<=b.max_level;l++)for(const [e,p] of levels[b.build_id*100+l].effect)if(e===2002&&!unlock.has(p))unlock.set(p,[b.build_id,l]);
  const mine=troops.filter(t=>unlock.has(t.troop_id)),issues=[];let slow=[Infinity,0];
  for(const t of mine){const [b,l]=unlock.get(t.troop_id),plan=E.buildPlan(b,l,builds,levels,f);if(!plan){issues.push(t.troop_id+' bina zinciri yok');continue}
   const cut=[top.recruitTimeLess/10000,E.troopTimeReduction(owned,levels,t.troop_id)],one=G.recruitSeconds(t,1000,cut);slow=[Math.min(slow[0],one),Math.max(slow[1],one)];if(!(one>0)||cut.some(c=>c<0||c>=1))issues.push(t.troop_id+' süre '+one);
   const stock={food:top.storage,iron:top.storage,lumber:top.storage,gold:1e12},n=E.maxRecruit(t,stock,{room:E.barracksRoom(t,top.barracks),commandMax:top.recruitCommand+E.ECONOMY.recruitCommandBase});if(n<=0)issues.push(t.troop_id+' eğitilemiyor');const cost=E.recruitCost(t,n);if(['food','iron','lumber'].some(k=>cost[k]>top.storage+1e-6))issues.push(t.troop_id+' depo');
   if(E.maxRecruit(t,stock,{room:E.barracksRoom(t,top.barracks,E.usedCommand([{troop:t,soldiers:E.barracksRoom(t,top.barracks)}])),commandMax:top.recruitCommand+E.ECONOMY.recruitCommandBase})>1)issues.push(t.troop_id+' dolu kışlaya eğitim')}
  check('  birlik eğitimi',mine.length>0&&!issues.length,mine.length+' birlik, 1000 asker '+slow.join('–')+' sn '+issues.slice(0,3).join('; '));
 }
}
// 4. Zindelik ve yürüyüş: 120 puan altı yürüyüş eder; tek yürüyüşün bedeli 3636,4 saniyede döner.
let v=G.LIMITS.vitalityMax,m=0;while(G.canMove(Math.floor(v/10000))){v-=G.vitalityCost();m++}check('dolu zindelik 6 yürüyüş eder, sonra bekletir',m===6&&Math.abs(G.secondsUntilMove(v)-200000/55)<1e-9,m+' yürüyüş, bekleme '+G.secondsUntilMove(v).toFixed(1)+' sn');
// 5. Ordu komutası arttıkça toplama kısalır, 60 saniyenin altına inmez; asker sayısı komutadan, komuta seviyeden gelir.
const troop=Object.values(json(paths.get('tb_cfg_troop')).rows),heroes=Object.values(json(paths.get('tb_cfg_hero')).rows).filter(h=>h.is_release),bad=[];for(const h of heroes)for(let l=1;l<=50;l++){const c=G.commandAtLevel(h,l);for(const t of troop){const n=G.troopCapacity(c,t);if(n>0&&G.commandCost(n,t)>c)bad.push(h.heroid+':'+l+':'+t.troop_id)}if(E.gatherSeconds(c)<60||l>1&&E.gatherSeconds(c)>E.gatherSeconds(G.commandAtLevel(h,l-1)))bad.push('toplama '+h.heroid)}
check('seviye → komuta → asker → toplama süresi',!bad.length,heroes.length+' komutan × 50 seviye × '+troop.length+' birlik '+bad.slice(0,3).join());
process.exit(failed?1:0);
