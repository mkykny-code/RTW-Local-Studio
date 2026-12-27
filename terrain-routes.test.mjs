import test from 'node:test';
import assert from 'node:assert/strict';
import {roadMesh,roadMask,shoreMesh} from './terrain-routes.mjs';
test('road endpoints meet through a three-way junction, without diagonal links',()=>{
 const r=Array(529).fill(255);
 r[264]=123;r[263]=110;r[265]=115;r[287]=105;
 assert.equal(roadMask(r[264]),7);
 const {verts,indices}=roadMesh(r);
 assert(indices.length>0);assert.equal(Math.min(...verts),-1.125);assert.equal(Math.max(...verts),1.125);
 assert.equal(roadMask(255),0);assert.equal(roadMask(109),0);
 r.fill(255);r[264]=101;assert.equal(roadMesh(r).indices.length,0);
});
test('water contours respect unknown codes, tile bounds, north and full coverage',()=>{
 const a=Array(625).fill(255);a[337]=11;
 const {verts}=shoreMesh(a);assert(verts.length>0);assert(verts.filter((_,i)=>i%3===2).every(z=>z<=-.5));
 assert.equal(shoreMesh(a.fill(9)).indices.length,0);
 const m=shoreMesh(a.fill(1));assert(m.verts.every(n=>Math.abs(n)<=11.5));
 let area=0;
 for(let i=0;i<m.indices.length;i+=3){
  const [u,v,w]=m.indices.slice(i,i+3).map(k=>k*3),d=m.verts;
  area+=((d[v+2]-d[u+2])*(d[w]-d[u])-(d[v]-d[u])*(d[w+2]-d[u+2]))/2;
 }
 assert.equal(area,529);
});
