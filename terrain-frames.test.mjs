import {frameMeter} from './terrain-frames.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
test('counts intervals between actual draws and excludes idle time',()=>{
 const tick=frameMeter();
 assert.equal(tick(0),null);
 for(let t=20;t<500;t+=20)assert.equal(tick(t),undefined);
 assert.deepEqual(tick(500),{fps:50,ms:20});
 assert.equal(tick(1900),null);
 for(let t=1940;t<2420;t+=40)tick(t);
 assert.deepEqual(tick(2420),{fps:25,ms:40});
});
test('duplicate and reversed timestamps reset the sample',()=>{
 const tick=frameMeter();
 for(const t of [300,300,100,NaN])assert.equal(tick(t),null);
 assert.equal(tick(200),undefined);
});
