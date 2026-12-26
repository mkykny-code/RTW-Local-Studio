// Kullanım: node tools/compare-client-replay.mjs <vault> <replay.json>   (yalnız okur)
// replay.json: özgün istemci işlevlerinin gerçek tablolar ve rastgele durumlarla verdiği sonuçlar. Onu üreten yorumlayıcı özeldir; oyun betiği gerektirir.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as E from '../economy-rules.mjs';
import * as G from '../game-rules.mjs';
const [root,file]=process.argv.slice(2);if(!root||!file)throw Error('Vault ve replay.json yolu gerekli');
const o=JSON.parse(readFileSync(file)),t=JSON.parse(readFileSync(join(root,'catalog/tables/summary.json'))).tables,T=n=>JSON.parse(readFileSync(join(root,t.find(x=>x.module.endsWith('db_data/cfg/tb_cfg_'+n+'.py')).path))).rows,D=T('skill_detail'),X=T('troop'),near=(a,b)=>Math.abs(a-b)<1e-6*Math.max(1,Math.abs(b));
const f1=v=>v.toFixed(1),stat={1:s=>[s.damageMin,s.damageMax],5:s=>[s.defense,null],6:s=>[s.resistance,null],7:s=>[s.speed,null],8:s=>[s.siege,null],9:s=>[s.hp,null]};
const F={conditions:([c,own,f])=>!E.missingConditions(c,own,f).length,visible:a=>E.buildVisible(...a),orders:a=>E.ordersNow(a),nextOrder:a=>E.secondsToNextOrder(a),power:a=>E.ringPower(a),stock:a=>G.stockAfter(a.stock,G.productionPerHour({...a}),a.seconds,a.max),gatherRate:c=>Math.trunc(c)*.01,distance:a=>G.distance(...a),
 skillValue:([i,l,m])=>{const d=D[i];return f1(G.skillEffectShown(d,l,m))},skillChance:([i,l,m])=>f1(G.skillChance(D[i],l,m))+'%',commander:([i,p])=>G.skillEffect(D[[29099701,29099801,29099901][i]],1,1,p),
 troop:([i,p])=>stat[p](G.troopStats(X[i])),recruitTime:([i,n,r])=>G.recruitSeconds(X[i],n,r),maxRecruit:([i,s,room,cm,fr])=>E.maxRecruit(X[i],s,{room,commandMax:cm,factionReduction:fr})};
let all=0,fail=0;for(const [k,rows] of Object.entries(o)){let bad=[];for(const [a,v] of rows){if(v===null)continue;let r;try{r=F[k](a)}catch(e){r=e.message}let w=v;if(k==='skillValue')w=v.replace('%','');const ok=typeof w==='number'?near(r,w):JSON.stringify(r)===JSON.stringify(w);all++;if(!ok)bad.push([a,'özgün',v,'biz',r])}fail+=bad.length;console.log(k,rows.length,'fark',bad.length,JSON.stringify(bad.slice(0,3)))}console.log(all+' karşılaştırma, '+fail+' fark');process.exit(fail?1:0);
