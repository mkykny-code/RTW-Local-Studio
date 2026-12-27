// Kullanım: node tools/pack-ground-tiles.mjs <vault> <çıktı klasörü> <world3d_1.zip> [world3d_2.zip …]   (unzip gerekir)
// 80 zemin dokusunu ve 9 geçiş maskesini tek pakette toplar. ÇIKTI OYUN VARLIĞIDIR: yalnız özel Vault'a konur.
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {inflateSync,deflateSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {hashPath} from '../npk-resources.js';
import {decodeAstcKtx,readAstcKtx} from '../astc-decode.mjs';
import {decodePng} from './png.mjs';
import {BIOMES,SIDE,openGround} from '../ground-tiles.mjs';
const [root,out,...zips]=process.argv.slice(2);if(!zips.length)throw Error('Vault, çıktı ve zip gerekli');if(resolve(out).startsWith(fileURLToPath(new URL('..',import.meta.url))))throw Error('Oyun varlığı açık deponun içine yazılamaz');
const sha=b=>createHash('sha256').update(b).digest('hex'),index=new Map();zips.forEach((z,i)=>{for(const r of JSON.parse(readFileSync(join(root,'catalog/extracted/world3d_'+(i+1)+'.npk.json'),'utf8')).records)if(!index.has(r.hash))index.set(r.hash,{z,r})});
const raw=p=>{const e=index.get(hashPath('world3d\\landscape\\'+p,true).toString(16).padStart(8,'0'));if(!e)throw Error('Arşivde yok: '+p);const b=execFileSync('unzip',['-p',e.z,e.r.rawPath],{maxBuffer:1<<26});if(sha(b)!==e.r.sha256)throw Error('SHA '+p);return b[0]===0x78?inflateSync(b):b};
const chunks=[];let size=0;const put=b=>{const at=size;chunks.push(Buffer.from(b));size+=b.length;return at};
// 512×256: sol yarı renk, sağ yarı normal. 256 → 64 ortalama; kaynak arazisi önizlemesiyle aynı yoğunluk.
const half=(im,ox)=>{const o=Buffer.alloc(64*64*3);for(let y=0;y<64;y++)for(let x=0;x<64;x++)for(let k=0;k<3;k++){let s=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++)s+=im[((y*4+j)*512+ox+x*4+i)*4+k];o[(y*64+x)*3+k]=Math.round(s/16)}return o};
const tiles=[];for(const [type,name] of Object.entries(BIOMES))for(let index=0;index<SIDE*SIDE;index++){const b=raw('tile\\'+name+'\\'+name+'_'+index+'.astc'),k=readAstcKtx(b),d=decodeAstcKtx(b);if(k.width!==512||k.height!==256||d.errors)throw Error('Doku '+name+index);const im=d.rgba;tiles.push({type:Number(type),index,color:put(half(im,0)),normal:put(half(im,256))})}
const masks=[];for(let i=0;i<9;i++){const p=decodePng(raw('mask\\overlay\\overlay2001_'+i+'.png'));if(p.width!==64||p.height!==64)throw Error('Maske');masks.push(put(Uint8Array.from({length:4096},(_,k)=>p.data[k*4])))}
const all=Buffer.concat(chunks),packed=deflateSync(all,{level:9}),catalog={version:1,path:'catalog/ground-tiles.bin.zlib',bytes:all.length,sha256:sha(all),packedBytes:packed.length,packedSha256:sha(packed),tiles,masks};openGround(catalog,new Uint8Array(all));
writeFileSync(join(out,'ground-tiles.bin.zlib'),packed);writeFileSync(join(out,'ground-tiles.json'),JSON.stringify(catalog));console.log(tiles.length,'doku',masks.length,'maske',all.length,'→',packed.length,'bayt');
