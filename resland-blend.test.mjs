import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {openResland,composeTiles,overGround,reslandHeights,loadResland,PACK_REF,TILE,PATCH} from './resland-blend.mjs';
// Yapay haritalar; oyun verisi değildir.
const N=TILE*TILE,M=PATCH*PATCH,hash=b=>createHash('sha256').update(b).digest('hex');
function pack(items){const raw=new Uint8Array(items.length*(N+2*M)),records=items.map((t,i)=>{const at=i*(N+2*M);raw.fill(t.alpha,at,at+N);raw.fill(t.mini??0,at+N,at+N+M);raw.set(t.height??new Uint8Array(M),at+N+M);return {id:t.id,lowest:0,highest:t.highest??0,alpha:at,mini:at+N,height:at+N+M}}),packed=deflateSync(raw);return {raw,packed,catalog:{version:1,path:'catalog/resland-blend.bin.zlib',bytes:raw.length,sha256:hash(raw),packedSha256:hash(packed),records}}}
const solid=(r,g,b)=>{const o=new Uint8Array(N*4);for(let i=0;i<N;i++)o.set([r,g,b,255],i*4);return o},plan={minX:10,minY:20,width:2,height:2},pixel=(d,x,y)=>[...d.slice((y*2*TILE+x)*4,(y*2*TILE+x)*4+4)];
test('alpha keeps the ground visible and overlaps average by alpha, as in 0xeaa3f8',()=>{
 const {catalog,raw}=pack([{id:1,alpha:100},{id:2,alpha:200},{id:3,alpha:0}]),blend=openResland(catalog,raw),tile=id=>({1:solid(200,0,0),2:solid(0,100,0),3:solid(9,9,9)})[id];
 const one=composeTiles(plan,[{x:10,y:20,id:1},{x:10,y:20,id:3},{x:99,y:99,id:1}],tile,blend);assert.deepEqual(pixel(one.data,0,0),[200,0,0,100]);assert.deepEqual(pixel(one.data,TILE,0),[0,0,0,0]);assert.deepEqual(one.missing,[]);
 const two=composeTiles(plan,[{x:11,y:21,id:1},{x:11,y:21,id:2}],tile,blend);assert.deepEqual(pixel(two.data,TILE,TILE),[66,66,0,200]);
 const ground=new Uint8ClampedArray(one.data.length).fill(50);overGround(ground,one.data);assert.deepEqual(pixel(ground,0,0),[Math.round(200*100/255+50*155/255),Math.round(50*155/255),Math.round(50*155/255),255]);assert.deepEqual(pixel(ground,TILE,0),[50,50,50,255]);
});
test('a piece without a map or texture is reported, never guessed',()=>{const {catalog,raw}=pack([{id:1,alpha:255}]),blend=openResland(catalog,raw),r=composeTiles(plan,[{x:10,y:20,id:1},{x:10,y:20,id:7}],()=>null,blend);assert.deepEqual(r.missing,[1,7]);assert.ok(r.data.every(v=>v===0))});
test('heights add to the ground without doubling shared seams',()=>{
 const full=new Uint8Array(M).fill(255),{catalog,raw}=pack([{id:1,alpha:255,highest:150,height:full},{id:2,alpha:255,highest:0,height:full}]),blend=openResland(catalog,raw),pieces=[{x:10,y:20,id:1},{x:11,y:20,id:1},{x:10,y:21,id:2}],h=reslandHeights(plan,pieces,blend);
 assert.equal(h.width,33);assert.equal(h.data[5*33+16],150);assert.equal(h.data[0],150);assert.equal(h.data[20*33+3],0);assert.equal(h.raised,2);const base=new Float32Array(33*33).fill(10);assert.equal(reslandHeights(plan,pieces,blend,base).data[0],160);assert.equal(reslandHeights(plan,pieces,blend,base).data[32*33],10);assert.equal(reslandHeights(plan,[pieces[0],{...pieces[0]}],blend).data[0],300);
});
test('damaged catalogues are refused',()=>{const {catalog,raw}=pack([{id:1,alpha:1}]);for(const bad of [null,{...catalog,version:2},{...catalog,bytes:1},{...catalog,path:'x'},{...catalog,records:[...catalog.records,...catalog.records]},{...catalog,records:[{...catalog.records[0],height:raw.length}]},{...catalog,records:[{...catalog.records[0],highest:-1}]}])assert.throws(()=>openResland(bad,raw));assert.throws(()=>reslandHeights(plan,[],new Map(),new Float32Array(3)))});
test('loader verifies both hashes and returns null when the pack is absent',async()=>{
 const p=pack([{id:1,alpha:5}]),serve=(files)=>async path=>{const b=files[path.replace('/contents/','').replace('?ref='+PACK_REF,'')];return b?{ok:true,status:200,json:async()=>({encoding:'base64',content:Buffer.from(b).toString('base64')})}:{ok:false,status:404}},files={'catalog/resland-blend.json':Buffer.from(JSON.stringify(p.catalog)),'catalog/resland-blend.bin.zlib':p.packed};
 assert.equal((await loadResland(serve(files))).get(1).alpha[0],5);assert.equal(await loadResland(serve({})),null);assert.equal(await loadResland(async()=>{throw Error('GitHub HTTP 404; anahtar yetkilerini kontrol et')}),null);await assert.rejects(loadResland(async()=>{throw Error('GitHub HTTP 403; anahtar')}),/403/);const broken=Buffer.from(p.packed);broken[broken.length-1]^=1;await assert.rejects(loadResland(serve({...files,'catalog/resland-blend.bin.zlib':broken})),/SHA/);await assert.rejects(loadResland(async()=>({ok:false,status:500})),/500/);
});
