import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeAll,poolSize} from './decode-pool.mjs';
import {decodeAstc} from './astc-decode.mjs';
// Tek renkli (void-extent) 8×8 blok: her parça kendi renginde.
const block=v=>{const b=new Uint8Array(16);b.set([0xfc,0xfd,255,255,255,255,255,255]);for(let k=0;k<4;k++)b[8+k*2]=b[9+k*2]=v;return b},tiles=[10,60,110,160,210].map(v=>{const b=new Uint8Array(64);for(let k=0;k<4;k++)b.set(block(v),k*16);return b}),o={width:16,height:16,size:2},seen=()=>{const m=new Map();return [m,(i,c)=>{assert.ok(!m.has(i));m.set(i,c[0])}]};
const fake=(answer=m=>decodeAstc(m.data,m.width,m.height,8,8))=>{const log={open:0,closed:0,jobs:0};return [log,()=>{log.open++;const w={postMessage(m){log.jobs++;setTimeout(()=>{const r=answer(m,log);if(r==='çöktü')w.onerror({});else if(r)w.onmessage({data:{i:m.i,...r}})})},terminate(){log.closed++}};return w}]};
const all=m=>[...m].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
test('işçilerle ve sayfada aynı sonuç',async()=>{const [a,ua]=seen(),[b,ub]=seen(),[log,start]=fake();assert.equal(await decodeAll(5,i=>tiles[i],ua,{...o,start}),'işçi');assert.equal(await decodeAll(5,i=>tiles[i],ub,{...o,start:null}),'sayfa');assert.deepEqual(all(a),[10,60,110,160,210]);assert.deepEqual(all(a),all(b));assert.deepEqual([log.open,log.closed,log.jobs],[2,2,5]);assert.equal(tiles[0].length,64)});
test('işçi açılamaz, çöker veya susarsa kalan parçalar sayfada açılır',async()=>{for(const start of [()=>{throw Error('yasak')},fake((m,l)=>l.jobs>3&&m.i>1?'çöktü':decodeAstc(m.data,16,16,8,8))[1],fake(()=>null)[1]]){const [m,use]=seen();assert.equal(await decodeAll(5,i=>tiles[i],use,{...o,start,patience:30}),'sayfa');assert.deepEqual(all(m),[10,60,110,160,210])}});
test('bozuk blok gizlenmez, işçiler kapanır',async()=>{const [log,start]=fake(()=>({errors:1,rgba:new Uint8Array(4)}));await assert.rejects(decodeAll(5,i=>tiles[i],()=>{},{...o,start}),/Doku bloğu/);assert.equal(log.closed,2);await assert.rejects(decodeAll(1,()=>new Uint8Array(64),()=>{},{...o,start:null}),/Doku bloğu/)});
test('işçi sayısı',()=>assert.deepEqual([undefined,1,2,4,8,16].map(n=>poolSize(n??2)),[1,1,1,3,4,4]));
