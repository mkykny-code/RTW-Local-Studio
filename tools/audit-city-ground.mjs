// Kullanım: node tools/audit-city-ground.mjs <Vault çalışma kopyası (integration/city-ground)>   Yalnız okur.
// 1) normal haritası yüksekliğin eğimini taşıyor mu  2) nehir yatağı dünya nehir rasteriyle aynı yerde mi
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {decodeAstc} from '../astc-decode.mjs';
import {checkRecord} from '../city-ground.mjs';
import {cityPlacement} from '../city-placement.mjs';
import {modifyTerrain} from '../landscape-blend.mjs';
const root=process.argv[2];if(!root)throw Error('Vault yolu gerekli');
const read=p=>readFileSync(join(root,p)),catalog=JSON.parse(read('catalog/city-ground.json')),places=JSON.parse(readFileSync(new URL('../fixtures/v71-regional-catalog.json',import.meta.url))).placements;
const river=inflateSync(read('catalog/natural-world-grid/map_river_data_0.bin.zlib'));let bad=0;
const fit=(a,b)=>{const m=v=>v.reduce((s,x)=>s+x,0)/v.length,A=m(a),B=m(b);let s=0,p=0,q=0;a.forEach((v,i)=>{s+=(v-A)*(b[i]-B);p+=(v-A)**2;q+=(b[i]-B)**2});return [s/Math.sqrt(p*q),s/q]};
for(const r of catalog.cities){
 checkRecord(r);const raw=inflateSync(read(r.path)),w=r.width,h=r.height,W=w*16+1,n=W*(h*16+1),o=w*h*32768,H=raw.subarray(o,o+n),line=[r.facade,r.name,w+'×'+h];if(Math.max(...r.seam))bad++;
 const c=[[],[],[],[]],s=(r.high-r.low)/255/40;
 for(let i=0;i<w*h;i++){const {rgba,errors}=decodeAstc(raw.subarray(i*32768,(i+1)*32768),512,256,8,8);bad+=errors;const cx=i%w,cy=Math.floor(i/w);
  if(s)for(let v=1;v<16;v++)for(let u=1;u<16;u++){let R=0,G=0;for(let q=-6;q<=6;q+=3)for(let p=-6;p<=6;p+=3){const k=((v*16+q)*512+256+u*16+p)*4;R+=rgba[k];G+=rgba[k+1]}R=R/3187.5-1;G=G/3187.5-1;const Z=Math.sqrt(Math.max(.01,1-R*R-G*G)),x=cx*16+u,y=cy*16+v;c[0].push(R/Z);c[1].push((H[y*W+x+1]-H[y*W+x-1])*s);c[2].push(G/Z);c[3].push((H[(y+1)*W+x]-H[(y-1)*W+x])*s)}}
 if(s){const [a,ka]=fit(c[0],c[1]),[b,kb]=fit(c[2],c[3]);line.push('eğim uyumu x '+a.toFixed(2)+' (katsayı '+ka.toFixed(2)+'), y '+b.toFixed(2)+' ('+kb.toFixed(2)+')')}
 if(r.water){const p=places.find(p=>p.facade===r.facade),l=p&&cityPlacement(p.x,p.y,p.facade).landscape;if(l){const z=modifyTerrain(null,H,raw.subarray(o+n,o+2*n),r.low,r.high);let hit=0,total=0;
  // Kenardaki her kare (son sıra ağırlığı 0 olduğundan bir içteki): nehir yatağı (−15 altı) ile bir dıştaki nehir karesi.
  for(let i=0;i<w;i++)for(const [y,row] of [[-1,1],[h,h*16-1]]){const bed=Math.min(...z.subarray(row*W+i*16,row*W+i*16+17))<-15,out=[-1,0,1].some(d=>river[(l.left-1+i+d)*2143+l.bottom-1+y]!==255);if(bed){total++;hit+=out}}
  for(let i=0;i<h;i++)for(const [x,col] of [[-1,1],[w,w*16-1]]){let low=0;for(let q=0;q<17;q++)low=Math.min(low,z[(i*16+q)*W+col]);if(low<-15){total++;hit+=[-1,0,1].some(d=>river[(l.left-1+x)*2143+l.bottom-1+i+d]!==255)}}
  line.push('kenardaki yatak '+hit+'/'+total+' kare dünya nehrine bağlı')}}
 console.log(line.join(' | '));
}
console.log(bad?'KALDI '+bad:'GEÇTİ '+catalog.cities.length+' şehir');process.exit(bad?1:0);
