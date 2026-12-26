import test from 'node:test';
import assert from 'node:assert/strict';
import {cropWindow,chooseCandidates} from './world-window.mjs';
test('crop reads x-major rasters into row-major windows and big endian words',()=>{const raw=Uint8Array.from({length:50},(_,i)=>i);assert.deepEqual(cropWindow(raw,5,5,2,2,2,1).codes,[3085,5655,8225,3599,6169,8739,4113,6683,9253]);assert.throws(()=>cropWindow(raw,5,5,2,0,0,1));});
test('candidate selection obeys nearest-first point and model limits',()=>{const g={origin:[1,1],x0:0,y0:0,width:3,height:3,codes:[769,770,771,769,784,770,65535,770,769]};const b=[769,770,771,784].map(code=>({code,candidates:[]}));const r=chooseCandidates(g,b,3,2);assert.equal(r.totalCandidates,8);assert.equal(r.records.length,3);assert.equal(r.models.length,2);assert.equal(r.records[0].code,784);assert.deepEqual(r.records.slice(1).map(x=>x.code),[770,770]);});
test('empty candidate region is valid',()=>{const g={origin:[0,0],x0:0,y0:0,width:1,height:1,codes:[65535]};assert.deepEqual(chooseCandidates(g,[]).records,[]);});

import {nextRegion} from './world-window.mjs';
test('neighbor windows overlap and clamp at map edges',()=>{assert.deepEqual(nextRegion([100,100],1,0),{x:112,y:101});assert.deepEqual(nextRegion([15,15],-1,-1),{x:12,y:12});assert.equal(nextRegion([11,11],-1,0),null);assert.throws(()=>nextRegion([100,100],0,0))});

import {overviewTargetToRegion} from './world-window.mjs';
test('overview camera coordinates roundtrip and clamp at edges',()=>{for(const [x,y] of [[1463,1088],[1151,1331],[12,2132]])assert.deepEqual(overviewTargetToRegion((x-.5)/2143*100-50,50-(y-.5)/2143*100),{x,y});assert.deepEqual(overviewTargetToRegion(-50,-50),{x:12,y:2132});assert.throws(()=>overviewTargetToRegion(NaN,0))});

import {panRegion,shiftCameraPose} from './world-window.mjs';
test('drag recenters region and preserves camera offset at exact raster shift',()=>{const p=panRegion([1462,1087],6.4,-5.8);assert.deepEqual(p,{x:1469,y:1094,dx:6,dy:6});assert.deepEqual(shiftCameraPose({position:[6,13,6],target:[6,0,-6]},p.dx,p.dy),{position:[0,13,12],target:[0,0,0]});assert.equal(panRegion([11,11],-8,8),null);assert.deepEqual(panRegion([2129,2129],9,-9),{x:2132,y:2132,dx:2,dy:2})});

import {groundTextureTransform} from './world-window.mjs';
test('overlapping regional windows produce same world UV modulo repeat',()=>{const fract=v=>v-Math.floor(v),sample=(x0,y0,x,z)=>{const t=groundTextureTransform(x0,y0);return [fract((x-x0+.5)/23*t.repeat[0]+t.offset[0]),fract(((z-y0+.5)/23)*t.repeat[1]+t.offset[1])]};for(const [x,z] of [[1462,1087],[1466,1090],[1459,1085]]){const a=sample(1451,1076,x,z),b=sample(1457,1082,x,z);for(let i=0;i<2;i++)assert.ok(Math.min(Math.abs(a[i]-b[i]),1-Math.abs(a[i]-b[i]))<1e-9)}assert.throws(()=>groundTextureTransform(0,0,0))});

test('camera pan follows all four cardinal directions',()=>{for(const [x,z,dx,dy] of [[7,0,7,0],[-7,0,-7,0],[0,-7,0,7],[0,7,0,-7]]){const p=panRegion([100,100],x,z);assert.deepEqual(p,{x:101+dx,y:101+dy,dx,dy});assert.deepEqual(shiftCameraPose({position:[x,13,z+12],target:[x,0,z]},dx,dy),{position:[0,13,12],target:[0,0,0]});}});

test('north-oriented UV preserves original world texture phase',()=>{const t=groundTextureTransform(100,200);const rate=8/23;for(const y of [200,211,222]){const v=(y-200+.5)/23;const phase=v*t.repeat[1]+t.offset[1];const original=-(y)*rate;assert.ok(Math.abs(phase-original-Math.round(phase-original))<1e-9);}});

import {buttonCameraPose} from './world-window.mjs';
test('region buttons preserve camera target in all four directions',()=>{const pose={position:[2,13,12],target:[0,0,0]};for(const [dx,dy] of [[11,0],[-11,0],[0,11],[0,-11],[2,-3]])assert.deepEqual(buttonCameraPose(pose,dx,dy),pose);});
