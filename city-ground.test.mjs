import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as G from './city-ground.mjs';
import {cityPlacement} from './city-placement.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),W=5,H=5,points=81*81,SIZE=25*(32768+4096)+points*2;
const solid=Buffer.from([0xfc,0xfd,255,255,255,255,255,255,0,128,0,64,0,32,255,255]); // boş blok: tek renk 128,64,32,255
function pack({high=500,edge=0}={}){
 const raw=Buffer.alloc(SIZE);for(let i=0;i<25*2048;i++)solid.copy(raw,i*16);const h=25*32768;raw.fill(255,h,h+points);
 for(let y=0;y<81;y++)for(let x=0;x<81;x++)raw[h+points+y*81+x]=x&&y&&x<80&&y<80?255:edge;raw.fill(200,h+points*2);
 const packed=deflateSync(raw),record={path:'catalog/city-ground/55005.bin.zlib',packedSha256:sha(packed),sha256:sha(raw),bytes:SIZE,facade:55005,name:'x',width:W,height:H,dx:0,dy:0,low:0,high,water:false};
 return {record,packed,catalog:{format:'rtw-city-ground-1',cities:[record],frames:[]}};
}
const serve=(p,over={})=>async path=>{assert.ok(!path.startsWith('/contents/')||path.endsWith('?ref='+G.CITY_GROUND_REF),path);const files={[G.CATALOG]:Buffer.from(JSON.stringify(p.catalog)),[p.record.path]:p.packed,...over},b=files[path.replace('/contents/','').replace('?ref='+G.CITY_GROUND_REF,'')];return b?{ok:true,status:200,json:async()=>({encoding:'base64',content:b.toString('base64')})}:{ok:false,status:404}};
const erebor={x:1091,y:1689,facade:55005};
test('paket okunur, bölünür ve iki SHA doğrulanır',async()=>{const p=pack(),g=await G.loadCityGround(serve(p),55005,'9bf15270');assert.equal(g.texture.length,25*32768);assert.equal(g.heights[0],255);assert.equal(g.weights[0],0);assert.equal(g.alpha.length,320*320);assert.equal(g.alpha[0],200);assert.equal(g.frame,null);
 const bad=pack();bad.record.sha256='0'.repeat(64);await assert.rejects(G.loadCityGround(serve(bad),55005),/SHA/);const torn=pack();torn.packed[40]^=1;await assert.rejects(G.loadCityGround(serve(torn),55005),/SHA/)});
test('paket veya kayıt yoksa null döner; 404 hatası da aynıdır',async()=>{assert.equal(await G.loadCityGround(async()=>({ok:false,status:404}),55005),null);assert.equal(await G.loadCityGround(async()=>{throw Error('GitHub HTTP 404; x')},55005),null);assert.equal(await G.loadCityGround(serve(pack()),22033),null);await assert.rejects(G.loadCityGround(async()=>({ok:false,status:403}),55005),/403/)});
test('bozuk kayıt reddedilir',()=>{const {record}=pack();for(const bad of [{width:0},{dx:4},{low:9,high:1},{path:'catalog/x'},{bytes:3}])assert.throws(()=>G.checkRecord({...record,...bad}))});
test('kare yerleşimi: Erebor 5×5, Osgiliath 7×7 ve bir kare güneybatı kayması',()=>{
 assert.deepEqual(G.groundRect(erebor,[1090,1688]),{x0:-2.5,x1:2.5,z0:-2.5,z1:2.5,width:5,height:5});
 assert.deepEqual(cityPlacement(1473,1115,55015).landscape,{left:1470,bottom:1112,width:7,height:7});assert.deepEqual(G.groundRect({x:1473,y:1115,facade:55015},[1472,1114]),{x0:-3.5,x1:3.5,z0:-3.5,z1:3.5,width:7,height:7});assert.equal(G.groundRect({x:100,y:100,facade:22033},[99,99]),null);
});
test('yükseklik MODIFY kuralıyla karışır: kenarda zemin, içeride 500/320 kare',()=>{const {record}=pack(),g={record,heights:new Uint8Array(points).fill(255),weights:Uint8Array.from({length:points},(_,i)=>i%81&&i>=81&&i%81<80&&i<80*81?255:0)},r=G.groundRect(erebor,[1090,1688]);
 const flat=G.groundHeights(g,r),hill=G.groundHeights(g,r,(x,z)=>x);assert.equal(flat[0],0);assert.ok(Math.abs(flat[40*81+40]-500/320)<1e-6);assert.ok(Math.abs(hill[0]+2.5)<1e-6);assert.ok(Math.abs(hill[40*81+40]-500/320)<1e-6)});
test('örgü: satır 0 güneyde, üçgenler yukarı bakar',()=>{const {record}=pack(),r=G.groundRect(erebor,[1090,1688]),{position:p,uv,index}=G.groundGeometry(record,r,new Float32Array(points));assert.deepEqual([...p.subarray(0,3)],[-2.5,0,2.5]);assert.deepEqual([...p.subarray(p.length-3)],[2.5,0,-2.5]);assert.deepEqual([uv[0],uv[1],uv.at(-1)],[0,0,1]);
 const [a,b,c]=[0,1,2].map(k=>p.subarray(index[k]*3,index[k]*3+3)),u=[b[0]-a[0],b[2]-a[2]],v=[c[0]-a[0],c[2]-a[2]];assert.ok(u[1]*v[0]-u[0]*v[1]>0)});
test('atlas sol yarıyı renge, sağ yarıyı normale ayırır',async()=>{const g=await G.loadCityGround(serve(pack()),55005),a=await G.decodeAtlas(g,async()=>{});assert.deepEqual([a.width,a.height],[1280,1280]);assert.deepEqual([...a.color.subarray(0,4)],[128,64,32,255]);assert.deepEqual([...a.normal.subarray(a.normal.length-4)],[128,64,32,255])});
test('ışık istemci ayarındadır ve kuzey sahnede −z olur',()=>{assert.deepEqual(G.LIGHT.dir,[.435,.682,1]);assert.match(G.LIGHT_GLSL,/cityLight=vec3\(0\.435,0\.682,-1\.\)/);assert.equal(G.WATER_LEVEL,-25)});
test('gölgelendirici eki önceki eki korur ve deliği keser',()=>{let called=0;const m={onBeforeCompile(){called++},customProgramCacheKey:()=>'a'};G.clientTerrainLight(m,{cityLit:{value:1},cityHole:{value:1}},{});const s={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <map_fragment>\n#include <colorspace_fragment>'};m.onBeforeCompile(s);assert.equal(called,1);assert.ok(s.uniforms.cityBump&&s.uniforms.cityLit);assert.match(s.fragmentShader,/discard/);assert.match(s.fragmentShader,/cityBump,vMapUv/);assert.equal(m.customProgramCacheKey(),'a|rtw-client-light-1b')});
test('her yerleşik şehrin arazisi şehir boyutundan küçük değildir',()=>{const c=JSON.parse(readFileSync(new URL('./fixtures/v71-regional-catalog.json',import.meta.url))).placements;let n=0;for(const p of c){const a=cityPlacement(p.x,p.y,p.facade);if(!a.landscape)continue;n++;assert.ok(a.landscape.width>=a.width&&a.landscape.height>=a.height,p.name);assert.ok(Math.abs(a.landscape.left+a.landscape.width/2-a.left-a.width/2)<=.5)}assert.equal(n,84)});
