// Hüküm Dağı (facade 99021). Özgün istemcide kale modeli değil, 9×9 kareye serilen 81 arazi parçasıdır.
// Kanıt (tools/audit-mount-doom.mjs): 144 iç dikişte yükseklik farkı 0; normal haritası ile yükseklik eğimi korelasyonu -0,91, yalnız döndürülmemiş yönde.
// Parça i: sütun i%9, satır i/9; her parça 16×16 ızgara, 1 birim = 20, yükseklik 0–255 → 0–630 (map3d_landscape_auto_config 10000400).
import {pixelHeight,modifyTerrain} from './landscape-blend.mjs?v=1';
export const MOUNT_DOOM=99021,SIDE=9,GRID=16,SIZE=SIDE*GRID+1,HIGHEST=630,CELL_UNITS=320;
const HEX=/^[a-f0-9]{64}$/,BASE='catalog/terrain-morihuoshan/morihuoshan_dimian_';
// 17×17 parçaları ortak kenarlı 145×145 ızgaraya diker. Kenarlar uyuşmazsa veri bozuktur.
export function stitch(tiles){
 if(tiles.length!==81||tiles.some(t=>t.width!==17||t.height!==17))throw Error('Hüküm Dağı parça boyutu');
 const out=new Uint8Array(SIZE*SIZE),seen=new Uint8Array(SIZE*SIZE);
 tiles.forEach((t,i)=>{const cx=i%SIDE*GRID,cy=Math.floor(i/SIDE)*GRID;for(let y=0;y<17;y++)for(let x=0;x<17;x++){const k=(cy+y)*SIZE+cx+x,v=t.data[(y*17+x)*4];if(seen[k]&&out[k]!==v)throw Error('Hüküm Dağı dikişi uyuşmuyor');out[k]=v;seen[k]=1}});return out;
}
// 64×64 alfa parçaları → 576×576. Eksik parça (Vault kataloğunda 57) aynı parçanın özgün 17×17 küçük alfasından ara değerlenir.
export function joinAlpha(tiles,mini){
 const n=SIDE*64,out=new Uint8Array(n*n);
 for(let i=0;i<81;i++){const t=tiles[i],m=mini[i],cx=i%SIDE*64,cy=Math.floor(i/SIDE)*64;if(t?(t.width!==64||t.height!==64):(!m||m.width!==17||m.height!==17))throw Error('Hüküm Dağı alfa parçası '+i);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){let v;if(t)v=t.data[(y*64+x)*4];else{const u=(x+.5)/4,w=(y+.5)/4,a=Math.floor(u),b=Math.floor(w),f=u-a,g=w-b,s=(X,Y)=>m.data[(Y*17+X)*4];v=(s(a,b)*(1-f)+s(a+1,b)*f)*(1-g)+(s(a,b+1)*(1-f)+s(a+1,b+1)*f)*g}out[(cy+y)*n+cx+x]=v}}
 return out;
}
// Özgün MODIFY karışımı: zemin·(1−ağırlık) + dağ·ağırlık. base dünya birimindedir (1 kare = 320); null düz zemindir.
export const terrainHeights=(heights,weights,base=null)=>modifyTerrain(base,heights,weights,0,HIGHEST);
// surface: terrainHeights çıktısı (dünya birimi). Kare biriminde konum/UV/indeks. Satır arttıkça harita y'si, sahnede +z artar. step=2 telefonda üçgeni dörtte bire indirir.
// northUp: kuzey −z olan sahnede satır arttıkça z azalır; üçgen yönü de çevrilir, yoksa yüzler arkadan görünür.
export function buildGeometry(surface,step=1,northUp=false){
 if(surface.length!==SIZE*SIZE||(SIZE-1)%step)throw Error('Hüküm Dağı ızgarası');const n=(SIZE-1)/step+1,dir=northUp?-1:1,position=new Float32Array(n*n*3),uv=new Float32Array(n*n*2),index=new Uint32Array((n-1)*(n-1)*6);
 for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k++){position.set([x*step/GRID-SIDE/2,surface[y*step*SIZE+x*step]/CELL_UNITS,dir*(y*step/GRID-SIDE/2)],k*3);uv.set([x/(n-1),y/(n-1)],k*2)}
 for(let y=0,k=0;y<n-1;y++)for(let x=0;x<n-1;x++,k+=6){const a=y*n+x;index.set(northUp?[a,a+1,a+n,a+1,a+n+1,a+n]:[a,a+n,a+1,a+1,a+n,a+n+1],k)}
 return {position,uv,index};
}
// Doku normali (R=−eğimx, G=−eğimy, B=yukarı) → sahne nesne uzayı (x, y yukarı, z).
export function objectNormals(rgba,northUp=false){for(let i=0;i<rgba.length;i+=4){const g=rgba[i+1];rgba[i+1]=rgba[i+2];rgba[i+2]=northUp?255-g:g;rgba[i+3]=255}return rgba}
async function pool(items,limit,run){const out=new Array(items.length);let next=0;await Promise.all(Array.from({length:limit},async()=>{while(next<items.length){const i=next++;out[i]=await run(items[i],i)}}));return out}
// read(kayıt, sınır) SHA-256 doğrulanmış bayt döndürür; decode bayttan {width,height,data} üretir.
export async function loadMountDoom(catalog,mosaic,read,decode,onProgress=()=>{}){
 const kinds=new Map();for(const r of catalog.records||[]){if(!['height','weight_mini','alpha','alpha_mini'].includes(r.kind))continue;if(!Number.isInteger(r.tile)||r.tile<0||r.tile>80||r.path!==BASE+r.kind+'_'+r.tile+'.png'||!HEX.test(r.sha256))throw Error('Hüküm Dağı kataloğu');kinds.set(r.kind+r.tile,r)}
 if(mosaic.path!=='catalog/terrain-morihuoshan-mosaic.png'||!HEX.test(mosaic.sha256)||mosaic.width!==4608||mosaic.height!==2304)throw Error('Hüküm Dağı mozaiği');
 const ids=Array.from({length:81},(_,i)=>i);if(ids.some(i=>!kinds.has('height'+i)||!kinds.has('weight_mini'+i)||(!kinds.has('alpha'+i)&&!kinds.has('alpha_mini'+i))))throw Error('Hüküm Dağı parçası eksik');
 const jobs=[...ids.map(i=>kinds.get('height'+i)),...ids.map(i=>kinds.get('weight_mini'+i)),...ids.map(i=>kinds.get('alpha'+i)||kinds.get('alpha_mini'+i))];let done=0;
 const tiles=await pool(jobs,8,async r=>{const t=await decode(await read(r,65536));onProgress(++done,jobs.length+1);return t}),second=jobs.slice(162),alphas=tiles.slice(162);
 const texture=await read(mosaic,32*1024*1024);onProgress(jobs.length+1,jobs.length+1);
 return {heights:stitch(tiles.slice(0,81)),weights:stitch(tiles.slice(81,162)),alpha:joinAlpha(alphas.map((t,i)=>second[i].kind==='alpha'?t:null),alphas.map((t,i)=>second[i].kind==='alpha_mini'?t:null)),substituted:ids.filter(i=>!kinds.has('alpha'+i)),texture};
}
// Tarayıcı tarafı: tek örgü, tek malzeme. size: renk/normal dokusunun kenarı.
export async function mountDoomMesh(THREE,data,{size=1152,step=1,northUp=false}={}){
 const url=URL.createObjectURL(new Blob([data.texture],{type:'image/png'})),image=new Image();
 try{image.src=url;await image.decode();if(image.naturalWidth!==4608||image.naturalHeight!==2304)throw Error('Hüküm Dağı doku boyutu');
  const layer=offset=>{const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d',{willReadFrequently:offset>0}),t=size/SIDE;for(let i=0;i<81;i++){const col=i%SIDE,row=Math.floor(i/SIDE);x.drawImage(image,col*512+offset,row*256,256,256,col*t,row*t,t,t)}return [c,x]};
  const [color]=layer(0),[normal,nx]=layer(256),pixels=nx.getImageData(0,0,size,size);objectNormals(pixels.data,northUp);nx.putImageData(pixels,0,0);
  const texture=(source,srgb)=>{const t=new THREE.CanvasTexture(source);t.flipY=false;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t},n=SIDE*64,mask=new Uint8Array(n*n*4);data.alpha.forEach((v,i)=>mask.set([v,v,v,255],i*4));
  const alphaMap=new THREE.DataTexture(mask,n,n);alphaMap.magFilter=alphaMap.minFilter=THREE.LinearFilter;alphaMap.needsUpdate=true;
  const g=buildGeometry(terrainHeights(data.heights,data.weights),step,northUp),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(g.position,3));geometry.setAttribute('uv',new THREE.BufferAttribute(g.uv,2));geometry.setIndex(new THREE.BufferAttribute(g.index,1));geometry.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({map:texture(color,true),normalMap:texture(normal,false),normalMapType:THREE.ObjectSpaceNormalMap,alphaMap,transparent:true,roughness:1}),mesh=new THREE.Mesh(geometry,material);
  mesh.name='Hüküm Dağı';mesh.userData.textures=[material.map,material.normalMap,alphaMap];return mesh;
 }finally{URL.revokeObjectURL(url)}
}
