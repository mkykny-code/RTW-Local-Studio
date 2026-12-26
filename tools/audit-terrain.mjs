// Kullanım: node tools/audit-terrain.mjs /yol/RTW-Asset-Vault [--json]
// Yalnız okur: ağ yok, dosya yazmaz, ek paket istemez. Her denetim başarısızsa çıkış kodu 1 olur.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decodePng} from './png.mjs';
import {variantIndex} from '../terrain-preview.mjs';
import {placeStructure} from '../terrain-structure.mjs';
const root=process.argv[2];if(!root||root.startsWith('--'))throw Error('RTW-Asset-Vault yolu gerekli');
const n=2143,sha=b=>createHash('sha256').update(b).digest('hex'),json=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
const raster=(path,length,hash)=>{const b=inflateSync(readFileSync(join(root,path)),{maxOutputLength:length});if(b.length!==length||sha(b)!==hash)throw Error('Raster kimliği: '+path);return b};
const raw=raster('catalog/scripts/map-3f178e9b-0.bin.zlib',n*n*2,'732783c37ee1d73b639af67ccc235319181aa25bef365e59b140f0f93d523bcb');
const land=raster('catalog/landscape-low-first.bin.zlib',n*n,'d95092f5b820b90ef1ee38428c940169ddc3871917ec37910bb3402d35e96b86');
const checks=[],check=(name,ok,detail)=>checks.push({name,ok,detail});

// 1. Her yapının haritadaki tabanı 1×1 veya 2×2 ve doku ızgarasıyla uyumlu olmalı.
const offsets=new Map();let redirects=0,bad=0;
for(let i=0;i<n*n;i++){if(raw[2*i]!==127)continue;redirects++;const o=raw[2*i+1],dx=o>>4,dy=o&15,x=Math.floor(i/n)-dx,y=i%n-dy,a=x*n+y;if(x<0||y<0||!o||raw[2*a]===127){bad++;continue}(offsets.get(a)||offsets.set(a,[]).get(a)).push(o)}
const family={1:1,2:1,3:3,4:2,5:2},shapes={};let anchors=0,wrong=0,noTexture=0;
for(let i=0;i<n*n;i++){const rid=raw[2*i];if([127,11,12].includes(rid)||!family[land[i]])continue;anchors++;
 const key=(offsets.get(i)||[]).sort((a,b)=>a-b).join(),size=key===''?1:key==='1,16,17'?2:0,base=2000000+family[land[i]]*10000+rid*100,g=variantIndex.get(base);
 if(!g){noTexture++;continue}if(!placeStructure({x:0,y:0,base,size},variantIndex)){wrong++;continue}const k=size+'→'+g.n;shapes[k]=(shapes[k]||0)+1}
check('taban ve doku ızgarası',!wrong&&!bad&&!noTexture&&anchors>0,{anchors,redirects,badRedirects:bad,wrong,noTexture,'taban→ızgara':shapes});

// 2. Formül, orijinal yapılandırmadaki her parçanın kaymasıyla aynı olmalı (16 birim = 1 kare).
const code=json('catalog/terrain-binding-bytecode.json').records.flatMap(r=>r.codes||[]).find(c=>/landscape_resland_config/.test(c.filename));
const b=Buffer.from(code.bytecode,'hex'),stack=[];let nodes=0,mismatch=0;
for(let i=0;i<b.length;){const op=b[i],arg=op>=90?b.readUInt16LE(i+1):0;i+=op>=90?3:1;
 if(op===0x99)stack.push(code.constants[arg]);else if(op===0x87)stack.push(null);else if(op===0x65){
  const r=stack.splice(stack.length-arg);stack.push(null);const texture=r.find(v=>typeof v==='string'&&/_texture_\d+_\d+_\d+$/.test(v));if(!texture)continue;nodes++;
  const ids=r.filter(v=>Number.isInteger(v)&&v>2000000),id=ids.at(-1),base=Math.floor(id/100)*100,at=ids.length,[bx,by,w,h]=r.slice(at+1,at+5),g=variantIndex.get(base),t=texture.match(/_(\d+)_(\d+)_(\d+)$/);
  const p=g&&placeStructure({x:0,y:0,base,size:g.n%2?1:2},variantIndex)?.find(p=>p.record.id===id);
  if(!p||p.x*16!==bx||p.y*16!==by||w!==16||h!==16||base!==2000000+t[1]*10000+t[2]*100||Number(t[3])!==(g.n===1?0:id-base-1))mismatch++;
 }}
check('parça formülü = orijinal yapılandırma',nodes===496&&!mismatch,{nodes,mismatch});

// 3. Eksen sırası: şehirler dağ, nehir veya yol karesine düşmemeli.
const grid=json('catalog/natural-world-grid.json').records,load=(name,ch)=>raster('catalog/natural-world-grid/'+name+'.bin.zlib',n*n*ch,grid.find(r=>r.name===name).sha256);
const mountain=load('map_mountain_data',2),river=load('map_river_data_0',1),road=load('map_road_data',1),cities=json('catalog/regional-facade-index.json').placements,axis={};
for(const [name,at] of [['x-major',(x,y)=>x*n+y],['y-major',(x,y)=>y*n+x]]){const v={cityOnMountain:0,cityOnRiver:0,cityOnRoad:0,resourceOnRiver:0,resourceOnRoad:0};
 for(const c of cities){const k=at(c.x-1,c.y-1);v.cityOnMountain+=mountain.readUInt16BE(2*k)!==65535;v.cityOnRiver+=river[k]!==255;v.cityOnRoad+=road[k]!==255}
 for(let x=0;x<n;x++)for(let y=0;y<n;y++){const r=raw[2*(x*n+y)];if(r===11||r===12)continue;const k=at(x,y);v.resourceOnRiver+=river[k]!==255;v.resourceOnRoad+=road[k]!==255}axis[name]=v}
const X=axis['x-major'],Y=axis['y-major'];check('dağ/nehir/yol rasterleri x-major',cities.length===86&&!X.cityOnMountain&&!X.cityOnRiver&&!X.cityOnRoad&&X.resourceOnRiver*100<Y.resourceOnRiver,axis);

// 4. Dokunun sol yarısı renk, sağ yarısı normal haritası; komşu parçaların kenarları birleşmeli.
// Kalan yedi dönüş/ayna diziliminin her biri aynı kenarlarla ölçülür; kayıtlı sıra açık farkla en iyi olmalı.
const orders={'sütun+n·satır':(c,r)=>[c,r],'x ayna':(c,r,m)=>[m-c,r],'y ayna':(c,r,m)=>[c,m-r],'180°':(c,r,m)=>[m-c,m-r],'devrik':(c,r)=>[r,c],'90°':(c,r,m)=>[r,m-c],'270°':(c,r,m)=>[m-r,c],'ters devrik':(c,r,m)=>[m-r,m-c]},cost=Object.fromEntries(Object.keys(orders).map(k=>[k,0]));
let images=0,normal=0,seams=0;
for(const g of variantIndex.values()){const im=new Map();for(const [v,r] of g.pieces){const f=readFileSync(join(root,r.path));if(sha(f)!==r.sha256)throw Error('PNG SHA '+r.id);const p=decodePng(f);im.set(v,p);images++;let m=[0,0,0],c=0;for(let y=0;y<256;y+=8)for(let x=256;x<512;x+=8){for(let k=0;k<3;k++)m[k]+=p.data[(y*512+x)*4+k];c++}normal+=m[2]/c>150&&m[2]>m[0]*1.2&&m[2]>m[1]*1.2}
 const diff=(a,b,down)=>{let s=0;for(let k=0;k<256;k+=2)for(let c=0;c<3;c++)s+=Math.abs(a.data[(down?255*512+k:k*512+255)*4+c]-b.data[(down?k:k*512)*4+c]);return s/384};
 for(let r=0;r<g.n;r++)for(let c=0;c<g.n;c++)for(const down of [false,true]){if((down?r:c)+1>=g.n)continue;seams++;
  for(const k in orders){const at=(x,y)=>{const [u,v]=orders[k](x,y,g.n-1);return im.get(1+u+g.n*v)};cost[k]+=diff(at(c,r),at(c+!down,r+down),down)}}}
const ranked=Object.entries(cost).map(([k,v])=>[k,+(v/seams).toFixed(2)]).sort((a,b)=>a[1]-b[1]);
check('doku yarıları ve dikişler',images===496&&normal===images&&ranked[0][0]==='sütun+n·satır'&&ranked[0][1]*2<ranked[1][1],{images,rightHalfIsNormalMap:normal,seams,ortalamaFark:Object.fromEntries(ranked)});

if(process.argv.includes('--json'))console.log(JSON.stringify(checks,null,2));else for(const c of checks)console.log((c.ok?'GEÇTİ ':'KALDI ')+c.name+'\n   '+JSON.stringify(c.detail));
if(checks.some(c=>!c.ok))process.exitCode=1;
