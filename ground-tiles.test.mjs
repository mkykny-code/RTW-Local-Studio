import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {openGround,loadGround,planGround,composeGround,tileIndex,overlayPiece,biomeOf} from './ground-tiles.mjs';
import {TILE,PACK_REF} from './resland-blend.mjs';
// Yapay dokular: renk (tür·10, dilim, 0), normal (tür, dilim, 200). Oyun verisi değildir.
const N=TILE*TILE,hash=b=>createHash('sha256').update(b).digest('hex'),parts=[];let size=0;const put=b=>{const at=size;parts.push(b);size+=b.length;return at},fill=(r,g,b)=>{const o=new Uint8Array(N*3);for(let i=0;i<N;i++)o.set([r,g,b],i*3);return o};
const tiles=[];for(let type=1;type<=5;type++)for(let index=0;index<16;index++)tiles.push({type,index,color:put(fill(type*10,index,0)),normal:put(fill(type,index,200))});const masks=Array.from({length:9},(_,i)=>put(new Uint8Array(N).fill(i===4?255:i*10)));
const raw=new Uint8Array(Buffer.concat(parts)),packed=deflateSync(raw),catalog={version:1,path:'catalog/ground-tiles.bin.zlib',bytes:raw.length,sha256:hash(raw),packedSha256:hash(packed),tiles,masks},ground=openGround(catalog,raw);
const plan={minX:5,minY:9,width:3,height:3},at=(d,x,y)=>[...d.slice(((y-9)*TILE*3*TILE+(x-5)*TILE)*4,((y-9)*TILE*3*TILE+(x-5)*TILE)*4+4)];
test('tiles repeat every four squares, x along the file row',()=>{assert.deepEqual([[1,1],[2,1],[1,2],[4,4],[5,5],[8,1]].map(p=>tileIndex(...p)),[0,1,4,15,0,3]);assert.equal(overlayPiece(0,0),4);assert.equal(overlayPiece(-1,-1),0);assert.equal(overlayPiece(1,1),8)});
test('zero counts as biome one, outside the map stays unknown',()=>{assert.deepEqual([0,3,null,undefined].map(biomeOf),[1,3,null,null])});
test('only a higher biome spills into its neighbours, with the matching mask piece',()=>{
 const typeAt=(x,y)=>x===6&&y===10?2:1,p=planGround(plan,typeAt);assert.equal(p.overlays.length,8);assert.deepEqual(p.overlays.find(o=>o.x===5&&o.y===9),{x:5,y:9,type:2,piece:0});assert.deepEqual(p.overlays.find(o=>o.x===7&&o.y===10),{x:7,y:10,type:2,piece:5});
 const g=composeGround(plan,typeAt,ground),i=tileIndex(7,10),a=50/255;assert.deepEqual(at(g.data,6,10),[20,tileIndex(6,10),0,255]);assert.deepEqual(at(g.data,7,10),[Math.round(20*a+10*(1-a)),i,0,255]);assert.equal(planGround(plan,(x,y)=>x===6&&y===10?1:2).overlays.length,8);
});
test('a neighbour outside the window still spills in',()=>{assert.equal(planGround({minX:5,minY:9,width:1,height:1},x=>x===4?5:1).overlays.length,3)});
test('normals use the same layout and resource pieces come last',()=>{const g=composeGround(plan,()=>1,ground,'normal');assert.deepEqual(at(g.data,5,9),[1,tileIndex(5,9),200,255]);const full=new Uint8Array(N).fill(255),pic=new Uint8Array(N*4).fill(77),r=composeGround(plan,()=>1,ground,'color',{pieces:[{x:5,y:9,id:1},{x:6,y:9,id:2}],tile:id=>id===1?pic:null,blend:new Map([[1,{alpha:full}]])});assert.deepEqual(at(r.data,5,9),[77,77,77,255]);assert.deepEqual(r.missing,[2]);assert.throws(()=>composeGround(plan,()=>1,ground,'x'))});
test('unknown squares stay transparent and are listed',()=>{const g=composeGround(plan,(x,y)=>x===5?null:3,ground);assert.deepEqual(g.unknown,['5,9','5,10','5,11']);assert.deepEqual(at(g.data,5,9),[0,0,0,0]);assert.equal(at(g.data,6,9)[3],255)});
test('incomplete or damaged packs are refused; a missing pack is null',async()=>{
 for(const bad of [null,{...catalog,version:2},{...catalog,bytes:3},{...catalog,masks:[1]},{...catalog,tiles:tiles.slice(1)},{...catalog,tiles:[...tiles.slice(1),tiles[1]]},{...catalog,tiles:[{...tiles[0],type:6},...tiles.slice(1)]}])assert.throws(()=>openGround(bad,raw));
 const files={'catalog/ground-tiles.json':Buffer.from(JSON.stringify(catalog)),'catalog/ground-tiles.bin.zlib':packed},serve=f=>async p=>{const b=f[p.replace('/contents/','').replace('?ref='+PACK_REF,'')];return b?{ok:true,status:200,json:async()=>({encoding:'base64',content:Buffer.from(b).toString('base64')})}:{ok:false,status:404}};assert.equal((await loadGround(serve(files))).tiles.size,80);assert.equal(await loadGround(serve({})),null);
});
