import test from 'node:test';
import assert from 'node:assert/strict';
import {fromBase64,slowBytes} from './base64.mjs';
test('satır sonlu base64 aynen çözülür, bozuk metin geçmez',()=>{const b=Uint8Array.from({length:1000},(_,i)=>i*37&255),text=Buffer.from(b).toString('base64').replace(/.{60}/g,'$&\n')+'\n';for(const f of [fromBase64,slowBytes]){assert.deepEqual(f(text),b);assert.equal(f('').length,0);assert.throws(()=>f('A*=='))}});
