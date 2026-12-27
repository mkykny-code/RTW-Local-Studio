import test from 'node:test';
import assert from 'node:assert/strict';
import {candidates,sourceBlob} from './terrain-candidate-index.mjs';
import {planTerrainPreview,terrainCanvasPosition,haloTypeAt,heightPreviewGrid,variantIndex,rejected} from './terrain-preview.mjs';
import {buildTerrainRegion} from './terrain-region.mjs';
const N=60;
const world=list=>{const raw=new Uint8Array(N*N*2),land=new Uint8Array(N*N).fill(1);for(let i=0;i<N*N;i++)raw[2*i]=12;
 for(const [x,y,rid] of list){const s=rid>=60?2:1;for(let dx=0;dx<s;dx++)for(let dy=0;dy<s;dy++){const i=2*((x+dx-1)*N+y+dy-1);raw[i]=dx||dy?127:rid;raw[i+1]=dx*16+dy}}return {raw,land}};
const region=(list,cx=30,cy=30)=>{const w=world(list);return buildTerrainRegion(w.raw,w.land,cx,cy,N)};
const top=p=>new Map(p.pieces.map(q=>[q.x+','+q.y,q.id]));
test('pinned original catalog includes 496 unique candidates',()=>{assert.equal(candidates.length,496);assert.equal(new Set(candidates.map(r=>r.id)).size,496);assert.match(sourceBlob,/^[a-f0-9]{40}$/);for(const r of candidates){assert.match(r.sha256,/^[a-f0-9]{64}$/);assert.equal(r.path,'catalog/resland-rgba/'+r.category+'-'+r.hash+'.png')}});
test('all 88 catalog groups are complete N×N grids',()=>{assert.equal(rejected.length,0);const sizes={};for(const g of variantIndex.values())sizes[g.n]=(sizes[g.n]||0)+1;assert.deepEqual(sizes,{1:36,2:24,3:12,4:16})});
test('a level 9 structure draws all sixteen pieces centred on its 2×2 footprint',()=>{const p=planTerrainPreview(region([[30,30,91]])),t=top(p);assert.equal(p.pieces.length,16);assert.equal(t.get('29,29'),2019101);assert.equal(t.get('30,30'),2019106);assert.equal(t.get('31,30'),2019107);assert.equal(t.get('32,32'),2019116)});
test('rings never cover a neighbouring footprint',()=>{const t=top(planTerrainPreview(region([[30,30,91],[32,30,21],[28,30,24]])));assert.equal(t.get('32,30'),2012100);assert.equal(t.get('28,30'),2012405);assert.equal(t.get('30,30'),2019106)});
test('structures anchored outside the window still reach into it',()=>{assert.equal(top(planTerrainPreview(region([[17,30,91]]))).get('19,30'),2019108);assert.equal(top(planTerrainPreview(region([[42,30,91]]))).get('41,30'),2019105)});
test('broken footprint and unknown family are not drawn',()=>{const w=world([[30,30,91]]);w.raw[2*(30*N+30)]=12;assert.equal(buildTerrainRegion(w.raw,w.land,30,30,N).structures.length,0);const v=world([[30,30,21]]);v.land.fill(9);assert.equal(buildTerrainRegion(v.raw,v.land,30,30,N).structures.length,0)});
test('malformed region is rejected',()=>{const r=region([]);r.cells[1]=r.cells[0];assert.equal(planTerrainPreview(r),null);assert.equal(planTerrainPreview({status:'x'}),null)});
test('texture budget never draws a partial structure and prefers the camera centre',()=>{const r=region([[30,30,21],[34,34,91]]);assert.deepEqual(planTerrainPreview(r,16).chosen.map(c=>c.id),[2012100]);assert.equal(planTerrainPreview(r,17).chosen.length,17);assert.equal(planTerrainPreview(r,129),null)});
test('canvas corners preserve world X and Z orientation',()=>{const p=planTerrainPreview(region([]));assert.deepEqual(terrainCanvasPosition({x:19,y:19},p),[0,0]);assert.deepEqual(terrainCanvasPosition({x:41,y:19},p),[1408,0]);assert.deepEqual(terrainCanvasPosition({x:19,y:41},p),[0,1408])});
test('adjacent windows agree on every shared cell',()=>{const list=[];for(let x=3;x<56;x+=3)for(let y=3;y<56;y+=3)list.push([x,y,[91,24,61,21][(x+y)%4]]);const a=top(planTerrainPreview(region(list,20,30))),b=top(planTerrainPreview(region(list,31,30)));let shared=0;for(let x=20;x<=31;x++)for(let y=19;y<=41;y++){const k=x+','+y;assert.equal(a.get(k),b.get(k));if(a.has(k))shared++}assert.ok(shared>200)});

test('verified halo includes neighbours outside the preview, keeps zero biome and rejects invalid codes',()=>{const p=planTerrainPreview(region([]));const h={minX:p.minX-1,minY:p.minY-1,width:25,types:new Array(625).fill(1)};h.types[0]=0;h.types[1]=5;h.types[25]=9;h.types[624]=null;const at=haloTypeAt({biomeHalo:h},p);assert.equal(at(h.minX,h.minY),1);assert.equal(at(h.minX+1,h.minY),5);assert.equal(at(h.minX,h.minY+1),null);assert.equal(at(h.minX+24,h.minY+24),null);assert.equal(at(h.minX-1,h.minY),null);assert.equal(haloTypeAt({biomeHalo:{...h,minX:h.minX+1}},p),null);assert.equal(haloTypeAt({},p),null)});
test('world coordinate validation rejects invalid cells before atlas allocation',()=>{const r=region([]);r.cells[0]={...r.cells[0],x:0};assert.equal(planTerrainPreview(r),null);r.cells[0]=null;assert.equal(planTerrainPreview(r),null)});

test('resource relief grid preserves endpoints, north orientation and original units',()=>{const n=369,data=new Float32Array(n*n);data[0]=320;data[n-1]=640;data[(n-1)*n]=960;data[n*n-1]=1280;const g=heightPreviewGrid({width:n,height:n,data,raised:1,split:0});assert.equal(g.side,185);assert.equal(g.data[0],3);assert.equal(g.data[184],4);assert.equal(g.data[184*185],1);assert.equal(g.data[g.data.length-1],2);assert.equal(heightPreviewGrid({width:n,height:n,data,raised:0}),null);data[100]=NaN;assert.equal(heightPreviewGrid({width:n,height:n,data,raised:1}),null)});

test('malformed structure anchors are unresolved without contaminating the atlas',()=>{
 const r=region([[30,30,21]]),s=r.structures[0];
 for(const x of [NaN,Infinity,'30',0,30.5]){const p=planTerrainPreview({...r,structures:[{...s,x}]});assert.equal(p.unresolved,1);assert.equal(p.pieces.length,0);}
});
