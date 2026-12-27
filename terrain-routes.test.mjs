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
test('all four bends preserve upward winding and share their entire cross-section',()=>{
 for(const [code,h,v] of [[132,1,1],[130,-1,1],[133,1,-1],[131,-1,-1]]){
  const cells=Array(529).fill(255);
  cells[264]=code;cells[264+h]=h>0?115:110;cells[264+23*v]=v>0?105:100;
  const {verts,indices}=roadMesh(cells);
  const x=i=>verts[i*3],z=i=>verts[i*3+2];
  assert.equal(indices.length/3,32+2*20);
  for(let i=0;i<indices.length;i+=3){
   const [a,b,c]=indices.slice(i,i+3);
   assert((z(b)-z(a))*(x(c)-x(a))-(x(b)-x(a))*(z(c)-z(a))>0);
  }
  const ids=Array.from({length:verts.length/3},(_,i)=>i);
  for(const k of [-.125,0,.125]){
   assert.equal(ids.filter(i=>x(i)===h*.5&&z(i)===k).length,1);
   assert.equal(ids.filter(i=>z(i)===-v*.5&&x(i)===k).length,1);
  }
 }
});
