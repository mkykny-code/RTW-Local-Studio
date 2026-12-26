import test from 'node:test';
import assert from 'node:assert/strict';
import {cropWindow,chooseCandidates} from './world-window.mjs';
test('crop preserves row-major byte order and big endian words',()=>{const raw=Uint8Array.from({length:50},(_,i)=>i);assert.deepEqual(cropWindow(raw,5,5,2,2,2,1).codes,[3085,3599,4113,5655,6169,6683,8225,8739,9253]);assert.throws(()=>cropWindow(raw,5,5,2,0,0,1));});
test('candidate selection obeys nearest-first point and model limits',()=>{const g={origin:[1,1],x0:0,y0:0,width:3,height:3,codes:[769,770,771,769,784,770,65535,770,769]};const b=[769,770,771,784].map(code=>({code,candidates:[]}));const r=chooseCandidates(g,b,3,2);assert.equal(r.totalCandidates,8);assert.equal(r.records.length,3);assert.equal(r.models.length,2);assert.equal(r.records[0].code,784);assert.deepEqual(r.records.slice(1).map(x=>x.code),[770,770]);});
test('empty candidate region is valid',()=>{const g={origin:[0,0],x0:0,y0:0,width:1,height:1,codes:[65535]};assert.deepEqual(chooseCandidates(g,[]).records,[]);});

import {nextRegion} from './world-window.mjs';
test('neighbor windows overlap and clamp at map edges',()=>{assert.deepEqual(nextRegion([100,100],1,0),{x:112,y:101});assert.deepEqual(nextRegion([15,15],-1,-1),{x:12,y:12});assert.equal(nextRegion([11,11],-1,0),null);assert.throws(()=>nextRegion([100,100],0,0))});
