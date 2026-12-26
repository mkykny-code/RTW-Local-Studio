import test from 'node:test';
import assert from 'node:assert/strict';
import {readTerrainResource as read} from './terrain-raster.mjs';
const raw=new Uint8Array([22,0,31,0,12,0,127,17,11,0,127,16,44,0,127,1,127,0]);
test('x-major direct resource',()=>assert.deepEqual(read(raw,1,2,3),{x:1,y:2,rid:31,special:false}));
test('special code preserved',()=>assert.equal(read(raw,2,2,3).special,true));
test('redirect high nibble x',()=>assert.deepEqual(read(raw,2,3,3),{x:1,y:3,rid:12,special:true}));
test('redirect low nibble y',()=>assert.deepEqual(read(raw,3,2,3),{x:3,y:1,rid:44,special:false}));
test('invalid or self redirect rejected',()=>{assert.equal(read(raw,2,1,3),null);assert.equal(read(raw,3,3,3),null);assert.equal(read(raw,0,1,3),null);});
