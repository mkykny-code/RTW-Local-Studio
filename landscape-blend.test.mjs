import test from 'node:test';
import assert from 'node:assert/strict';
import {blendHeight,pixelHeight,modifyTerrain,blendTexel} from './landscape-blend.mjs';
test('fuse adds opposite signs and otherwise keeps the larger magnitude',()=>{assert.equal(blendHeight(1,10,-4),6);assert.equal(blendHeight(1,10,4),10);assert.equal(blendHeight(1,-3,-9),-9);assert.equal(blendHeight(1,0,0),0)});
test('bias, assign and filter',()=>{assert.equal(blendHeight(2,3,4),7);assert.equal(blendHeight(3,3,4),4);assert.equal(blendHeight(4,5,-10),5*.75-10*.25);assert.equal(blendHeight(4,20,-10),20);assert.equal(blendHeight(4,2,7),7)});
test('modify is a linear mix by weight and is inert without a weight map',()=>{assert.equal(blendHeight(5,8,100,.25),31);assert.equal(blendHeight(5,8,100,1),100);assert.equal(blendHeight(5,8,100,0),8);assert.equal(blendHeight(5,8,100),8);assert.throws(()=>blendHeight(9,1,1))});
test('pixels map to the configured range and terrain keeps the base where weight is zero',()=>{assert.equal(pixelHeight(255,0,630),630);assert.equal(pixelHeight(0,-20,30),-20);assert.deepEqual([...modifyTerrain(Float32Array.of(7,7),[255,255],[0,255],0,630)],[7,630]);assert.throws(()=>modifyTerrain(null,[1],[],0,1))});
test('overlapping texels average by alpha',()=>{assert.deepEqual(blendTexel([100],255,[0],255),{texel:[50],alpha:255});assert.deepEqual(blendTexel([100],0,[40],80),{texel:[40],alpha:80});assert.deepEqual(blendTexel([100],10,[40],0),{texel:[100],alpha:10})});
