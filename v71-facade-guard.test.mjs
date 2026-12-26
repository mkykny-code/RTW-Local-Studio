import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRegionalFacade} from './regional-facade.mjs';
const placement={x:10,y:10,wid:1,facade:55004,meshHash:'35156c01'};
const model={facade:55004,meshHash:'35156c01'};
test('unique matching model is selected',()=>assert.equal(selectRegionalFacade({placements:[placement],models:[model]},[9,9]).model,model));
test('duplicate matching models rejected',()=>assert.throws(()=>selectRegionalFacade({placements:[placement],models:[model,{...model}]},[9,9]),/belirsiz/));
test('missing model rejected',()=>assert.throws(()=>selectRegionalFacade({placements:[placement],models:[]},[9,9]),/eksik/));
test('outside region returns null',()=>assert.equal(selectRegionalFacade({placements:[placement],models:[model]},[100,100]),null));

test('duplicate material primitive rejected',async()=>{
 const {loadRegionalFacade}=await import('./regional-facade.mjs');
 const {createHash}=await import('node:crypto');
 const bytes=Buffer.from('fixture'),sha256=createHash('sha256').update(bytes).digest('hex');
 const uv={path:'catalog/uv-preview/35156c01.glb',sha256};
 const texture={facade:55004,hash:'12345678',width:1,height:1,path:'catalog/rgba-preview/12345678.png',sha256};
 const slot={primitive:0,singleTextureCandidate:true,textureHash:texture.hash,texture};
 const index={placements:[placement],models:[{...model,uv,slots:[slot,{...slot}]}]};
 const request=async path=>({ok:true,json:async()=>path.endsWith('regional-facade-index.json')?index:{encoding:'base64',content:bytes.toString('base64')}});
 await assert.rejects(loadRegionalFacade(request,[9,9]),/Tekrarlanan kale yüzeyi/);
});

test('invalid duplicate slots stop before any geometry or texture request',async()=>{
 const {loadRegionalFacade}=await import('./regional-facade.mjs');
 const sha256='a'.repeat(64),uv={path:'catalog/uv-preview/35156c01.glb',sha256};
 const texture={facade:55004,hash:'12345678',width:1,height:1,path:'catalog/rgba-preview/12345678.png',sha256};
 const slot={primitive:0,singleTextureCandidate:true,textureHash:texture.hash,texture};
 let calls=[];
 const index={placements:[placement],models:[{...model,uv,slots:[slot,{...slot}]}]};
 const request=async path=>{calls.push(path);return {ok:true,json:async()=>index}};
 await assert.rejects(loadRegionalFacade(request,[9,9]),/Tekrarlanan kale yüzeyi/);
 assert.deepEqual(calls,['/contents/catalog/regional-facade-index.json']);
});
test('two primitives may legitimately share a texture',async()=>{
 const {loadRegionalFacade}=await import('./regional-facade.mjs');
 const {createHash}=await import('node:crypto');
 const bytes=Buffer.from('fixture'),sha256=createHash('sha256').update(bytes).digest('hex');
 const uv={path:'catalog/uv-preview/35156c01.glb',sha256};
 const texture={facade:55004,hash:'12345678',width:1,height:1,path:'catalog/rgba-preview/12345678.png',sha256};
 const slot={primitive:0,singleTextureCandidate:true,textureHash:texture.hash,texture};
 const index={placements:[placement],models:[{...model,uv,slots:[slot,{...slot,primitive:1}]}]};
 const request=async path=>({ok:true,json:async()=>path.endsWith('regional-facade-index.json')?index:{encoding:'base64',content:bytes.toString('base64')}});
 const result=await loadRegionalFacade(request,[9,9]);
 assert.deepEqual(result.slots.map(s=>s.primitive),[0,1]);
});

test('real catalog: each placement resolves to its unique model and all material slots validate',async()=>{
 const {readFile}=await import('node:fs/promises');
 const index=JSON.parse(await readFile(new URL('./fixtures/v71-regional-catalog.json',import.meta.url),'utf8'));
 assert.equal(index.models.length,34);
 assert.equal(index.placements.length,86);
 const keys=new Set();
 let slots=0;
 for(const model of index.models){
  const key=model.facade+':'+model.meshHash;
  assert.ok(!keys.has(key));keys.add(key);
  assert.match(model.meshHash,/^[a-f0-9]{8}$/);
  assert.match(model.uv.sha256,/^[a-f0-9]{64}$/);
  assert.ok(['catalog/uv-preview/','catalog/uv-extra-preview/'].some(prefix=>model.uv.path===prefix+model.meshHash+'.glb'));
  assert.ok(Array.isArray(model.slots)&&model.slots.length<=8);
  const seen=new Set();
  for(const s of model.slots){
   assert.ok(Number.isInteger(s.primitive)&&s.primitive>=0&&s.primitive<=7&&!seen.has(s.primitive));seen.add(s.primitive);
   assert.ok(s.singleTextureCandidate||(Number.isFinite(s.boundsError)&&s.boundsError>=0&&s.boundsError<=0.0001));
   assert.equal(s.texture.facade,model.facade);
   assert.equal(s.texture.hash,s.textureHash);
   assert.match(s.texture.hash,/^[a-f0-9]{8}$/);
   assert.match(s.texture.sha256,/^[a-f0-9]{64}$/);
   assert.equal(s.texture.path,'catalog/rgba-preview/'+s.texture.hash+'.png');
   assert.ok([s.texture.width,s.texture.height].every(v=>Number.isInteger(v)&&v>0&&v<=2048));
   slots++;
  }
 }
 assert.equal(slots,45);
 for(const placement of index.placements){
  const found=selectRegionalFacade({models:index.models,placements:[placement]},[placement.x-1,placement.y-1]);
  assert.equal(found.model.facade,placement.facade);
  assert.equal(found.model.meshHash,placement.meshHash);
 }
});

test('failed geometry HTTP response is rejected before decoding',async()=>{
 const {loadRegionalFacade}=await import('./regional-facade.mjs');
 const index={placements:[placement],models:[{...model,uv:{path:'catalog/uv-preview/35156c01.glb',sha256:'a'.repeat(64)},slots:[]}]};
 const request=async path=>path.endsWith('regional-facade-index.json')?{ok:true,json:async()=>index}:{ok:false,status:503,json:async()=>{throw Error('unexpected decode')}};
 await assert.rejects(loadRegionalFacade(request,[9,9]),/Kale dosyası HTTP 503/);
});

test('failed blob HTTP response is rejected and not cached as success',async()=>{
 const {loadRegionalFacade}=await import('./regional-facade.mjs');
 const index={placements:[placement],models:[{...model,uv:{path:'catalog/uv-preview/35156c01.glb',sha256:'a'.repeat(64)},slots:[]}]};
 const request=async path=>path.endsWith('regional-facade-index.json')?{ok:true,json:async()=>index}:path.startsWith('/git/blobs/')?{ok:false,status:429,json:async()=>{throw Error('unexpected decode')}}:{ok:true,json:async()=>({sha:'b'.repeat(40)})};
 for(let i=0;i<2;i++)await assert.rejects(loadRegionalFacade(request,[9,9]),/Kale blob HTTP 429/);
});
