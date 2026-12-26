// Kullanım: node tools/audit-mount-doom.mjs /yol/RTW-Asset-Vault   (yalnız okur)
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {decodePng} from './png.mjs';
import {loadMountDoom,buildGeometry,terrainHeights,joinAlpha,SIZE} from '../mount-doom.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
const read=async r=>{const b=readFileSync(join(root,r.path));if(createHash('sha256').update(b).digest('hex')!==r.sha256)throw Error('SHA '+r.path);return b};
const catalog=json('catalog/terrain-morihuoshan.json'),d=await loadMountDoom(catalog,json('catalog/terrain-morihuoshan-mosaic.json'),read,async b=>decodePng(b));
console.log('81 yükseklik parçası, 144 iç dikişin hepsi birebir (stitch aksi halde durur). Küçük alfadan tamamlanan parça:',d.substituted.join()||'yok');
let edge=0;for(let i=0;i<SIZE;i++)edge=Math.max(edge,d.heights[i],d.heights[(SIZE-1)*SIZE+i],d.heights[i*SIZE],d.heights[i*SIZE+SIZE-1]);
const top=Math.max(...d.heights),at=d.heights.indexOf(top);console.log('Dış kenar yüksekliği',edge,'| tepe',top,'→',(top/255*630/320).toFixed(2)+' kare, ızgara',at%SIZE+','+Math.floor(at/SIZE));
// Normal haritası ile yükseklik eğimini 8 yönde karşılaştır.
const im=decodePng(Buffer.from(d.texture)),n=144,N=[new Float64Array(n*n),new Float64Array(n*n)];
for(let y=0;y<2304;y++)for(let x=0;x<2304;x++){const c=x>>8,s=(y*im.width+c*512+256+(x&255))*4,k=(y>>4)*n+(x>>4);N[0][k]+=im.data[s]/256;N[1][k]+=im.data[s+1]/256}
const H=(x,y)=>(d.heights[y*SIZE+x]+d.heights[y*SIZE+x+1]+d.heights[(y+1)*SIZE+x]+d.heights[(y+1)*SIZE+x+1])/4;
const corr=(a,b)=>{const m=v=>v.reduce((s,x)=>s+x,0)/v.length,p=m(a),q=m(b);let s=0,t=0,u=0;a.forEach((x,i)=>{s+=(x-p)*(b[i]-q);t+=(x-p)**2;u+=(b[i]-q)**2});return s/Math.sqrt(t*u)};
const score=[];for(let o=0;o<8;o++){const h=(x,y)=>{if(o&1)x=n-1-x;if(o&2)y=n-1-y;if(o&4)[x,y]=[y,x];return H(x,y)},gx=[],gy=[],a=[],b=[];for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){gx.push(h(x+1,y)-h(x-1,y));gy.push(h(x,y+1)-h(x,y-1));a.push(N[0][y*n+x]);b.push(N[1][y*n+x])}score.push([corr(a,gx),corr(b,gy)]);console.log('yön',o,'R~dx',score[o][0].toFixed(3),'G~dy',score[o][1].toFixed(3))}
const strong=score.filter(s=>s[0]<-.8&&s[1]<-.8).length,passed=edge===0&&strong===1&&score[0][0]<-.8;
// Eksik parça ikamesinin hatası: eldeki 80 parçada küçük alfadan üretilenle gerçeği karşılaştır.
const mini=[],full=[];for(const r of catalog.records){if(r.kind==='alpha_mini')mini[r.tile]=decodePng(await read(r));if(r.kind==='alpha')full[r.tile]=decodePng(await read(r))}
const real=joinAlpha(full,mini),fake=joinAlpha([],mini);let e=0,c=0;for(let i=0;i<81;i++)if(full[i])for(let y=0;y<64;y++)for(let x=0;x<64;x++){const k=(Math.floor(i/9)*64+y)*576+i%9*64+x;e+=Math.abs(real[k]-fake[k]);c++}
console.log('Küçük alfa ikamesinin ortalama hatası (80 gerçek parçada):',(e/c).toFixed(1)+'/255');
const surface=terrainHeights(d.heights,d.weights);let moved=0,most=0;surface.forEach((v,i)=>{const raw=d.heights[i]/255*630;if(Math.abs(raw-v)>.5)moved++;most=Math.max(most,raw-v)});console.log('Ağırlık uygulanınca değişen nokta',moved+'/'+surface.length,'| en çok',most.toFixed(1),'birim');
const g=buildGeometry(surface);console.log('Geometri',g.position.length/3,'nokta',g.index.length/3,'üçgen |',passed?'GEÇTİ':'BAŞARISIZ');if(!passed)process.exitCode=1;
