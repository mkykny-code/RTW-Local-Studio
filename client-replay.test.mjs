import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {missingConditions,ordersNow,secondsToNextOrder,ringPower,gatherSeconds} from './economy-rules.mjs';
import {productionPerHour,stockAfter,distance,skillEffect} from './game-rules.mjs';
// Girdiler rastgele ve yapaydır; sonuçlar özgün istemci işlevlerinin yalıtılmış bir yorumlayıcıda verdiği değerlerdir. Oyun verisi içermez.
// Aynı karşılaştırma gerçek tablolarla 22.441 durumda yapıldı: tools/compare-client-replay.mjs.
const cases=JSON.parse(readFileSync(new URL('./client-replay.json',import.meta.url))),same=(name,f)=>test('original client agrees: '+name,()=>{assert.ok(cases[name].length>=18);for(const [input,want] of cases[name]){const got=f(input);if(typeof want==='number')assert.ok(Math.abs(got-want)<1e-6*Math.max(1,Math.abs(want)),JSON.stringify({input,want,got}));else assert.deepEqual(got,want,JSON.stringify(input))}});
same('conditions',([rows,owned,faction])=>!missingConditions(rows,owned,faction).length);
same('orders',ordersNow);same('nextOrder',secondsToNextOrder);same('power',ringPower);
same('stock',a=>stockAfter(a.stock,productionPerHour(a),a.seconds,a.max));
test('original client agrees: gather time',()=>{let normal=0;for(const [command,rate] of cases.gatherRate){const want=Math.max(60,1800*(1-rate));if(want>60)normal++;assert.ok(Math.abs(gatherSeconds(command)-want)<1e-6)}assert.ok(normal>15)});
same('distance',a=>distance(...a));
same('commander',([,property])=>skillEffect({init_effect_ratio:100,constant_param:0,attribute_param:10},1,1,property));
