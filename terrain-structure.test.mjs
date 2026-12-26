import test from 'node:test';
import assert from 'node:assert/strict';
import {pieceNumber,buildVariantIndex,placeStructure} from './terrain-structure.mjs';
const recs=(base,n)=>n===1?[{id:base}]:Array.from({length:n*n},(_,i)=>({id:base+i+1}));
const index=buildVariantIndex([...recs(2012100,1),...recs(2012400,3),...recs(2016100,2),...recs(2019100,4)]).index;
const offsets=(base,size)=>placeStructure({x:100,y:200,base,size},index).map(p=>[p.record.id-base,p.x-100,p.y-200,p.core]);
test('pieces run left to right, then down',()=>{assert.equal(pieceNumber(0,0,1),0);assert.equal(pieceNumber(1,0,4),2);assert.equal(pieceNumber(0,1,4),5);assert.equal(pieceNumber(3,3,4),16);assert.equal(pieceNumber(4,0,4),null);assert.equal(pieceNumber(0,0,5),null)});
test('1×1 and 2×2 structures without a ring',()=>{assert.deepEqual(offsets(2012100,1),[[0,0,0,true]]);assert.deepEqual(offsets(2016100,2),[[1,0,0,true],[2,1,0,true],[3,0,1,true],[4,1,1,true]])});
test('3×3 and 4×4 textures add a one-cell ring around the footprint',()=>{
 const a=offsets(2012400,1);assert.deepEqual(a[0],[1,-1,-1,false]);assert.deepEqual(a[4],[5,0,0,true]);assert.deepEqual(a[8],[9,1,1,false]);
 const b=offsets(2019100,2);assert.deepEqual(b[0],[1,-1,-1,false]);assert.deepEqual(b.filter(p=>p[3]).map(p=>p[0]),[6,7,10,11]);assert.deepEqual(b[15],[16,2,2,false]);
});
test('impossible footprints, incomplete and duplicate groups fail closed',()=>{assert.equal(placeStructure({x:1,y:1,base:2019100,size:1},index),null);assert.equal(placeStructure({x:1,y:1,base:2012400,size:2},index),null);assert.equal(placeStructure({x:1,y:1,base:5,size:1},index),null);assert.deepEqual(buildVariantIndex(recs(2019100,4).slice(1)).rejected,[2019100]);assert.throws(()=>buildVariantIndex([{id:1},{id:1}]))});
