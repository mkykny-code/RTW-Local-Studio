import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {stitch,joinAlpha,buildGeometry,objectNormals,loadMountDoom,terrainHeights,SIZE} from './mount-doom.mjs';
import {loadRegionalFacade} from './regional-facade.mjs';
const tile=(w,f)=>{const data=new Uint8Array(w*w*4);for(let y=0;y<w;y++)for(let x=0;x<w;x++)data.set([f(x,y),f(x,y),f(x,y),255],(y*w+x)*4);return {width:w,height:w,data}};
const heights=()=>Array.from({length:81},(_,i)=>tile(17,(x,y)=>(i%9*16+x+Math.floor(i/9)*16+y)>>1));
test('tiles are joined row by row and a broken seam is rejected',()=>{const t=heights(),h=stitch(t);assert.equal(h[0],0);assert.equal(h[SIZE*SIZE-1],144);assert.equal(h[20],10);t[40].data[0]^=8;assert.throws(()=>stitch(t),/dikişi/);assert.throws(()=>stitch(t.slice(1)))});
test('missing alpha tile is interpolated from its own small mask only',()=>{const full=Array.from({length:81},()=>tile(64,()=>200));full[57]=null;const mini=[];mini[57]=tile(17,()=>80);const a=joinAlpha(full,mini);assert.equal(a[(6*64+5)*576+3*64+5],80);assert.equal(a[0],200);assert.throws(()=>joinAlpha(full,[]),/57/)});
test('geometry is 9 cells wide, peak is 630/320 cells and faces look up',()=>{const h=new Uint8Array(SIZE*SIZE);h[0]=h[1]=255;const w=new Uint8Array(SIZE*SIZE).fill(255);w[1]=51;const g=buildGeometry(terrainHeights(h,w));assert.ok(Math.abs(g.position[4]-1.96875/5)<1e-6);assert.equal(terrainHeights(h,w,new Float32Array(SIZE*SIZE).fill(10))[1],Math.fround(134));assert.ok(Math.abs(g.position[1]-1.96875)<1e-6);assert.equal(g.position[0],-4.5);assert.equal(g.position.at(-1),4.5);assert.equal(g.index.length/3,41472);const flat=buildGeometry(new Uint8Array(SIZE*SIZE),2),p=i=>[...flat.position.slice(flat.index[i]*3,flat.index[i]*3+3)],[a,b,c]=[p(0),p(1),p(2)];assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0);assert.equal(flat.index.length/3,10368)});
test('normal channels become x, up, z',()=>assert.deepEqual([...objectNormals(Uint8Array.from([1,2,3,4]))],[1,3,2,255]));
const hash=k=>createHash('sha256').update(k).digest('hex'),rec=(kind,tile)=>({kind,tile,sha256:hash(kind),path:'catalog/terrain-morihuoshan/morihuoshan_dimian_'+kind+'_'+tile+'.png'});
const catalog=()=>({records:Array.from({length:81},(_,i)=>[rec('height',i),rec('weight_mini',i),rec('alpha_mini',i),...(i===57?[]:[rec('alpha',i)])]).flat()}),mosaic={path:'catalog/terrain-morihuoshan-mosaic.png',sha256:hash('mosaic'),width:4608,height:2304};
test('region loader returns terrain instead of the placeholder box and loads it once',async()=>{
 const calls=[],index={placements:[{x:1535,y:1224,wid:15351224,facade:99021,meshHash:'78a61c60'}],models:[{facade:99021,meshHash:'78a61c60',uv:{path:'catalog/uv-extra-preview/78a61c60.glb',sha256:hash('box')},slots:[]}]};let corrupt=true;
 const request=async p=>{calls.push(p);const kind=p.match(/_dimian_(.+)_\d+\.png$/)?.[1]||'mosaic';return {ok:true,json:async()=>p.endsWith('facade-index.json')?index:p.endsWith('terrain-morihuoshan.json')?catalog():p.endsWith('mosaic.json')?mosaic:{encoding:'base64',content:Buffer.from(corrupt?'bad':kind).toString('base64')}}};
 const decode=async b=>Buffer.from(b).toString()==='alpha'?tile(64,()=>9):tile(17,()=>7);
 await assert.rejects(loadRegionalFacade(request,[1534,1223],null,decode),/SHA/);corrupt=false;calls.length=0;
 const r=await loadRegionalFacade(request,[1534,1223],null,decode);assert.equal(r.mountDoom.heights[5],7);assert.equal(r.mountDoom.alpha[0],9);assert.deepEqual(r.mountDoom.substituted,[57]);assert.equal(r.glb,undefined);assert.ok(!calls.some(p=>p.endsWith('.glb')));
 const before=calls.length;await loadRegionalFacade(request,[1530,1220],null,decode);assert.equal(calls.length,before)});
test('weight map is mandatory',async()=>{const c=catalog();c.records=c.records.filter(r=>r.kind!=='weight_mini'||r.tile!==3);await assert.rejects(loadMountDoom(c,mosaic,async r=>r,async()=>0),/eksik/)});
test('foreign paths and missing tiles are refused',async()=>{const c=catalog();c.records[0].path='catalog/other.png';await assert.rejects(loadMountDoom(c,mosaic,async r=>r,async()=>0),/kataloğu/);const d=catalog();d.records.shift();await assert.rejects(loadMountDoom(d,mosaic,async r=>r,async()=>0),/eksik/)});
test('north-up scene flips rows, keeps faces and normals pointing up',()=>{
 const surface=new Float32Array(SIZE*SIZE);for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)surface[y*SIZE+x]=y*3+x;const a=buildGeometry(surface,16),b=buildGeometry(surface,16,true),n=a.position.length/3;
 for(let k=0;k<n;k++){assert.equal(b.position[k*3],a.position[k*3]);assert.equal(b.position[k*3+1],a.position[k*3+1]);assert.ok(Math.abs(b.position[k*3+2]+a.position[k*3+2])<1e-6)}assert.deepEqual(b.uv,a.uv);
 for(const g of [a,b])for(let k=0;k<g.index.length;k+=3){const p=i=>[0,1,2].map(j=>g.position[g.index[k+i]*3+j]),[A,B,C]=[p(0),p(1),p(2)],u=B.map((v,i)=>v-A[i]),v=C.map((x,i)=>x-A[i]);assert.ok(u[2]*v[0]-u[0]*v[2]>0)}
 assert.deepEqual([...objectNormals(Uint8Array.of(10,20,30,0),true)],[10,30,235,255]);assert.deepEqual([...objectNormals(Uint8Array.of(10,20,30,0))],[10,30,20,255]);
});
