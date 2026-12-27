import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as F from './battle-formula.mjs';
import {runBattle,seeded} from './battle-flow.mjs';
const H=JSON.parse(readFileSync(new URL('./fixtures/battle-hits.json',import.meta.url)));
const coefficient=(side,sum)=>Math.max(.1,H.base[side]+sum);
test('özgün rapordaki komutan vuruşları yeniden üretilir; vuruş başına ayar yoktur',()=>{
 const off=H.physical.map(([,side,name,rate,n,sum,seen])=>Math.abs(F.commanderPhysical({might:H.might[side],command:n/100,rate,coefficient:coefficient(side,sum),normal:name==='basic'})/seen-1));
 assert.equal(off.length,63);assert.ok(Math.max(...off)<.0032,'en büyük sapma '+Math.max(...off));assert.ok(off.reduce((a,b)=>a+b)/off.length<.0006);assert.ok(off.filter(v=>v<.001).length>=54);
});
test('karşı sınama: kök kuralı, sabit terim ve toplama yerine çarpma aynı veriyi açıklayamaz',()=>{
 const worst=f=>Math.max(...H.physical.map(r=>Math.abs(f(r)/r[6]-1)));
 assert.ok(worst(([,s,name,rate,n,sum])=>coefficient(s,sum)*rate*H.might[s]*.16983*(Math.sqrt(n)+(name==='basic'?11.5:0)))>.05);
 assert.ok(worst(([,s,name,rate,n,sum])=>coefficient(s,sum)*rate*H.might[s]*(3+F.armyFactor(n/100)))>.05);
 assert.ok(worst(([,s,name,rate,n,sum])=>H.base[s]*(1+sum)*rate*H.might[s]*((name==='basic'?4:2)+F.armyFactor(n/100)))>.2);
});
test('odak ve iyileştirme vuruşları',()=>{for(const [n,seen] of H.focus.hits)assert.ok(Math.abs(F.commanderFocus({focus:H.focus.focus,command:n/50,coefficient:H.focus.coefficient})/seen-1)<.0004);for(const [n,seen] of H.healing.hits)assert.ok(Math.abs(F.healing({command:n/50,rate:H.healing.rate})/seen-1)<.0004)});
test('savunma eğrisi ve taban',()=>{assert.equal(F.damageCoefficient(),1);assert.ok(Math.abs(F.damageCoefficient({defense:78})-.6455)<1e-4);assert.equal(F.damageCoefficient({defense:78,sum:-2}),.1);assert.equal(F.defenseShare(-5),0);assert.equal(F.armyFactor(75),12.5);assert.throws(()=>F.armyFactor(-1));assert.throws(()=>F.healing({command:NaN}))});
const row=(troop_id,o={})=>({troop_id,command_cost:10000,hp:52,damage_base:1000,damage_range:400,defense_base:7800,resistance_base:0,speed_base:5000,attack_type:1,base_type:1,race_id:1,...o}),unit=(position,o={})=>({position,troop:null,soldiers:null,attributes:{},flat:{},percent:{},modifiers:[],status:[],...o});
test('kayıplar can havuzundan düşer: özgün rapordaki kalan asker sayıları',()=>{const c=H.casualties,r=F.createDamageResolver({troops:{1:row(1,{hp:c.hp})},random:()=>0});let soldiers=c.start;for(const [amount,left] of c.hits){const v=r({kind:'normal',effect:1,value:100,source:unit(0,{attributes:{3:amount/4}}),target:unit(4,{troop:1,soldiers,attributes:{5:0,9:c.hp}}),army:[]});assert.equal(v.amount,amount);soldiers-=v.lost;assert.equal(soldiers,left)}assert.equal(r.report().byCertainty.kesin,3)});
test('bilinmeyen durumlar tahmin edilmez',()=>{const r=F.createDamageResolver({troops:{1:row(1)},random:()=>.5}),t=unit(4,{troop:1,soldiers:100,attributes:{5:78,9:52}}),s=unit(1,{troop:1,soldiers:100,attributes:{1:10}});assert.equal(r({kind:'sürekli',effect:6,value:50,source:unit(0),target:t,army:[]}),null);assert.equal(r({kind:'yetenek',effect:1,value:50,source:s,target:t,army:[s]}),null);assert.deepEqual(r.report().skipped,{'sürekli hasar':1,'birlik yeteneği':1});const v=r({kind:'normal',effect:1,value:100,source:s,target:{...t,modifiers:[{effect:133,scope:'troopType',param:1,value:-50}]},army:[s]});assert.ok(v.amount>0);assert.equal(r.report().skipped['kapsam troopType'],1);assert.equal(r.report().byCertainty['yaklaşık'],1)});
test('savaş akışı bu kuralla sonuçlanır ve aynı tohumda aynı kalır',()=>{
 const D=(id,o={})=>({detail_id:id,effect_id:1,effect_param:0,calc_pos:0,calc_param:0,target_type:2,target_max:1,target_base_type:0,target_race_id:0,select_type:7,select_param:0,delay_round:0,available_round:0,available_hit:0,init_effect_ratio:100,attribute_param:0,attribute_type:0,constant_param:100,prob_init_param:100,prob_max_param:100,condition:'',...o}),skill={290001:{skill_id:290001,skill_type:0,max_level:1},290002:{skill_id:290002,skill_type:0,max_level:1}},troops={1:row(1),2:row(2)},go=n=>{const random=seeded(3),resolve=F.createDamageResolver({troops,skills:skill,random}),side=(id,troop,soldiers,might)=>({commander:{id,attributes:{3:might,7:60}},troops:[{troop:troops[troop],soldiers}],skills:[]});return [runBattle({attacker:side(1,1,n,400),defender:side(2,2,3000,200),tables:{skill,skill_detail:{29000101:D(29000101),29000201:D(29000201)}},random,resolve}),resolve.report()]};
 const [a,ra]=go(7000),[b]=go(7000);assert.deepEqual(a.remaining,b.remaining);assert.equal(a.resolved,true);assert.ok([117,118].includes(a.outcome));assert.ok(a.remaining[1]>a.remaining[4]);assert.ok(ra.byCertainty.kesin>0&&ra.byCertainty['yaklaşık']>0);assert.ok(go(1500)[0].remaining[4]>go(7000)[0].remaining[4]);
});
