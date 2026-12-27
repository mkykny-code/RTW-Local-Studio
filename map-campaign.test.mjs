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
import {traceEncounter,extraNames,battleTables} from './map-campaign-battle.mjs';
test('turn inspection only applies to a waiting army, without advancing a march',()=>{
 const army={state:'yolda',hero:1,troops:{7:12}};
 assert.throws(()=>traceEncounter({army,level:1}),/hedefe/);
 assert.equal(army.state,'yolda');
});
test('campaign shares the loaded hero and troop tables with the lazy combat editor',async()=>{
 const base={hero:{1:{}},troop:{7:{}}};
 const rows=extraNames.map((n,i)=>({module:'db_data/cfg/tb_cfg_'+n+'.py',path:'catalog/tables/table-0000000'+i+'.json',rows:1,status:'read'}));
 const request=async path=>Response.json(path.endsWith('summary.json')?{tables:rows}:{rows:{1:{}},status:'read'});
 const result=await battleTables(request,base,'tr');
 assert.equal(result.hero,base.hero);assert.equal(result.troop,base.troop);
 for(const k of extraNames)assert.deepEqual(result[k],{1:{}});
});
test('load title and sub-effect translations from multiple_effect using the catalog key map',async()=>{
 const rows=['db_data/cfg','locale/cfg/tr'].map((folder,i)=>({module:folder+'/tb_cfg_multiple_effect.py',path:'catalog/tables/table-0000000'+i+'.json',rows:1,status:'read'}));
 const request=async path=>Response.json(path.endsWith('summary.json')?{tables:rows}:path.endsWith('1.json')?{rows:{12:['desc','Etki adı']},keyMap:{name:1},status:'read'}:{rows:{12:{name:'base'}},status:'read'});
 const result=await readCampaignTables(request,'tr',['multiple_effect']);
 assert.equal(result.multiple_effect[12].name,'Etki adı');
});

import {inspectConquest} from './map-campaign-report.mjs';
test('conquest report rejects malformed army records before parsing',()=>{
 const army={state:'savaş bekliyor',at:14631088,hero:1,troops:{7:5}};
 for(const patch of [{at:NaN},{hero:0},{troops:null},{troops:[]},{troops:{}},{troops:{7:-1}},{troops:{7:1.5}}])assert.throws(()=>inspectConquest('invalid',{...army,...patch},50),/Ordu veya komutan/);
 assert.throws(()=>inspectConquest('invalid',army,NaN),/Ordu veya komutan/);
});
