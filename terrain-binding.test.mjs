import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTerrainBinding as resolve} from './terrain-binding.mjs';
const fixture={id:1,status:'verified-runtime',category:'resland',hash:'abcdef12',sha256:'a'.repeat(64),path:'catalog/resland-rgba/resland-abcdef12.png',width:512,height:256};
test('synthetic valid binding',()=>assert.equal(resolve(1,[fixture]),fixture));
test('unknown and experimental mappings rejected',()=>{assert.equal(resolve(2,[fixture]),null);assert.equal(resolve(1,[{...fixture,status:'experimental'}]),null)});
test('duplicates rejected',()=>assert.equal(resolve(1,[fixture,fixture]),null));
test('bad metadata rejected',()=>{for(const change of [{width:500},{path:'other.png'},{sha256:'bad'},{category:'unknown'}])assert.equal(resolve(1,[{...fixture,...change}]),null)});
