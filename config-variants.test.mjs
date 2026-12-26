import test from 'node:test';
import assert from 'node:assert/strict';
import {tableName,classifyFactions,diffTables} from './config-variants.mjs';
test('own copy wins, otherwise the shared table is used',()=>{const have=new Set(['a','a_11']);assert.equal(tableName('a',11,have),'a_11');assert.equal(tableName('a',9001,have),'a');assert.equal(tableName('a',1,have),'a');assert.throws(()=>tableName('a',2,have))});
test('variant is recognised from open factions',()=>{const f=(good,evil,closed=0)=>[...Array(good).fill({side:0,open_status:1}),...Array(evil).fill({side:1,open_status:1}),...Array(closed).fill({side:1,open_status:0})];assert.equal(classifyFactions(f(4,2,2)).kind,1);assert.equal(classifyFactions(f(6,4)).kind,11);assert.equal(classifyFactions(f(4,0,4)).kind,9001)});
test('differences are counted per field',()=>assert.deepEqual(diffTables({1:{a:1,b:2},2:{a:1}},{1:{a:1,b:3},3:{a:1}}),{added:1,removed:1,changed:1,fields:{b:1}}));
