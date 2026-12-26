// Kullanım: node tools/audit-astc-decode.mjs <vault>   (ImageMagick "convert" gerekir)
// Çözücüyü, Vault'ta astcenc ile üretilmiş 67 cephe dokusuyla piksel piksel karşılaştırır.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {decodeAstcKtx} from '../astc-decode.mjs';
const root=process.argv[2];if(!root)throw Error('Vault yolu gerekli');
const src=new Map(JSON.parse(readFileSync(join(root,'catalog/facade-texture-preview.json'))).records.map(r=>[r.hash,r.path])),out=JSON.parse(readFileSync(join(root,'catalog/facade-rgba-preview.json'))).records;
let px=0,diff=0,max=0,errors=0,ms=0;const bad=[];
for(const r of out){const t=performance.now(),a=decodeAstcKtx(new Uint8Array(readFileSync(join(root,src.get(r.hash)))));ms+=performance.now()-t;const b=execFileSync('convert',[join(root,r.path),'-depth','8','rgba:-'],{maxBuffer:1<<28});if(b.length!==a.rgba.length)throw Error('Boyut '+r.hash);errors+=a.errors;let d=0;for(let i=0;i<b.length;i++){const e=Math.abs(b[i]-a.rgba[i]);if(e){d++;if(e>max)max=e}}px+=b.length/4;diff+=d;if(d)bad.push(r.hash+':'+d)}
console.log(out.length,'doku,',px,'piksel, farklı kanal',diff,', en büyük fark',max,', geçersiz blok',errors,',',Math.round(ms/out.length),'ms/doku');if(bad.length)console.log(bad.slice(0,5).join(' '));
console.log(max<=1&&!errors?'GEÇTİ':'KALDI');process.exit(max<=1&&!errors?0:1);
