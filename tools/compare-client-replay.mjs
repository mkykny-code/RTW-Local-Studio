// Kullanım: node tools/compare-client-replay.mjs <vault> <replay.json>   (yalnız okur)
// replay.json: özgün istemci işlevlerinin gerçek tablolar ve rastgele durumlarla verdiği sonuçlar. Onu üreten yorumlayıcı özeldir; oyun betiği gerektirir.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as E from '../economy-rules.mjs';
import * as G from '../game-rules.mjs';
import * as C from '../combat-bonuses.mjs';
const [root,file]=process.argv.slice(2);if(!root||!file)throw Error('Vault ve replay.json yolu gerekli');
const o=JSON.parse(readFileSync(file)),t=JSON.parse(readFileSync(join(root,'catalog/tables/summary.json'))).tables,T=n=>JSON.parse(readFileSync(join(root,t.find(x=>x.module.endsWith('db_data/cfg/tb_cfg_'+n+'.py')).path))).rows,D=T('skill_detail'),X=T('troop'),H=T('hero'),Q=T('equipment'),M=T('multiple_effect'),R=T('equipment_rarity'),P=T('pay_skill_points'),L=T('equipment_mastery_level'),near=(a,b)=>Math.abs(a-b)<1e-6*Math.max(1,Math.abs(b));
const f1=v=>v.toFixed(1),stat={1:s=>[s.damageMin,s.damageMax],5:s=>[s.defense,null],6:s=>[s.resistance,null],7:s=>[s.speed,null],8:s=>[s.siege,null],9:s=>[s.hp,null]};
const F={conditions:([c,own,f])=>!E.missingConditions(c,own,f).length,visible:a=>E.buildVisible(...a),orders:a=>E.ordersNow(a),nextOrder:a=>E.secondsToNextOrder(a),power:a=>E.ringPower(a),stock:a=>G.stockAfter(a.stock,G.productionPerHour({...a}),a.seconds,a.max),gatherRate:c=>Math.trunc(c)*.01,distance:a=>G.distance(...a),
 skillValue:([i,l,m])=>{const d=D[i];return f1(G.skillEffectShown(d,l,m))},skillChance:([i,l,m])=>f1(G.skillChance(D[i],l,m))+'%',commander:([i,p])=>G.skillEffect(D[[29099701,29099801,29099901][i]],1,1,p),
 troop:([i,p])=>stat[p](G.troopStats(X[i])),recruitTime:([i,n,r])=>G.recruitSeconds(X[i],n,r),maxRecruit:([i,s,room,cm,fr])=>E.maxRecruit(X[i],s,{room,commandMax:cm,factionReduction:fr}),
 // Komutan ve ekipman zinciri: bütün yayınlanmış komutanlar, bütün ekipmanlar, bütün arıtma ve güçlendirme seviyeleri.
 stage:([h,a])=>G.respectLevel(H[h],P,a),command:([h,l])=>G.commandAtLevel(H[h],l),cap:([h,i])=>C.skillCap(C.skillGroups(H[h].skill).find(g=>g.includes(i)).indexOf(i)),
 unlock:([t,u])=>G.titlePointsMissing(t,u),points:a=>G.freeSkillPoints(a),canEquip:([h,e,any])=>C.canEquip(H[h],Q[e],{respect:25,equipAny:any}),
 // Özgün işlev ilk eşleşen kaydı ve seviyeyi döndürür; bizimki aynı etkinin çarpılmış değerini verir.
 learn:([h,l,e])=>{const b=C.commanderSkillBonuses(C.skillGroups(H[h].skill),l,M).bonuses.filter(b=>b.id===e);return b.length?b[0].raw:null},
 refineCost:([r,n])=>G.refineStep(R[r],n)??0,refineTotal:([r,n])=>G.refineTotal(R[r],n),mastery:p=>G.equipmentMastery({mastery:1},p,L).addPercent,withLevel:([i,v,l])=>C.scalesWithLevel(i)?v*l:v,
 hasEffect:([e,st,sub,f])=>raw(e,st,sub,0,f),heroEffect:([e,st,sub,f,rf])=>f===5006?raw(e,st,sub,rf,f):undefined,
 attribute:([h,k,l,add])=>{const x=G.attributeShown(H[h][k+'_base'],H[h][k+'_grow'],l,add);return [x.base,x.add]},speedTotal:([h,add])=>G.attribute(H[h].speed_base,add),
 masteryShown:([i,v,m])=>{const n='+'+G.equipmentShown(v,m>=100?100:50,{hp:i%100===9});return [n,n]},
 vitality:a=>G.vitality(a.stored,a.elapsed,G.vitalityRate(a.add,a.faction),G.vitalityMax(a.ring)),vitalityWait:a=>G.secondsUntilMove(a.stored,G.vitalityRate(a.add,a.faction),{elapsed:a.elapsed,buff:a.buff}),
 cannotMove:a=>!G.canMove(F.vitality(a),a.buff),eventCost:a=>G.eventVitalityCost(...a),march:([a,b,s,transfer,ownTerritory])=>G.marchSeconds(a,b,s,{transfer,ownTerritory}),reinforce:([a,b,s])=>G.reinforceSeconds(a,b,s/100),
 room:([t,b,u])=>E.barracksRoom(X[t],b,u),trainTime:([q,n])=>E.trainingSeconds(q,n)};
// Bir ekipmanın verdiği tek etkinin ham değeri: temel nitelik + alt ya da özel etki.
function raw(e,strengthen,sub,refine,id){const item=Q[e];return C.equipmentBonuses(item,{strengthen,refine,subs:sub&&!item.limited_hero?[{id:sub,refine}]:[]},M,R[item.rarity]).bonuses.filter(b=>b.id===id).reduce((n,b,i,a)=>a.findIndex(x=>x.from===b.from)===i?n+b.raw:n,0)}
let all=0,fail=0;for(const [k,rows] of Object.entries(o)){let bad=[];for(const [a,v] of rows){if(v===null)continue;let r;try{r=F[k](a)}catch(e){r=e.message}if(r===undefined)continue;let w=v;if(k==='learn')w=v[0][2]*(C.scalesWithLevel(v[0][0])?v[1]:1);if(k==='skillValue')w=v.replace('%','');const ok=typeof w==='number'?near(r,w):JSON.stringify(r)===JSON.stringify(w);all++;if(!ok)bad.push([a,'özgün',v,'biz',r])}fail+=bad.length;console.log(k,rows.length,'fark',bad.length,JSON.stringify(bad.slice(0,3)))}console.log(all+' karşılaştırma, '+fail+' fark');process.exit(fail?1:0);
