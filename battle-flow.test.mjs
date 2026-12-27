import test from 'node:test';
import assert from 'node:assert/strict';
import {runBattle,seeded,STATUS,ASSUMPTIONS} from './battle-flow.mjs';
import {parseReport,auditReport,actionOrder} from './battle-report.mjs';
// Yapay yetenek satırları. Kayıp sayıları sınama içindir; oyunun hasarı değildir.
const D=(detail_id,effect_id,o={})=>({detail_id,effect_id,effect_param:0,calc_pos:0,calc_param:0,target_type:0,target_max:1,target_base_type:0,target_race_id:0,select_type:0,select_param:0,delay_round:0,available_round:0,available_hit:0,init_effect_ratio:100,attribute_param:0,attribute_type:0,constant_param:100,prob_init_param:100,prob_max_param:100,condition:'',...o}),K=(skill_id,skill_type,cd=0,cd_init=0)=>({skill_id,skill_type,cd,cd_init,max_level:10});
const T=(troop_id,attack_type,speed,o={})=>({troop_id,attack_type,base_type:attack_type,race_id:1,special_type:[],damage_base:100,defense_base:100,resistance_base:100,speed_base:speed*100,hp:10,...o});
const base={290001:[K(290001,0),D(29000101,1,{target_type:2,select_type:7})],290002:[K(290002,0),D(29000201,1,{target_type:2})]};
function fight({a=[],b=[],A=[T(1,1,50)],B=[T(2,1,40)],skills={},n=1000,resolve=({target})=>({amount:10,lost:Math.min(10,target.soldiers)}),rounds=10,seed=1,land=0,cs=[1,2]}={}){
 const all={...base,...skills},tables={skill:Object.fromEntries(Object.entries(all).map(([k,v])=>[k,v[0]])),skill_detail:Object.fromEntries(Object.values(all).flatMap(v=>v.slice(1)).map(d=>[d.detail_id,d]))},side=(troops,s,id,speed)=>({commander:{id,attackType:1,attributes:{7:speed}},troops:troops.map(troop=>({troop,soldiers:n})),skills:s.map(([owner,skill])=>({owner,skill,level:1}))});
 return runBattle({attacker:side(A,a,100,cs[0]),defender:side(B,b,200,cs[1]),tables,random:seeded(seed),resolve,rounds,land});
}
const ids=(r,id)=>r.events.filter(e=>e.id===id).map(e=>e.data),turn=(r,round,pos)=>{const s=r.events.findIndex(e=>e.id===9&&e.data[0]===round),i=r.events.findIndex((e,k)=>k>s&&e.id===10&&e.data[0]===pos);return r.events.slice(i,r.events.findIndex((e,k)=>k>i&&e.id===11)).map(e=>e.id)};
test('without a damage source nothing is lost and no winner is named',()=>{const r=fight({resolve:null});assert.equal(r.outcome,null);assert.equal(r.resolved,false);assert.deepEqual(r.remaining,{1:1000,4:1000});assert.equal(ids(r,112).length,0);assert.equal(r.rounds,10);assert.throws(()=>runBattle({attacker:{},defender:{},tables:{}}),/Rastgelelik/);assert.throws(()=>fight({resolve:()=>({amount:1.5,lost:1})}),/tam sayı/)});
test('faster units act first, ties are listed, the text is a clean original-format report',()=>{const r=fight({A:[T(1,1,50),T(3,1,70)],B:[T(2,1,70)]}),p=parseReport(r.text);assert.deepEqual([p.issues,p.unknown,auditReport(p).errors],[[],[],[]]);assert.deepEqual(actionOrder(p).filter(x=>x.round===1).map(x=>x.unit),[2,4,1,7,0]);assert.deepEqual(r.ties[0].positions,[2,4]);assert.ok(ASSUMPTIONS.tie)});
test('ten rounds without a winner is a draw; a wiped side loses at once',()=>{assert.equal(fight().outcome,118);const r=fight({n:5});assert.equal(r.outcome,117);assert.equal(r.rounds,1);assert.equal(ids(r,114).length,1)});
test('melee prefers melee, ranged hits anyone',()=>{const hits=A=>new Set(Array.from({length:12},(_,i)=>fight({A:[A],B:[T(2,1,40),T(5,2,40)],seed:i+1,rounds:1})).flatMap(r=>{const i=r.events.findIndex(e=>e.id===10&&e.data[0]===1);return [r.events.slice(i).find(e=>e.id===112).data[0]]}));assert.deepEqual([...hits(T(1,1,50))],[4]);assert.deepEqual([...hits(T(1,2,50))].sort(),[4,5])});
test('active skills follow their cooldown; silence blocks them and stun blocks everything',()=>{
 const strike=[K(500,3,2,1),D(50001,1,{target_type:2})];assert.deepEqual(parseReport(fight({a:[[1,500]],skills:{500:strike}}).text).events.filter(e=>e.id===21).map(e=>e.round),[2,5,8]);
 const with_=(id,rounds=1)=>({500:[K(500,3),D(50001,1,{target_type:2})],600:[K(600,2),D(60001,id,{target_type:1,available_round:rounds})]});
 const silent=fight({a:[[1,500]],b:[[0,600]],skills:with_(STATUS.silence)});assert.ok(turn(silent,1,1).includes(96)&&!turn(silent,1,1).includes(21)&&turn(silent,1,1).includes(110));assert.ok(turn(silent,2,1).includes(21));
 const stunned=fight({a:[[1,500]],b:[[0,600]],skills:with_(STATUS.stun,2)});for(const n of [1,2])assert.deepEqual(turn(stunned,n,1).filter(x=>[21,110,95].includes(x)),[95]);assert.ok(turn(stunned,3,1).includes(110));
});
test('immunity, initiative, double strike and disarm',()=>{
 const one=(id,o={})=>[K(600,6),D(60001,id,{available_round:10,...o})],stun=[K(601,2),D(60101,STATUS.stun,{target_type:1,available_round:1})];
 const safe=fight({A:[T(1,1,50)],a:[[1,600]],b:[[0,601]],cs:[1,0],skills:{600:one(STATUS.noStun),601:stun}});assert.ok(!turn(safe,1,1).includes(95));assert.equal(ids(safe,109).length,1);
 assert.equal(actionOrder(parseReport(fight({b:[[1,600]],skills:{600:one(STATUS.first)}}).text)).find(x=>x.round===1).unit,4);assert.equal(turn(fight({a:[[1,600]],skills:{600:one(STATUS.twice)}}),1,1).filter(x=>x===110).length,2);assert.ok(!turn(fight({a:[[1,600]],skills:{600:one(STATUS.disarm)}}),1,1).includes(110));
});
test('taunt, protection, avoidance and pursuit steer the blow',()=>{
 const B=[T(2,2,40),T(5,1,40)],taunt=fight({A:[T(1,2,50)],B,b:[[1,600]],rounds:3,skills:{600:[K(600,6),D(60001,STATUS.taunt,{available_round:10})]}});assert.ok(ids(taunt,112).filter(d=>d[0]>=4).every(d=>d[0]===4));
 const guard=fight({A:[T(1,2,50)],B,b:[[2,600]],rounds:3,skills:{600:[K(600,6),D(60001,STATUS.protect,{target_type:8,target_max:2,available_round:10})]}});assert.ok(ids(guard,112).filter(d=>d[0]>=4).every(d=>d[0]===5));
 const avoid={600:[K(600,6),D(60001,STATUS.avoid,{available_round:10,available_hit:1})]},r=fight({b:[[1,600]],skills:avoid});assert.equal(ids(r,104).length,1);const p=fight({a:[[1,601]],b:[[1,600]],cs:[1,1],skills:{...avoid,601:[K(601,6),D(60101,STATUS.pursuit,{available_round:10})]}});assert.ok(turn(p,1,1).includes(105)&&turn(p,1,1).includes(112));
});
test('counterattack needs range',()=>{const c={600:[K(600,6),D(60001,STATUS.counter,{available_round:10})]};const r=fight({b:[[1,600]],skills:c});assert.ok(turn(r,1,1).includes(111)&&turn(r,1,1).includes(113));const far=fight({A:[T(3,1,30),T(1,2,50)],b:[[1,600]],skills:c});assert.ok(turn(far,1,2).includes(115)&&!turn(far,1,2).includes(111))});
test('madness may hit friends and can be shaken off',()=>{const skills={600:[K(600,2),D(60001,STATUS.madness,{target_type:1,target_max:3,available_round:1})]},own=Array.from({length:20},(_,i)=>fight({A:[T(1,1,50),T(3,1,45)],b:[[0,600]],skills,seed:i+1,rounds:1})).some(r=>ids(r,112).some(d=>d[0]<=3&&d[0]>0&&r.events.some(e=>e.id===100)));assert.ok(own);assert.ok(turn(fight({b:[[0,600]],skills}),2,1).every(x=>x!==100))});
test('waiting effects fire at their moment, attribute changes expire and are undone',()=>{
 const r=fight({b:[[1,600]],skills:{600:[K(600,6),D(60001,11,{calc_pos:18,effect_param:5,constant_param:500,available_round:2})]}});assert.equal(ids(r,25).length,1);assert.ok(turn(r,1,1).includes(24)&&turn(r,1,1).includes(37));const first=ids(r,37)[0];assert.equal(first[5],6);assert.ok(ids(r,91).length>=1);
 const pct=fight({a:[[1,600]],skills:{600:[K(600,6),D(60001,12,{effect_param:7,constant_param:50,available_round:1})]}});assert.deepEqual(ids(pct,38)[0].slice(3),[7,50,25,75]);assert.equal(parseReport(pct.text).events.find(e=>e.id===38).value,75);
});
test('continuous damage, healing ban, follow-up skills and the empty-land condition',()=>{
 const dot=fight({a:[[1,600]],skills:{600:[K(600,3,9),D(60001,8,{target_type:2,available_round:2})]}});assert.deepEqual(parseReport(dot.text).events.filter(e=>e.id===45).map(e=>[e.round,e.effect]),[[1,8],[2,8]]);
 const heal=[K(600,3),D(60001,5)];assert.ok(ids(fight({a:[[1,600]],skills:{600:heal}}),46).length===10);assert.equal(ids(fight({a:[[1,600]],b:[[0,601]],skills:{600:heal,601:[K(601,2),D(60101,STATUS.noHeal,{target_type:1,available_round:10})]}}),46).length,0);
 assert.equal(ids(fight({a:[[1,600]],skills:{600:[K(600,4),D(60001,1,{target_type:7})]}}),23).length,10);
 const field={600:[K(600,6),D(60001,111,{effect_param:0,available_round:10,condition:'1,1;'})]};assert.notDeepEqual(fight({a:[[1,600]],skills:field,land:1}).events.length,fight({a:[[1,600]],skills:field}).events.length);
});
test('same seed gives the same battle',()=>{assert.equal(fight({seed:9}).text,fight({seed:9}).text);const r=seeded(3);for(let i=0;i<1000;i++){const v=r();assert.ok(v>=0&&v<1)}});
