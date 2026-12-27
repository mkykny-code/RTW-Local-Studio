// Kullanım: node tools/audit-mountains.mjs <Vault çalışma kopyası (integration/city-ground)>   Yalnız okur.
// Dolgu (3,255) kareleri, çapaların özgün ayak iziyle birebir açıklanıyor mu? Üç yanlış yön karşı sınamadır.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {mountainCode} from '../mountain-terrain.mjs';
const root=process.argv[2];if(!root)throw Error('Vault yolu gerekli');const n=2143,raw=inflateSync(readFileSync(join(root,'catalog/natural-world-grid/map_mountain_data.bin.zlib'))),hills=JSON.parse(readFileSync(join(root,'catalog/mountain-tiles.json'))).hills,foot=new Map(hills.filter(h=>h.id<200000).map(h=>[h.id-100000,h.cells]));
for(const h of hills)if(h.id<200000&&JSON.stringify(h.cells)!==JSON.stringify(hills.find(v=>v.id===h.id+100000).cells))throw Error('Mevsim ayak izi farklı '+h.id);
const count={};let unknown=0;for(let k=0;k<n*n;k++){const c=mountainCode(raw[2*k],raw[2*k+1]);if(!c&&!(raw[2*k]===255&&raw[2*k+1]===255))unknown++;const key=c?.kind||'boş';count[key]=(count[key]||0)+1}
let ok=true;for(const [name,turn] of [['özgün',d=>d],['devrik',([x,y])=>[y,x]],['x ters',([x,y])=>[-x,y]],['y ters',([x,y])=>[x,-y]]]){
 const seen=new Uint8Array(n*n);for(let x=0;x<n;x++)for(let y=0;y<n;y++){const k=x*n+y;if(raw[2*k]!==3||raw[2*k+1]>16)continue;for(const d of foot.get(raw[2*k+1])){const [a,b]=turn(d);if(x+a>=0&&y+b>=0&&x+a<n&&y+b<n)seen[(x+a)*n+y+b]=1}}
 let all=0,hit=0;for(let k=0;k<n*n;k++)if(raw[2*k]===3&&raw[2*k+1]===255){all++;hit+=seen[k]}console.log(name,'dolgu karesi',hit+'/'+all);if(name==='özgün'?hit!==all:hit===all)ok=false}
console.log(JSON.stringify(count),'bilinmeyen kod',unknown);if(unknown)ok=false;console.log(ok?'GEÇTİ':'KALDI');process.exit(ok?0:1);
