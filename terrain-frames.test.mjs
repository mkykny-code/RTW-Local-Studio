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
import {resolutionPolicy} from './terrain-frames.mjs';
test('resolution uses consecutive samples, resets on idle and respects bounds',()=>{
 const adapt=resolutionPolicy(1,1.5);
 for(const v of [18,21,null,26,26])assert.equal(adapt(v),1);
 assert.equal(adapt(20),.75);
 for(let i=0;i<6;i++)assert.equal(adapt(18),.75);
 for(let i=0;i<5;i++)assert.equal(adapt(55),.75);
 assert.equal(adapt(55),1);
 for(let i=0;i<18;i++)adapt(58);
 assert.equal(adapt(30),1.5);
 const capped=resolutionPolicy(1,1);
 for(let i=0;i<9;i++)assert.equal(capped(60),1);
});
test('small-screen auto mode steps down only on repeated low cadence and recovers with headroom',()=>{
 const adjust=resolutionPolicy(1,1,true);
 assert.equal(adjust(22),1);assert.equal(adjust(null),1);
 assert.equal(adjust(24),1);assert.equal(adjust(25),.75);
 for(let i=0;i<10;i++)adjust(22);
 assert.equal(adjust(30),.625);
 for(let i=0;i<12;i++)adjust(55);
 assert.equal(adjust(35),1);
});
