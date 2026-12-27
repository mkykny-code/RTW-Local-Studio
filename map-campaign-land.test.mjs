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
