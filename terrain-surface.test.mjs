import test from 'node:test';
import assert from 'node:assert/strict';
import {surfaceSampler} from './terrain-surface.mjs';
import {regionalRelief,variantIndex} from './terrain-preview.mjs';
test('plane sampling follows mesh triangles, north orientation and last vertex',()=>{
 const d=new Float32Array(185**2);d[0]=4;d[1]=1;d[185]=3;d[186]=10;d[d.length-1]=7;
 const sample=surfaceSampler({side:185,data:d});
 assert.equal(sample(-11.5,-11.5),4);
 assert.equal(sample(-11.5+1/16,-11.5+1/16),2);
 assert.equal(sample(-11.5+3/32,-11.5+3/32),6);
 assert.equal(sample(11.5,11.5),7);assert.equal(sample(12,0),0);
 d[1]=NaN;assert.equal(surfaceSampler({side:185,data:d}),null);
});
test('boundary heights include a neighbour even without a loaded colour tile',()=>{
 const [base,model]=[...variantIndex].find(([,m])=>m.n===1);
 const blend=new Map([[model.pieces.get(0).id,{lowest:320,highest:320,height:new Uint8Array(289)}]]);
 const structures=[{x:24,y:12,size:1,base}];
 const left=regionalRelief({structures},{minX:1,minY:1},blend);
 const right=regionalRelief({structures},{minX:12,minY:1},blend);
 assert.equal(left.data[92*185+184],1);
 assert.equal(left.data[92*185+184],right.data[92*185+96]);
});
import {reliefIndices} from './terrain-surface.mjs';
test('flat tile simplification preserves full perimeter and winding, even next to a peak',()=>{
 const grid={side:185,data:new Float32Array(185**2)};
 assert.equal(reliefIndices(grid).length/3,529*32);
 grid.data[8*185+8]=1;
 const ids=reliefIndices(grid);assert.equal(ids.length/3,525*32+4*128);
 const edges=new Map();
 let area=0;
 for(let i=0;i<ids.length;i+=3){
  const [a,b,c]=ids.slice(i,i+3);
  const twice=(Math.floor(b/185)-Math.floor(a/185))*(c%185-a%185)-(b%185-a%185)*(Math.floor(c/185)-Math.floor(a/185));
  assert(twice>0);area+=twice/2;
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
   const k=Math.min(u,v)*40000+Math.max(u,v);edges.set(k,(edges.get(k)||0)+1);
  }
 }
 assert.equal(area,184**2);
 assert.equal([...edges.values()].filter(n=>n===1).length,184*4);
 assert([...edges.values()].every(n=>n<=2));
});
