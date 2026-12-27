import test from 'node:test';
import assert from 'node:assert/strict';
import {createRealm,MARCH_RANGE} from './realm.mjs';
// Yapay tablolar; gerçek tablolarla tools/audit-realm.mjs bütün fraksiyonları oynar.
const L=(effect,time_cost=100,res_cost=[[1,100]])=>({effect,time_cost,res_cost,other_faction_res_cost:res_cost,other_faction_time_cost:time_cost,upgrade_condition:[],faction_pre_condition:[],faction_choose_condition:[]}),B=(build_id,max_level=2,pre_condition=[])=>({build_id,max_level,pre_condition,city_type:1,faction_id:[0],relate_troop:0,faction_pre_condition:[],faction_choose_condition:[]});
const cost={recruit_food_cost:2,recruit_iron_cost:0,recruit_lumber_cost:0,recruit_gold_cost:0},T=(troop_id,o={})=>({troop_id,command_cost:1000,speed_base:6000,recruit_time:1,...cost,...o});
const tables={build:{10:B(10),22:B(22,2,[[10,2]]),33:B(33),42:B(42),62:B(62),92:B(92)},build_level:{1001:L([]),1002:L([]),2201:L([[1421,3600,0]]),2202:L([[1421,7200,0]]),3301:L([[1106,20000,0]]),3302:L([[1106,50000,0]]),4201:L([[1411,3000,0]]),4202:L([[1411,9000,0]]),6201:L([[2002,200001,0]]),6202:L([[1110,200001,5000]]),9201:L([[1102,300,0]]),9202:L([[1102,600,0]])},
 faction:{1:{faction_id:1,open_status:1,relate_faction_id:[],effect:[[8017,5000]],init_res:'1,1000;2,1000;3,1000;4,1000;25,50;',init_troops:[[200001,100]],initial_buildings:'62,1;42,1;92,1;'},2:{faction_id:2,open_status:0}},troop:{200001:T(200001),200002:T(200002,{speed_base:3000})},hero:{7:{heroid:7,is_release:1,command_base:500,command_grow:100},8:{heroid:8,is_release:0}}};
const HOME=10001000,make=(o={})=>createRealm({tables,factionId:1,home:HOME,now:1000,heroes:[{heroid:7,level:6}],...o});
test('starts from the faction row and refuses closed factions or odd time',()=>{const v=make().view();assert.equal(v.resources.lumber.amount,1000);assert.equal(v.gold,50);assert.deepEqual(v.troops,{200001:100});assert.deepEqual(v.builds,{10:1,42:1,62:1,92:1});assert.throws(()=>make({factionId:2}));assert.throws(()=>make({now:1.5}));assert.throws(()=>make({heroes:[{heroid:8}]}))});
test('building pays now, halves time by faction, finishes once and cancels at 80%',()=>{
 const r=make();assert.equal(r.startBuild(22).reason,'ön koşul');const o=r.startBuild(10);assert.deepEqual([o.ok,o.end],[true,1050]);assert.equal(r.startBuild(10).ok,false);assert.equal(r.view().resources.lumber.amount,900);assert.ok(r.startBuild(33).ok);assert.equal(r.startBuild(42).reason,'inşaat kuyruğu dolu');
 assert.deepEqual(r.advance(1049),[]);assert.deepEqual(r.advance(5000).map(e=>[e.build,e.at]),[[10,1050],[33,1050]]);assert.throws(()=>r.advance(4999));const c=r.startBuild(42),before=r.view().resources.lumber.amount;assert.ok(r.cancelBuild(c.id).ok);assert.equal(r.view().resources.lumber.amount,before+80);assert.equal(r.cancelBuild(c.id).ok,false);
});
test('production starts at the finish second and stops at storage',()=>{
 const r=make();r.startBuild(10);r.startBuild(33);r.advance(1050);r.startBuild(22);r.advance(1100);const base=r.view().resources.lumber.amount;r.advance(1200);assert.equal(r.view().resources.lumber.amount,base+100);r.advance(10**7);assert.equal(r.view().resources.lumber.amount,20000);
 const a=make(),b=make();for(const x of [a,b]){x.startBuild(10);x.advance(1050);x.startBuild(22);x.startBuild(33)}a.advance(90000);for(let t=1051;t<=90000;t+=997)b.advance(t);b.advance(90000);assert.deepEqual(a.view(),b.view());
});
test('training respects unlock, room, queue and one-shot command',()=>{
 const r=make();assert.equal(r.train(200002,1).reason,'birlik kilitli');assert.equal(r.trainOption(200001).max,10);assert.equal(r.train(200001,11).max,10);const o=r.train(200001,10);assert.equal(o.end,1010);assert.equal(r.view().resources.food.amount,980);assert.equal(r.train(200001,1).ok,false);r.advance(1010);assert.equal(r.view().troops[200001],110);
 r.startBuild(62);r.advance(2000);assert.equal(r.train(200001,10).end,2005);
});
test('taxes hold five rights and spend one at a time',()=>{const r=make();assert.equal(r.view().taxes.ready,2);r.advance(1001);assert.equal(r.view().taxes.ready,3);assert.deepEqual(r.collectTax(),{ok:true,gold:300,left:2});r.advance(10**6);assert.equal(r.view().taxes.ready,5);for(let i=5;i>0;i--)assert.equal(r.collectTax().left,i-1);const no=r.collectTax();assert.equal(no.ok,false);r.advance(10**6+no.wait);assert.ok(r.collectTax().ok);assert.equal(r.view().gold,50+300*7)});
test('an army needs command, range and vitality; battles are never resolved here',()=>{
 const r=make();assert.equal(r.createArmy(7,{200001:101}).ok,false);const a=r.createArmy(7,{200001:100});assert.deepEqual([a.need,a.have],[10,10]);assert.equal(r.createArmy(7,{200001:1}).ok,false);assert.equal(r.march(a.id,HOME+MARCH_RANGE+1).reason,'menzil dışında');
 const m=r.march(a.id,HOME+10,{occupied:true});assert.equal(m.end,1300);assert.equal(m.estimated,true);assert.equal(r.view().heroes[7].vitality,100);r.advance(1150);assert.equal(r.view().armies[0].y,1005);assert.equal(r.dissolve(a.id).ok,false);r.advance(1300);assert.equal(r.view().armies[0].state,'savaş bekliyor');assert.deepEqual(r.view().armies[0].troops,{200001:100});
 let n=1;while(r.march(a.id,r.view().armies[0].at===HOME?HOME+10:HOME).ok){n++;r.advance(r.view().now+300)}assert.equal(n,6);const wait=r.marchOption(a.id,HOME+20).wait;assert.ok(wait>0);r.advance(r.view().now+wait);assert.ok(r.marchOption(a.id,HOME+20).ok);
});
test('a saved game continues identically and any damaged field is refused',()=>{
 const r=make();r.startBuild(10);r.train(200001,10);const a=r.createArmy(7,{200001:50});r.march(a.id,HOME+10);const save=r.snapshot(),h=make();assert.ok(h.restore(JSON.parse(JSON.stringify(save))));r.advance(50000);h.advance(50000);assert.deepEqual(h.snapshot(),r.snapshot());
 const good=h.snapshot(),edits=[s=>s.version=2,s=>s.faction=2,s=>s.home=5,s=>s.gold=-1,s=>s.gold=NaN,s=>s.stock.food.amount=1.5,s=>s.builds[10]=99,s=>s.builds[999]=1,s=>s.troops[200001]=-1,s=>s.heroes[8]={level:1,vitality:0,at:0},s=>s.building[0].level=9,s=>s.building[0].end=0,s=>s.building.push(s.building[0]),s=>s.training[0].id=s.building[0].id,s=>s.armies[0].state='evde',s=>s.armies[0].hero=9,s=>s.armies[0].march.to='x',s=>s.now=null,s=>s.taxAt=1e12,s=>delete s.armies];
 for(const e of edits){const s=JSON.parse(JSON.stringify(save));e(s);assert.equal(h.restore(s),false,String(e));assert.deepEqual(h.snapshot(),good)}for(const s of [null,[],'x',{}])assert.equal(h.restore(s),false);
});
test('commander level and army troops change without losing soldiers',()=>{
 const r=make(),a=r.createArmy(7,{200001:100});assert.equal(r.setHeroLevel(7,5).ok,false);assert.equal(r.view().heroes[7].level,6);const up=r.setHeroLevel(7,7);assert.ok(up.ok&&up.command>=10);assert.equal(r.setHeroLevel(7,51).ok,false);assert.equal(r.setHeroLevel(8,1).ok,false);assert.equal(r.hireHero(7).reason,'komutan zaten var');assert.equal(r.hireHero(999).ok,false);
 const before=r.snapshot();assert.equal(r.setTroops(a.id,{200001:101}).ok,false);assert.equal(r.setTroops(a.id,{}).ok,false);assert.deepEqual(r.snapshot(),before);assert.deepEqual(r.setTroops(a.id,{200001:40}),{ok:true,id:a.id});assert.deepEqual(r.view().troops,{200001:60});assert.deepEqual(r.view().armies[0].troops,{200001:40});assert.ok(r.restore(r.snapshot()));
 r.march(a.id,HOME+10);assert.equal(r.setTroops(a.id,{200001:1}).reason,'ordu şehirde değil');
});
