// Kullanım: node tools/audit-resland-blend.mjs <vault> <resland-blend.json klasörü> [görüntü klasörü]   (yalnız okur; görüntü oyun varlığıdır, açık depoya yazılmaz)
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inflateSync,deflateSync,crc32} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decodePng} from './png.mjs';
import {openResland,composeTiles,overGround,reslandHeights,TILE,PATCH,CELL_UNITS} from '../resland-blend.mjs';
import {candidates} from '../terrain-candidate-index.mjs';
import {planTerrainPreview,variantIndex} from '../terrain-preview.mjs';
import {buildTerrainRegion} from '../terrain-region.mjs';
const [root,pack,shots]=process.argv.slice(2);if(!root||!pack)throw Error('Vault ve paket klasörü gerekli');if(shots&&resolve(shots).startsWith(fileURLToPath(new URL('..',import.meta.url))))throw Error('Görüntü açık depoya yazılamaz');
const sha=b=>createHash('sha256').update(b).digest('hex'),bad=[],check=(n,ok,d)=>{console.log(ok?'GEÇTİ':'KALDI',n,'|',d);if(!ok)bad.push(n)};
const catalog=JSON.parse(readFileSync(join(pack,'resland-blend.json'),'utf8')),packed=readFileSync(join(pack,'resland-blend.bin.zlib')),raw=new Uint8Array(inflateSync(packed));if(sha(packed)!==catalog.packedSha256||sha(raw)!==catalog.sha256)throw Error('Paket SHA');
const blend=openResland(catalog,raw),byId=new Map(candidates.map(r=>[r.id,r]));check('her dokunun haritası var',candidates.every(r=>blend.has(r.id))&&blend.size===candidates.length,blend.size+'/'+candidates.length);
// 1. İç dikişler ve dış kenar.
let seams=0,worst=0,crossed=0,outer=0,tall=0;for(const {n,pieces} of variantIndex.values())for(let r=0;r<n;r++)for(let c=0;c<n;c++){
 const of=(C,R)=>blend.get(pieces.get(n===1?0:1+C+n*R).id),a=of(c,r),h=a.highest>0;if(h)tall++;for(let i=0;i<PATCH;i++){
  const right=i*PATCH+16,left=i*PATCH,bottom=16*PATCH+i,top=i;
  for(const [ok,b,p,q,p2,q2] of [[c<n-1,()=>of(c+1,r),right,left,bottom,top],[r<n-1,()=>of(c,r+1),bottom,top,right,left]]){if(ok){const o=b();seams++;for(const k of ['mini','height']){worst=Math.max(worst,Math.abs(a[k][p]-o[k][q]));crossed+=Math.abs(a[k][p2]-o[k][q2])}}}
  for(const [edge,p] of [[c===0,left],[c===n-1,right],[r===0,top],[r===n-1,bottom]])if(edge)outer=Math.max(outer,a.mini[p],h?a.height[p]:0)}}
check('iç dikiş: alfa ve yükseklik',worst===0&&crossed>0,seams+' nokta, en büyük fark '+worst+'; yanlış yönde ortalama '+(crossed/seams/2).toFixed(1));
check('dış kenar: küçük alfa ve yükseklik',outer===0,'en büyük '+outer);
// 2. Normal haritası ile yükseklik eğimi.
const images=new Map(),image=id=>{if(!images.has(id)){const r=byId.get(id),b=readFileSync(join(root,r.path));if(sha(b)!==r.sha256)throw Error('SHA '+r.path);images.set(id,decodePng(b))}return images.get(id)};
const half=(id,ox)=>{const im=image(id),out=new Uint8Array(TILE*TILE*4);for(let y=0;y<TILE;y++)for(let x=0;x<TILE;x++)for(let k=0;k<3;k++){let s=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++)s+=im.data[((y*4+j)*512+ox+x*4+i)*4+k];out[(y*TILE+x)*4+k]=s/16}return out};
const colors=new Map(),normals=new Map(),color=id=>colors.get(id)??(colors.set(id,half(id,0)),colors.get(id)),normal=id=>normals.get(id)??(normals.set(id,half(id,256)),normals.get(id));
const pair={rx:[],ry:[],gx:[],gy:[]},R=[],G=[];for(const [id,b] of blend)if(b.highest>0){const m=normal(id);for(let y=0;y<16;y++)for(let x=0;x<16;x++){const h=(i,j)=>b.height[(y+j)*PATCH+x+i],dx=(h(1,0)+h(1,1)-h(0,0)-h(0,1))/2,dy=(h(0,1)+h(1,1)-h(0,0)-h(1,0))/2;if(!dx&&!dy)continue;let r=0,g=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++){const k=((y*4+j)*TILE+x*4+i)*4;r+=m[k];g+=m[k+1]}R.push(r);G.push(g);pair.rx.push(dx);pair.ry.push(dy)}}
const corr=(a,b)=>{const m=v=>v.reduce((s,x)=>s+x,0)/v.length,p=m(a),q=m(b);let s=0,t=0,u=0;a.forEach((x,i)=>{s+=(x-p)*(b[i]-q);t+=(x-p)**2;u+=(b[i]-q)**2});return s/Math.sqrt(t*u)},c=[corr(R,pair.rx),corr(G,pair.ry),corr(R,pair.ry),corr(G,pair.rx)];
check('normal ile eğim aynı yönde',c[0]<-.4&&c[1]<-.4&&Math.abs(c[2])<.3&&Math.abs(c[3])<.3,'R~dx '+c[0].toFixed(3)+', G~dy '+c[1].toFixed(3)+' | çapraz '+c[2].toFixed(3)+', '+c[3].toFixed(3)+' | '+R.length+' eğimli hücre, '+tall+' yüksek parça');
// 3. Gerçek bölgelerde kenar sertliği: eski (alfasız) ve yeni.
const n=2143,un=p=>new Uint8Array(inflateSync(readFileSync(join(root,p)))),world=un('catalog/scripts/map-3f178e9b-0.bin.zlib'),land=un('catalog/landscape-low-first.bin.zlib'),base={1:[76,115,65],2:[126,137,77],3:[216,229,235],4:[116,91,74],5:[192,159,98]};
const png=(w,h,d)=>{const row=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<3;k++)row[y*(w*3+1)+1+x*3+k]=d[((h-1-y)*w+x)*4+k];const ch=(t,b)=>{const o=Buffer.alloc(12+b.length);o.writeUInt32BE(b.length);o.write(t,4,'latin1');b.copy(o,8);o.writeUInt32BE(crc32(o.subarray(4,8+b.length)),8+b.length);return o},ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),ch('IHDR',ih),ch('IDAT',deflateSync(row)),ch('IEND',Buffer.alloc(0))])};
let regions=0,oldJump=0,newJump=0,edges=0,peak=0,split=0,missing=0,raised=0;const solid=new Map([...blend].map(([id,b])=>[id,{...b,alpha:new Uint8Array(TILE*TILE).fill(255)}]));
for(const [x,y] of [[1034,1689],[1395,1088],[700,900],[1200,1400],[900,600],[1500,1500],[1650,1100],[1100,1800],[800,1300],[1300,800],[600,1500],[1700,700]]){
 const region=buildTerrainRegion(world,land,x,y,n),plan0=planTerrainPreview(region);if(!plan0?.pieces.length)continue;regions++;const plan={minX:plan0.minX,minY:plan0.minY,width:23,height:23},side=23*TILE,ground=()=>{const g=new Uint8ClampedArray(side*side*4);for(const q of region.cells)for(let j=0;j<TILE;j++)for(let i=0;i<TILE;i++)g.set([...(base[q.type]||[65,65,65]),255],(((q.y-plan.minY)*TILE+j)*side+(q.x-plan.minX)*TILE+i)*4);return g};
 const now=composeTiles(plan,plan0.pieces,color,blend);missing+=now.missing.length;const before=ground();
 for(const p of plan0.pieces){const X=(p.x-plan.minX)*TILE,Y=(p.y-plan.minY)*TILE,s=color(p.id);for(let j=0;j<TILE;j++)before.set(s.subarray(j*TILE*4,(j+1)*TILE*4).map((v,i)=>i%4===3?255:v),((Y+j)*side+X)*4)}
 const after=overGround(ground(),now.data);for(let y=0;y<side;y++)for(let k=1;k<23;k++)for(const d of [0,1]){const a=d?(k*TILE*side+y)*4:(y*side+k*TILE)*4,b=d?a-side*4:a-4;edges++;for(let q=0;q<3;q++){oldJump+=Math.abs(before[a+q]-before[b+q]);newJump+=Math.abs(after[a+q]-after[b+q])}}
 const h=reslandHeights(plan,plan0.pieces,blend);split+=h.split;raised+=h.raised;peak=h.data.reduce((m,v)=>Math.max(m,v),peak);
 if(shots){writeFileSync(join(shots,x+'-'+y+'-eski.png'),png(side,side,before));writeFileSync(join(shots,x+'-'+y+'-yeni.png'),png(side,side,after))}
}
check('kare sınırındaki renk sıçraması azaldı',newJump<oldJump*.7&&!missing,regions+' bölge: '+(oldJump/edges/3).toFixed(2)+' → '+(newJump/edges/3).toFixed(2)+' /255');
check('yükseklik dikişsiz',split===0,raised+' yükselen kare, tepe '+peak.toFixed(1)+' birim = '+(peak/CELL_UNITS).toFixed(2)+' kare');
console.log(bad.length?'KALDI '+bad.join(', '):'GEÇTİ');process.exit(bad.length?1:0);
