// Kullanım: node tools/audit-ground-tiles.mjs <vault> <paket klasörü> [görüntü klasörü]   (yalnız okur; görüntü açık depoya yazılmaz)
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inflateSync,deflateSync,crc32} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decodePng} from './png.mjs';
import {openGround,composeGround,biomeOf} from '../ground-tiles.mjs';
import {openResland,TILE} from '../resland-blend.mjs';
import {candidates} from '../terrain-candidate-index.mjs';
import {planTerrainPreview} from '../terrain-preview.mjs';
import {buildTerrainRegion} from '../terrain-region.mjs';
const [root,pack,shots]=process.argv.slice(2);if(!root||!pack)throw Error('Vault ve paket gerekli');if(shots&&resolve(shots).startsWith(fileURLToPath(new URL('..',import.meta.url))))throw Error('Görüntü açık depoya yazılamaz');
const sha=b=>createHash('sha256').update(b).digest('hex'),bad=[],check=(n,ok,d)=>{console.log(ok?'GEÇTİ':'KALDI',n,'|',d);if(!ok)bad.push(n)};
const load=n=>{const c=JSON.parse(readFileSync(join(pack,n+'.json'),'utf8')),p=readFileSync(join(pack,n+'.bin.zlib')),r=new Uint8Array(inflateSync(p));if(sha(p)!==c.packedSha256||sha(r)!==c.sha256)throw Error('SHA '+n);return [c,r]};
const ground=openGround(...load('ground-tiles')),blend=openResland(...load('resland-blend')),n=2143,un=p=>new Uint8Array(inflateSync(readFileSync(join(root,p)))),world=un('catalog/scripts/map-3f178e9b-0.bin.zlib'),land=un('catalog/landscape-low-first.bin.zlib'),typeAt=(x,y)=>x<1||y<1||x>n||y>n?null:biomeOf(land[(x-1)*n+y-1]);
// 1. Dosya sırası: komşu dokuların kenarı yalnız doğru sırada örtüşür. Her aday sıra aynı ölçüyle sınanır.
const edge=(a,b,h)=>{let s=0;for(let i=0;i<TILE;i++)for(let k=0;k<3;k++)s+=Math.abs(a[((h?i*TILE+TILE-1:(TILE-1)*TILE+i))*4+k]-b[(h?i*TILE:i)*4+k]);return s/TILE/3};
const orders={'satır·4+sütun':(c,r)=>r*4+c,'sütun·4+satır':(c,r)=>c*4+r,'ters satır':(c,r)=>(3-r)*4+c,'ters sütun':(c,r)=>r*4+3-c},score={};
for(const [name,f] of Object.entries(orders)){let s=0,m=0;for(let t=1;t<=5;t++)for(let r=0;r<4;r++)for(let c=0;c<4;c++){const at=(C,R)=>ground.tiles.get(t+':'+f(C%4,R%4)).color;s+=edge(at(c,r),at(c+1,r),true)+edge(at(c,r),at(c,r+1),false);m+=2}score[name]=s/m}
const best=Object.entries(score).sort((a,b)=>a[1]-b[1]);check('döşeme sırası satır·4+sütun, 4 karede bir döner',best[0][0]==='satır·4+sütun'&&best[1][1]>best[0][1]*1.3,best.map(([k,v])=>k+' '+v.toFixed(2)).join(', '));
// 2. Maske: orta tam dolu, dikişler sürekli, dış kenar boş.
const M=i=>ground.masks[i].alpha,px=(i,x,y)=>M(i)[y*TILE+x];let seam=0,outer=0;for(let r=0;r<3;r++)for(let c=0;c<3;c++)for(let i=0;i<TILE;i++){if(c<2)seam=Math.max(seam,Math.abs(px(r*3+c,63,i)-px(r*3+c+1,0,i)));if(r<2)seam=Math.max(seam,Math.abs(px(r*3+c,i,63)-px(r*3+c+3,i,0)));if(!c)outer=Math.max(outer,px(r*3,0,i));if(c===2)outer=Math.max(outer,px(r*3+2,63,i));if(!r)outer=Math.max(outer,px(c,i,0));if(r===2)outer=Math.max(outer,px(6+c,i,63))}
const mean=i=>M(i).reduce((a,b)=>a+b,0)/4096;check('geçiş maskesi',mean(4)>250&&outer<40&&Math.min(...[1,3,5,7].map(mean))>Math.max(...[0,2,6,8].map(mean))-1,'orta '+mean(4).toFixed(0)+', dikiş farkı en çok '+seam+', dış kenar '+outer);
// 3. Bütün haritada biyom sınırı ve kapsam.
let border=0,none=0;const hist={};for(let x=1;x<=n;x++)for(let y=1;y<=n;y++){const t=typeAt(x,y);hist[t]=(hist[t]||0)+1;if(!(t>=1&&t<=5)){none++;continue}for(const [dx,dy] of [[1,0],[0,1]]){const u=typeAt(x+dx,y+dy);if(u&&u!==t)border++}}
let zero=0;for(let i=0;i<n*n;i++)if(!land[i]&&world[2*i]!==12)zero++;check('her karenin biyomu var; 0 yalnız geçilmez karede',!none&&!zero,n*n+' kare, dağılım '+JSON.stringify(hist)+', biyom sınırı '+border);
// 4. Gerçek bölgeler.
const byId=new Map(candidates.map(r=>[r.id,r])),cache=new Map(),half=(id,ox)=>{const key=id+':'+ox;if(cache.has(key))return cache.get(key);const r=byId.get(id),im=decodePng(readFileSync(join(root,r.path))),o=new Uint8Array(TILE*TILE*4);for(let y=0;y<TILE;y++)for(let x=0;x<TILE;x++)for(let k=0;k<3;k++){let s=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++)s+=im.data[((y*4+j)*512+ox+x*4+i)*4+k];o[(y*TILE+x)*4+k]=s/16}cache.set(key,o);return o};
const png=(w,h,d)=>{const row=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<3;k++)row[y*(w*3+1)+1+x*3+k]=d[((h-1-y)*w+x)*4+k];const ch=(t,b)=>{const o=Buffer.alloc(12+b.length);o.writeUInt32BE(b.length);o.write(t,4,'latin1');b.copy(o,8);o.writeUInt32BE(crc32(o.subarray(4,8+b.length)),8+b.length);return o},ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),ch('IHDR',ih),ch('IDAT',deflateSync(row)),ch('IEND',Buffer.alloc(0))])};
let regions=0,plain=0,soft=0,cuts=0,overlays=0,missing=0,ms=0;const at=[[1034,1689],[1395,1088],[700,900],[1200,1400],[900,600],[1500,1500],[1650,1100],[1100,1800],[800,1300],[1300,800],[600,1500],[1700,700]];
for(const [x,y] of at){const plan={minX:x-11,minY:y-11,width:23,height:23},side=23*TILE,region=buildTerrainRegion(world,land,x,y,n),pp=region&&planTerrainPreview(region);
 const t0=performance.now(),g=composeGround(plan,typeAt,ground,'color',pp?{pieces:pp.pieces,tile:id=>half(id,0),blend}:null);ms+=performance.now()-t0;regions++;overlays+=g.overlays;missing+=g.missing.length+g.unknown.length;const nm=composeGround(plan,typeAt,ground,'normal',pp?{pieces:pp.pieces,tile:id=>half(id,256),blend}:null);missing+=nm.missing.length;
 // Biyom sınırında renk sıçraması: geçişsiz ve geçişli.
 const bare=composeGround(plan,typeAt,{...ground,masks:Array.from({length:9},()=>({alpha:new Uint8Array(TILE*TILE)}))}).data,only=composeGround(plan,typeAt,ground).data;
 for(let X=plan.minX;X<plan.minX+22;X++)for(let Y=plan.minY;Y<plan.minY+23;Y++)if(typeAt(X,Y)!==typeAt(X+1,Y)){const c=(X-plan.minX+1)*TILE;for(let j=0;j<TILE;j++){const p=(((Y-plan.minY)*TILE+j)*side+c)*4;for(let k=0;k<3;k++){plain+=Math.abs(bare[p+k]-bare[p-4+k]);soft+=Math.abs(only[p+k]-only[p-4+k]);cuts++}}}
 if(shots){writeFileSync(join(shots,x+'-'+y+'-tam.png'),png(side,side,g.data));writeFileSync(join(shots,x+'-'+y+'-normal.png'),png(side,side,nm.data))}
}
check('biyom sınırı yumuşadı',cuts>0&&soft<plain*.5&&!missing,regions+' bölge, '+overlays+' geçiş parçası: '+(plain/cuts).toFixed(2)+' → '+(soft/cuts).toFixed(2)+' /255; bölge başına '+(ms/regions).toFixed(0)+' ms');
console.log(bad.length?'KALDI '+bad.join(', '):'GEÇTİ');process.exit(bad.length?1:0);
