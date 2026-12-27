import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldTile,occupy,dispatch,validateExtra,income,deliver} from './map-campaign-land.mjs';
const tables={fieldAt:wid=>wid===20002||wid===30002?{x:2,y:2,rid:51}:null,res_output:{51:{res_type:51,res_output:[[1,100],[5,100]]}},troop:{7:{command_cost:100,speed_base:1000}}};
const view={resources:{lumber:{amount:42}},heroes:{3:{command:6}}};
const make=()=>({now:500,home:10001,stock:{lumber:{amount:0,at:0}},armies:[{id:1,hero:3,at:30002,state:'vardı',troops:{7:2}}],troops:{7:12}});
test('redirected tiles share production, prior stock closes before income starts',()=>{
 const s=make();assert.equal(occupy(tables,s,view,1).ok,true);
 assert.deepEqual(s.stock.lumber,{amount:42,at:500});assert.deepEqual(income(tables,s),{lumber:100,stone:0,iron:0,food:0,power:10});
 s.armies[0].at=20002;assert.equal(occupy(tables,s,view,1).ok,false);
 assert.equal(fieldTile(tables,40004),null);
 assert.throws(()=>validateExtra(tables,{...s,fields:[20002,20002]},view));
});
test('contested and marching armies cannot claim free territory',()=>{
 const s=make(),a=s.armies[0];a.state='savaş bekliyor';assert(!occupy(tables,s,view,1).ok);
 a.march={};assert(!occupy(tables,s,view,1,true).ok);
});
test('resupply checks capacity, time, duplicates and conserves troops after restore',()=>{
 const s=make();for(const n of [0,1.5,5,13])assert(!dispatch(tables,s,view,1,7,n).ok);
 assert(dispatch(tables,s,view,1,7,4).ok);validateExtra(tables,s,view);
 assert(!dispatch(tables,s,view,1,7,1).ok);assert.throws(()=>deliver(s));
 const copy=structuredClone(s);copy.supply.to++;assert.throws(()=>validateExtra(tables,copy,view));
 s.now=s.supply.end;deliver(s);assert.equal(s.armies[0].troops[7],6);assert.equal(s.troops[7],8);
});
import {campaign} from './map-campaign.mjs';
function sandbox(){
 const start={...tables,
  troop:{7:{...tables.troop[7],command_cost:1000}},
  faction:{1:{faction_id:1,open_status:1,effect:[],init_res:'1,500;2,500;3,500;4,500;',init_troops:[[7,20]],initial_buildings:'33,1;'}},
  hero:{2:{heroid:2,is_release:1,command_base:500,command_grow:100}},
  build:{10:{city_type:1,max_level:1},33:{city_type:1,max_level:1}},
  build_level:{1001:{effect:[]},3301:{effect:[[1106,10000,0]]}}};
 const storage={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
 const open=()=>campaign({tables:start,home:10001,heroid:2,level:6,factionId:1,storage});
 const c=open(),id=c.act('createArmy',2,{7:5}).result.id;
 c.act('advance',c.act('march',id,20002,{occupied:true}).result.end);
 return {c,id,open,storage};
}
test('campaign win, one loss, income and mid-transfer reload are atomic',()=>{
 const {c,id,open}=sandbox();
 assert(!c.act('winScenario',id,'infantry','infantry',8).ok);
 assert(c.act('winScenario',id,'infantry','infantry',1).ok);
 assert(!c.act('occupy',id).ok);
 const now=c.realm.view().now;
 assert(c.act('supply',id,7,3).ok);assert(!c.act('march',id,10001).ok);
 const d=open();d.act('advance',now+3600);
 const v=open().realm.view();assert.equal(v.resources.lumber.amount,600);
 assert.equal(v.troops[7],12);assert.equal(v.armies[0].troops[7],7);
 assert.throws(()=>c.act('advance',now+4000),/sekmede/);
});
test('a failed save does not award a field or consume soldiers',()=>{
 const {c,id,storage}=sandbox(),before=c.realm.snapshot();
 storage.setItem=()=>{throw Error('quota')};
 assert.throws(()=>c.act('winScenario',id,'infantry','infantry',1),/quota/);
 assert.deepEqual(c.realm.snapshot(),before);assert.deepEqual(c.territory().fields,[]);
});
// Synthetic event stream, not a damage model or an observed server battle.
function fixture(wid=20002,lost=1){
 const event=(id,...args)=>id.toString(36).padStart(2,'0')+args.join(',');
 return [event(1),event(14,0,2),event(205,0,6),event(14,1,7),event(14,4,9),
  event(415,1,5),event(415,4,2),event(9,1),event(45,4,1,1,12,0,lost,4),event(45,1,2,4,42,0,2,0),
  event(224,1,4,0),event(224,4,0,0),event(117),event(137,wid),event(13)].join('#');
}
test('replay requires matching target, composition and reconciled casualties, never stores raw text',()=>{
 const {c,id,storage,open}=sandbox(),before=c.realm.snapshot();
 for(const text of [fixture(30002),fixture(20002,3),fixture().replace('0e1,7','0e1,8'),fixture()+'#01']){
  assert.throws(()=>c.act('replay',id,text));assert.deepEqual(c.realm.snapshot(),before);
 }
 const r=c.act('replay',id,fixture());assert.equal(r.result.lost,1);
 assert.equal(open().realm.view().armies[0].troops[7],4);assert.equal(open().territory().fields.length,1);
 assert(!storage.value.includes(fixture()));assert.throws(()=>c.act('replay',id,fixture()));
});
