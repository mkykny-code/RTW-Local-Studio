import test from 'node:test';
import assert from 'node:assert/strict';
import {hasPositions,hasUV} from './terrain-model.mjs';
const attr=(itemSize,values)=>({itemSize,count:values.length/itemSize,getX:i=>values[i*itemSize],getY:i=>values[i*itemSize+1],getZ:i=>values[i*itemSize+2]});
const geometry=()=>({attributes:{position:attr(3,[0,0,0,1,0,0,0,1,0]),uv:attr(2,[-1,0,1,0,1,2])},index:attr(1,[0,1,2])});
test('reject an invalid vertex or index before upload',()=>{
 const g=geometry();assert(hasPositions(g));g.index=attr(1,[0,1,3]);assert(!hasPositions(g));
 g.index=null;g.attributes.position=attr(3,[1,NaN,2]);assert(!hasPositions(g));
});
test('neutral geometry remains usable when UVs cannot be sampled',()=>{
 const g=geometry();assert(hasUV(g));
 for(const uv of [null,attr(2,[1,2]),attr(2,[1,2,3,4,NaN,5])]){
  g.attributes.uv=uv;assert(!hasUV(g));assert(hasPositions(g));
 }
});
