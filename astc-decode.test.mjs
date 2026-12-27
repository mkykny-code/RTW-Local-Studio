import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeAstc,readAstcKtx} from './astc-decode.mjs';
// Elle kurulan bloklar; gerçek dokularla karşılaştırma tools/audit-astc-decode.mjs içindedir.
const make=(...f)=>{const b=new Uint8Array(16);for(const [p,n,v] of f)for(let i=0;i<n;i++)if(v>>i&1)b[p+i>>3]|=1<<(p+i&7);return b};
const solid=make([0,12,0xdfc],[12,20,0xfffff],[32,32,-1],[64,16,0xff00],[80,16,0x8000],[96,16,0],[112,16,0x4000]);
test('constant colour block keeps the top eight bits',()=>{const r=decodeAstc(solid,3,2,4,4);assert.equal(r.errors,0);assert.equal(r.rgba.length,24);assert.deepEqual([...r.rgba.slice(20)],[255,128,0,64])});
// 4x4 ağırlık, 4 düzey, parlaklık uçları 0 ve 255. En üst bit ilk ağırlığın alt bitidir: 01 → 21/64; (65535·21+32)>>6 = 21504, üst baytı 84.
test('weights are read backwards from the top bit',()=>{const b=make([0,11,0x42],[13,4,0],[17,8,0],[25,8,255]);assert.ok([...decodeAstc(b,4,4,4,4).rgba].every((x,i)=>x===(i%4===3?255:0)));b[15]|=0x80;const r=decodeAstc(b,4,4,4,4);assert.equal(r.errors,0);assert.deepEqual([...r.rgba.slice(0,5)],[84,84,84,255,0])});
test('reserved and HDR blocks become magenta and are counted',()=>{const r=decodeAstc(new Uint8Array(16),4,4,4,4);assert.equal(r.errors,1);assert.deepEqual([...r.rgba.slice(0,4)],[255,0,255,255]);assert.equal(decodeAstc(make([0,10,0x3fc]),4,4,4,4).errors,1)});
test('sizes and container bounds are checked',()=>{assert.throws(()=>decodeAstc(solid,8,8,4,4),/boyutu/);assert.throws(()=>decodeAstc(solid,0,4,4,4));assert.throws(()=>readAstcKtx(new Uint8Array(80)),/başlığı/)});
