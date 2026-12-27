import assert from 'node:assert/strict';
import test from 'node:test';
import {targetId,nextEvent,encounter,readCampaignTables} from './map-campaign.mjs';
test('campaign map points are 1-based integers within world bounds',()=>{
 assert.equal(targetId(1463,1088),14631088);
 for(const x of [0,-1,NaN,1.5,2144,'12'])assert.throws(()=>targetId(x,1));
});
test('next completion includes training, construction and marching',()=>{
 const view={training:[{end:32}],building:[{end:11}],armies:[{march:null},{march:{end:9}}]};
 assert.equal(nextEvent(view),9);view.armies=[];assert.equal(nextEvent(view),11);
 view.building=[];assert.equal(nextEvent(view),32);view.training=[];assert.equal(nextEvent(view),Infinity);
});
test('experimental report never changes campaign troops',()=>{
 const army={state:'savaş bekliyor',troops:{a:10,b:5}};
 assert.equal(encounter(army,'infantry','ranged',12).status,'experimental');
 assert.deepEqual(army.troops,{a:10,b:5});
 assert.throws(()=>encounter({...army,state:'yolda'},'infantry','ranged',12));
 assert.throws(()=>encounter(army,'infantry','ranged',0));
});
test('reject invalid catalog paths before transport',async()=>{
 const paths=[];
 await assert.rejects(readCampaignTables(async p=>{paths.push(p);return Response.json({tables:[{module:'db_data/cfg/tb_cfg_build.py',path:'../other'}]})}));
 assert.deepEqual(paths,['/contents/catalog/tables/summary.json']);
});
