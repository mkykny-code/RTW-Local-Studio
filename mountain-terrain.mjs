// Özgün dağlar. Kaynaklar (istemci 2.0.161; script.npk ve libclient.so):
//  kod        map_mountain_data hücre başına iki bayt [tanım, tür]. TerrainParser.fast_read_terrain_type: tanım 3 → dağ karesi.
//             3,1–16 dağın çapası; 3,255 dağın kapladığı kare; 255,241–248 iki karelik alçak kabartı (upland, 0–20 birim); 255,255 boş.
//  aile       MapController.create_mountain_task: kimlik = 8000000 + mevsim·100000 + tür; mevsim 2 yalnız kar arazisinde (3), yoksa 1.
//  ölçek      map3d_landscape_mountain_config: dağ 1–25 karelik gerçek arazidir, 1 kare = 320 birim. Dönme yoktur.
//  yükseklik  FUSE (0xea96e0). Doku: 0xeb5c34 dörtgen başına dört köşeye bakar, 0xeaa29c kopyalar, 0xeaa3f8 ortalar, 0xeaa6fc köşe ağırlığıyla karıştırır.
// Denetim: tools/audit-mountains.mjs (117.613/117.613 dolgu karesi çapaların ayak izindedir).
import {blendHeight,pixelHeight} from './landscape-blend.mjs?v=1';
import {decodeAll} from './decode-pool.mjs?v=1';
import {LIGHT_GLSL,loadVerified} from './city-ground.mjs?v=4';
export const MOUNTAIN_REF='fa4e25f59a2b9661555eaef6817d9cf59db43a24',MOUNTAIN_CATALOG='catalog/mountain-tiles.json',SPAN=23,GRID=16;
const f=Math.fround,TILE_BYTES=32768,PIECE=TILE_BYTES+289+4096,int=Number.isInteger;
export function mountainCode(a,b){if(a===3)return b>=1&&b<=16?{kind:'hill',type:b}:b===255?{kind:'filler'}:null;return a===255&&b>=241&&b<=248?{kind:'upland',type:b}:null}
export const hillId=(type,landscape)=>(landscape===3?2:1)*100000+type;
// raw: x-major ikili raster, 0 tabanlı. cx,cy pencere ortasının 1 tabanlı koordinatı. Dağ en çok 2 kare taşar.
export function planMountains(raw,landscape,cx,cy,size=2143,radius=11){
 if(!(raw instanceof Uint8Array)||raw.length!==size*size*2||!(landscape instanceof Uint8Array)||landscape.length!==size*size||!int(cx)||!int(cy))throw Error('Dağ rasteri');
 const anchors=[];
 for(let x=Math.max(0,cx-1-radius-2);x<=Math.min(size-1,cx-1+radius+2);x++)for(let y=Math.max(0,cy-1-radius-2);y<=Math.min(size-1,cy-1+radius+2);y++){
  const k=x*size+y,c=mountainCode(raw[2*k],raw[2*k+1]);if(c?.kind==='hill')anchors.push({x,y,id:hillId(c.type,landscape[k])});
 }
 return {x0:cx-1-radius,y0:cy-1-radius,anchors};
}
const catalogs=new WeakMap();
export function clearMountains(request){catalogs.delete(request)}
// Paket yoksa null döner; çağıran eski örnek modellerle sürer.
export async function loadMountains(request,plan,cache=null){
 if(!plan?.anchors?.length)return null;const pack=loadVerified(request,MOUNTAIN_REF);
 let task=catalogs.get(request);if(!task){task=pack.file(MOUNTAIN_CATALOG).then(b=>b&&JSON.parse(new TextDecoder().decode(b)));catalogs.set(request,task)}
 let catalog;try{catalog=await task}catch(e){if(catalogs.get(request)===task)catalogs.delete(request);throw e}
 if(!catalog){catalogs.delete(request);return null}
 if(catalog.format!=='rtw-mountain-tiles-1'||!Array.isArray(catalog.hills))throw Error('Dağ kataloğu');
 const hills=new Map(),ids=[...new Set(plan.anchors.map(a=>a.id))];
 await Promise.all(ids.map(async id=>{const r=catalog.hills.find(h=>h.id===id);if(!r||!Array.isArray(r.cells)||r.cells.length<1||r.cells.length>25||r.cells.some(c=>c.length!==2||!c.every(v=>int(v)&&Math.abs(v)<=2))||r.path!=='catalog/mountain-tiles/'+r.name+'.bin.zlib'||r.bytes!==r.cells.length*PIECE)throw Error('Dağ kaydı '+id);
  const b=await pack.open(r,2*1024*1024,cache);if(!b)throw Error('Dağ paketi eksik '+id);hills.set(id,{...r,data:b})}));
 return hills;
}
// Pencereye düşen parçalar. Sıra belirlenimlidir; komşu pencereler ortak karede aynı sırayı görür.
export function mountainPieces(plan,hills){
 const out=[];for(const a of plan.anchors){const h=hills.get(a.id);if(!h)throw Error('Dağ '+a.id);h.cells.forEach(([dx,dy],i)=>{const cx=a.x+dx-plan.x0,cy=a.y+dy-plan.y0;if(cx>=0&&cy>=0&&cx<SPAN&&cy<SPAN)out.push({cx,cy,id:a.id,i,key:a.id+':'+i})})}
 return out;
}
const part=(h,i)=>({texture:h.data.subarray(i*PIECE,i*PIECE+TILE_BYTES),height:h.data.subarray(i*PIECE+TILE_BYTES,i*PIECE+TILE_BYTES+289),alpha:h.data.subarray(i*PIECE+TILE_BYTES+289,(i+1)*PIECE)});
// 0xeaa6fc: köşe k'nin ağırlığı max(0, 1 − uzaklık/(N−1)); N dörtgenin doku kenarı (özgün 16).
export function cornerWeights(N=16){const out=[];for(let c=0;c<4;c++){const w=new Float32Array(N*N),x0=c>>1?N-1:0,y0=c&1?N-1:0;for(let y=0;y<N;y++)for(let x=0;x<N;x++)w[y*N+x]=Math.max(0,1-Math.hypot(x-x0,y-y0)/(N-1));out.push(w)}return out}
// Dörtgen kararı: köşeler (0,0),(0,1),(1,0),(1,1) sırasıyla sonuç, eski ve yeni yükseklik.
export function quadRule(result,old,next){
 const kept=result.map((v,i)=>v===old[i]),n=kept.filter(Boolean).length;
 if(!n)return 'copy';const equal=result.map((v,i)=>v===next[i]);
 if(n===4){if(!equal.some(Boolean))return 'keep';if(equal.every(Boolean))return 'average';return old.some(v=>v===0)?'mix':'keep'}
 return equal.every(Boolean)&&old.every(v=>v===0)?'average':'mix';
}
// T: kare başına doku pikseli (64 veya 128). Kaynak 256'dır; T'ye alan ortalamasıyla iner. Çıktı satır 0 güneydir.
export function shrinkTile(rgba,T){
 const s=256/T,color=new Uint8Array(T*T*4),normal=new Uint8Array(T*T*4);
 for(let y=0,d=0;y<T;y++)for(let x=0;x<T;x++,d+=4)for(let c=0;c<4;c++){let a=0,b=0;for(let j=0;j<s;j++)for(let i=0;i<s;i++){const k=((y*s+j)*512+x*s+i)*4+c;a+=rgba[k];b+=rgba[k+1024]}color[d+c]=Math.round(a/s/s);normal[d+c]=Math.round(b/s/s)}
 return {color,normal};
}
export function composeMountains(pieces,hills,tiles,T=64){
 if(![64,128].includes(T))throw Error('Dağ doku boyutu');const W=SPAN*GRID+1,heights=new Float32Array(W*W),S=SPAN*T,color=new Uint8Array(S*S*4),normal=new Uint8Array(S*S*4),alpha=new Uint8Array(S*S),touched=new Uint8Array(SPAN*SPAN),N=T/GRID,fine=cornerWeights(16),sub=16/N;
 // 16'lık ağırlığın N'lik karede ortalaması; alfa için 4 alfa pikseli × 4 doku pikseli.
 const mean=n=>fine.map(w=>{const o=new Float32Array(n*n),k=16/n;for(let y=0;y<16;y++)for(let x=0;x<16;x++)o[Math.floor(y/k)*n+Math.floor(x/k)]+=w[y*16+x]/k/k;return o}),weight=mean(N),cover=mean(4);
 for(const p of pieces){
  const h=hills.get(p.id),{height,alpha:mask}=part(h,p.i),tile=tiles.get(p.key);if(!tile)throw Error('Dağ dokusu '+p.key);touched[p.cy*SPAN+p.cx]=1;
  const old=new Float32Array(289),next=new Float32Array(289),result=new Float32Array(289);
  for(let j=0;j<17;j++)for(let i=0;i<17;i++){const k=j*17+i,g=(p.cy*GRID+j)*W+p.cx*GRID+i;old[k]=heights[g];next[k]=pixelHeight(height[k],h.low,h.high);result[k]=blendHeight(1,old[k],next[k])}
  for(let r=0;r<16;r++)for(let c=0;c<16;c++){
   const at=[r*17+c,(r+1)*17+c,r*17+c+1,(r+1)*17+c+1],R=at.map(k=>result[k]),O=at.map(k=>old[k]),X=at.map(k=>next[k]),rule=quadRule(R,O,X);if(rule==='keep')continue;
   for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const tx=c*N+x,ty=r*N+y,s=ty*T+tx,d=(p.cy*T+ty)*S+p.cx*T+tx,aN=mask[Math.floor(ty*64/T)*64+Math.floor(tx*64/T)],aO=alpha[d];if(!aN&&!aO)continue;let t,a;
    if(rule==='copy'){t=1;a=Math.max(aO,aN)}
    else if(rule==='average'){t=f(aN/(aN+aO));a=Math.max(aO,aN)}
    else{let A=0,B=0,V=0;const q=y*N+x,m=Math.floor(y*4/N)*4+Math.floor(x*4/N);for(let k=0;k<4;k++){if(R[k]===O[k])A+=weight[k][q];else{B+=weight[k][q];V+=cover[k][m]}}const n=aN*B,o=aO*A;t=n+o>0?n/(n+o):1;a=Math.max(aO,Math.trunc(V/4*255))}
    alpha[d]=a;const D=d*4,s4=s*4;for(let k=0;k<4;k++){color[D+k]=Math.trunc(t*tile.color[s4+k]+(1-t)*color[D+k]);normal[D+k]=Math.trunc(t*tile.normal[s4+k]+(1-t)*normal[D+k])}
   }
  }
  for(let j=0;j<17;j++)for(let i=0;i<17;i++)heights[(p.cy*GRID+j)*W+p.cx*GRID+i]=result[j*17+i];
 }
 return {heights,color,normal,alpha,touched,size:S,grid:W};
}
// Yalnız dağ bulunan karelerin örgüsü; sahne ekseninde, kare biriminde. Satır 0 güney (+z).
export function mountainGeometry(layer){
 const cells=[];layer.touched.forEach((v,i)=>{if(v)cells.push([i%SPAN,Math.floor(i/SPAN)])});const slot=new Int32Array(layer.grid**2).fill(-1),order=[],index=[];
 const id=g=>{if(slot[g]<0){slot[g]=order.length;order.push(g)}return slot[g]};
 for(const [cx,cy] of cells)for(let r=0;r<16;r++)for(let c=0;c<16;c++){const g=(cy*16+r)*layer.grid+cx*16+c,a=id(g),b=id(g+1),d=id(g+layer.grid),e=id(g+layer.grid+1);index.push(a,b,d,b,e,d)}
 const position=new Float32Array(order.length*3),uv=new Float32Array(order.length*2);order.forEach((g,k)=>{const x=g%layer.grid,y=Math.floor(g/layer.grid);position.set([x/16-SPAN/2,layer.heights[g]/320,SPAN/2-y/16],k*3);uv.set([x/(SPAN*16),y/(SPAN*16)],k*2)});
 return {position,uv,index:new Uint32Array(index)};
}
export const heightAt=layer=>(x,z)=>{const u=Math.max(0,Math.min(layer.grid-1.001,(x+SPAN/2)*16)),v=Math.max(0,Math.min(layer.grid-1.001,(SPAN/2-z)*16)),c=Math.floor(u),r=Math.floor(v),a=u-c,b=v-r,h=(i,j)=>layer.heights[j*layer.grid+i];return a+b<=1?(h(c,r)*(1-a-b)+h(c+1,r)*a+h(c,r+1)*b)/320:(h(c+1,r+1)*(a+b-1)+h(c,r+1)*(1-a)+h(c+1,r)*(1-b))/320};
export async function decodeTiles(pieces,hills,T,pause){
 const out=new Map(),list=[...new Map(pieces.map(p=>[p.key,p])).values()];await decodeAll(list.length,i=>part(hills.get(list[i].id),list[i].i).texture,(i,rgba)=>out.set(list[i].key,shrinkTile(rgba,T)),{pause});return out;
}
// Sahne örgüsü: kendi yüksekliği ve alfasıyla zeminin üstüne biner. hole: şehrin kendi arazisinin karesi.
export function mountainMesh(THREE,layer,level,hole){
 const textures=[],make=(data,format=THREE.RGBAFormat)=>{const t=new THREE.DataTexture(data,layer.size,layer.size,format);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.anisotropy=4;t.needsUpdate=true;textures.push(t);return t};
 const g=mountainGeometry(layer),geometry=new THREE.BufferGeometry(),position=new THREE.BufferAttribute(g.position,3),flat=Float32Array.from({length:g.position.length/3},(_,k)=>g.position[k*3+1]);
 geometry.setAttribute('position',position);geometry.setAttribute('uv',new THREE.BufferAttribute(g.uv,2));geometry.setIndex(new THREE.BufferAttribute(g.index,1));geometry.computeVertexNormals();
 const material=new THREE.ShaderMaterial({polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,uniforms:{colorMap:{value:make(layer.color)},bumpMap2:{value:make(layer.normal)},alphaMap2:{value:make(layer.alpha,THREE.RedFormat)},baseMap:{value:null},baseUv:{value:new THREE.Matrix3()},hasBase:{value:0},cityHole:{value:new THREE.Vector4(...hole)}},
  vertexShader:'varying vec2 vUv;varying vec3 vCity;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vCity=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:LIGHT_GLSL+`uniform sampler2D colorMap,bumpMap2,alphaMap2,baseMap;uniform mat3 baseUv;uniform float hasBase;uniform vec4 cityHole;varying vec2 vUv;varying vec3 vCity;
  void main(){if(vCity.x>cityHole.x&&vCity.x<cityHole.y&&vCity.z>cityHole.z&&vCity.z<cityHole.w)discard;float a=texture2D(alphaMap2,vUv).r;vec4 c=texture2D(colorMap,vUv),t=texture2D(bumpMap2,vUv);
   vec3 base=hasBase>.5?cityEncode(texture2D(baseMap,(baseUv*vec3(.5+vCity.x/23.,.5-vCity.z/23.,1.)).xy).rgb):vec3(.27,.32,.23);
   c=mix(vec4(base,1.),c,a);vec3 q=cityDecode(t.rg),n=normalize(mix(vec3(0.,1.,0.),vec3(q.x,q.z,-q.y),a));
   gl_FragColor=vec4(terrainShade(c.rgb,c.a,n,t.b*a,normalize(cameraPosition-vCity)),1.);}`});
 const mesh=new THREE.Mesh(geometry,material);mesh.position.y=level;mesh.name='Özgün dağ arazisi';
 return {mesh,setBase(map){if(map)map.updateMatrix();material.uniforms.baseMap.value=map;material.uniforms.hasBase.value=map?1:0;if(map)material.uniforms.baseUv.value.copy(map.matrix)},
  relief(base){for(let k=0;k<flat.length;k++)position.setY(k,flat[k]+base(position.getX(k),position.getZ(k)));position.needsUpdate=true;geometry.computeBoundingSphere()},
  dispose(){for(const t of textures)t.dispose();geometry.dispose();material.dispose()}};
}
