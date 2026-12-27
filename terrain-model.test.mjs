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
import {visibilityBatch} from './terrain-model.mjs';
test('compact only visible instances, restore original order after moving the camera',()=>{
 class Matrix4{fromArray(a,i){this.x=a[i]}}
 const sphere={clone:()=>({applyMatrix4:m=>({x:m.x})})};
 const array=new Float32Array(48);array[0]=-9;array[16]=1;array[32]=5;
 const mesh={instanceMatrix:{array,count:3},geometry:{boundingSphere:sphere}};
 const update=visibilityBatch({Matrix4},mesh);
 const cull=f=>update({intersectsSphere:s=>f(s.x)});
 assert.equal(cull(x=>x>0),2);assert.deepEqual([array[0],array[16]],[1,5]);
 mesh.instanceMatrix.needsUpdate=false;cull(x=>x>0);assert.equal(mesh.instanceMatrix.needsUpdate,false);
 assert.equal(cull(()=>false),0);assert.equal(mesh.visible,false);
 assert.equal(cull(()=>true),3);assert(mesh.visible);assert.deepEqual([array[0],array[16],array[32]],[-9,1,5]);
});

test('reject malformed index and UV buffer metadata',()=>{
 const g=geometry();for(const count of [0,NaN,Infinity,1.5,-1]){g.index={...attr(1,[0,1,2]),count};assert(!hasPositions(g));}
 g.index=attr(2,[0,1,2,0]);assert(!hasPositions(g));
 g.index=null;g.attributes.position=attr(3,[]);g.attributes.uv=attr(2,[]);assert(!hasUV(g));
});
