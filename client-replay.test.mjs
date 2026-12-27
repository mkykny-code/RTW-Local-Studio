import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {missingConditions,ordersNow,secondsToNextOrder,ringPower,gatherSeconds,trainingSeconds} from './economy-rules.mjs';
import * as G from './game-rules.mjs';
import {scalesWithLevel} from './combat-bonuses.mjs';
const {productionPerHour,stockAfter,distance,skillEffect}=G;
// Girdiler rastgele ve yapaydır; sonuçlar özgün istemci işlevlerinin yalıtılmış bir yorumlayıcıda verdiği değerlerdir. Oyun verisi içermez.
// Aynı karşılaştırma gerçek tablolarla 81.193 durumda (22.436 + 49.132 + 9.625) yapıldı: tools/compare-client-replay.mjs.
const cases=JSON.parse(readFileSync(new URL('./client-replay.json',import.meta.url))),same=(name,f)=>test('original client agrees: '+name,()=>{assert.ok(cases[name].length>=18);for(const [input,want] of cases[name]){const got=f(input);if(typeof want==='number')assert.ok(Math.abs(got-want)<1e-6*Math.max(1,Math.abs(want)),JSON.stringify({input,want,got}));else assert.deepEqual(got,want,JSON.stringify(input))}});
same('conditions',([rows,owned,faction])=>!missingConditions(rows,owned,faction).length);
same('orders',ordersNow);same('nextOrder',secondsToNextOrder);same('power',ringPower);
same('stock',a=>stockAfter(a.stock,productionPerHour(a),a.seconds,a.max));
test('original client agrees: gather time',()=>{let normal=0;for(const [command,rate] of cases.gatherRate){const want=Math.max(60,1800*(1-rate));if(want>60)normal++;assert.ok(Math.abs(gatherSeconds(command)-want)<1e-6)}assert.ok(normal>15)});
same('distance',a=>distance(...a));
same('commander',([,property])=>skillEffect({init_effect_ratio:100,constant_param:0,attribute_param:10},1,1,property));
const points=a=>G.vitality(a.stored,a.elapsed,G.vitalityRate(a.add,a.faction),G.vitalityMax(a.ring));
same('vitality',points);same('vitalityWait',a=>G.secondsUntilMove(a.stored,G.vitalityRate(a.add,a.faction),{elapsed:a.elapsed,buff:a.buff}));same('cannotMove',a=>!G.canMove(points(a),a.buff));
same('eventCost',a=>G.eventVitalityCost(...a));same('march',([a,b,s,transfer,ownTerritory])=>G.marchSeconds(a,b,s,{transfer,ownTerritory}));same('reinforce',([a,b,s])=>G.reinforceSeconds(a,b,s/100));
same('unlock',a=>G.titlePointsMissing(...a));same('points',G.freeSkillPoints);same('trainTime',a=>trainingSeconds(...a));same('withLevel',([id,v,l])=>scalesWithLevel(id)?v*l:v);
