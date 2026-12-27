// Şehrin kendi arazisi, nehir suyu ve özgün ışık. Kaynaklar (istemci, 2.0.161 arşivi):
//  arazi      map3d_landscape_auto_config + MapController.create_npc_landscape: MODIFY yükseklik işlemi, FUSE alfa işlemi
//  ışık       terrain_fancy_extend_v8.fx, building_fancy_extend_v8.fx; değerler map3d_setting (light_dir, light_color, light_atten, scene_embient_color)
//  su         terrain_water_v3.fx, water_surface_01.gim; derinlik LandscapeBuilder.river_bed_depth −20 + river_surface_bias −5
// Parçalar özel Vault'un integration/city-ground dalındadır. Paket yoksa null döner ve eski görünüm sürer; veri uydurulmaz.
import {decodeAstc} from './astc-decode.mjs';
import {decodeAll} from './decode-pool.mjs?v=1';
import {modifyTerrain} from './landscape-blend.mjs?v=1';
import {cityPlacement,CELL_UNITS} from './city-placement.mjs?v=2';
export const CITY_GROUND_REF='715b1ceeb5ab9b76fcbca1128921f21dcb259a74',CATALOG='catalog/city-ground.json',WATER_LEVEL=-25;
export const LIGHT=Object.freeze({dir:[.435,.682,1],color:[1,.95,.9],atten:2.5,ambient:[51/255,51/255,1]});
const HEX=/^[a-f0-9]{64}$/,TILE_BYTES=32768,int=Number.isInteger;
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const fromBase64=t=>Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0));
export function checkRecord(r){
 const tiles=r?.width*r?.height,points=(r?.width*16+1)*(r?.height*16+1);
 if(![r?.width,r?.height].every(v=>int(v)&&v>0&&v<=9)||![r.dx,r.dy].every(v=>int(v)&&Math.abs(v)<=1)||![r.low,r.high].every(Number.isFinite)||r.low>r.high||r.path!=='catalog/city-ground/'+r.facade+'.bin.zlib'||r.bytes!==tiles*(TILE_BYTES+4096)+points*2)throw Error('Şehir arazisi kaydı');
 return r;
}
async function openPack(get,r,limit){
 if(!HEX.test(r.sha256)||!HEX.test(r.packedSha256)||!int(r.bytes)||r.bytes>limit)throw Error('Şehir arazisi kimliği');
 const packed=await get(r.path);if(!packed)return null;if(await sha(packed)!==r.packedSha256)throw Error('Şehir arazisi paket SHA');
 const raw=new Uint8Array(r.bytes);let at=0;const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
 try{for(;;){const {value,done}=await reader.read();if(done)break;if(at+value.length>raw.length)throw Error('Şehir arazisi boyutu');raw.set(value,at);at+=value.length}}finally{await reader.cancel().catch(()=>{})}
 if(at!==raw.length||await sha(raw)!==r.sha256)throw Error('Şehir arazisi SHA');return raw;
}
// Vault'taki değişmeyen bir commit'ten okur. file: ham bayt veya null (404); open: iki SHA'sı doğrulanmış açık paket.
export function loadVerified(request,ref){
 const json=async p=>{let r;try{r=await request(p)}catch(e){if(/\bHTTP 404\b/.test(e?.message||''))return null;throw e}if(r.status===404)return null;if(!r.ok)throw Error('Şehir arazisi HTTP '+r.status);return r.json()};
 const file=async path=>{let d=await json('/contents/'+path+'?ref='+ref);if(!d)return null;if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob');d=await json('/git/blobs/'+d.sha)}if(d?.encoding!=='base64'||typeof d.content!=='string'||d.content.length>6*1024*1024)throw Error('Şehir arazisi paketi');return fromBase64(d.content)};
 const open=async(r,limit,cache=null)=>{if(!cache)return openPack(file,r,limit);const b=await cache.get(r.path+':'+r.sha256,async()=>{const x=await openPack(file,r,limit);if(!x)throw Error('Şehir arazisi eksik');return x.buffer});return new Uint8Array(b)};
 return {file,open};
}
const catalogs=new WeakMap();
export function clearCityGround(request){catalogs.delete(request)}
export async function loadCityGround(request,facade,meshHash=null,cache=null){
 const {file:get,open}=loadVerified(request,CITY_GROUND_REF);
 let task=catalogs.get(request);if(!task){task=get(CATALOG).then(b=>b&&JSON.parse(new TextDecoder().decode(b)));catalogs.set(request,task)}
 let catalog;try{catalog=await task}catch(e){if(catalogs.get(request)===task)catalogs.delete(request);throw e}
 if(!catalog){catalogs.delete(request);return null}
 if(catalog.format!=='rtw-city-ground-1'||!Array.isArray(catalog.cities))throw Error('Şehir arazisi kataloğu');
 const record=catalog.cities.find(r=>r.facade===facade);if(!record)return null;checkRecord(record);
 const kept=(r,limit)=>open(r,limit,cache);
 const raw=await kept(record,4*1024*1024);if(!raw)return null;
 const w=record.width,h=record.height,points=(w*16+1)*(h*16+1);let at=w*h*TILE_BYTES;const take=n=>raw.subarray(at,at+=n);
 const out={record,texture:raw.subarray(0,at),heights:take(points),weights:take(points),alpha:take(w*h*4096),water:null,frame:null};
 if(record.water&&catalog.water)out.water={...catalog.water,data:await kept(catalog.water,2*1024*1024)};
 const frame=catalog.frames?.find(f=>f.facade===facade&&f.meshHash===meshHash);
 if(frame){const [nw,nh]=frame.normal,n=frame.vertices*24,b=await kept(frame,4*1024*1024);if(b.length!==n+nw*nh/4)throw Error('Teğet tabanı');const v=new Float32Array(b.slice(0,n).buffer);out.frame={primitive:frame.primitive,textureHash:frame.textureHash,normal:v.subarray(0,n/8),tangent:v.subarray(n/8),map:b.subarray(n),width:nw,height:nh}}
 return out;
}
// 512×256 parçanın sol yarısı renk (alfa: 1−parlaklık), sağ yarısı normal (R,G) ve keskinlik (B). Satır 0 güneydir.
export async function decodeAtlas(ground,pause){
 const {width:w,height:h}=ground.record,W=w*256,color=new Uint8Array(W*h*256*4),normal=new Uint8Array(color.length);
 await decodeAll(w*h,i=>ground.texture.subarray(i*TILE_BYTES,(i+1)*TILE_BYTES),(i,rgba)=>{const cx=i%w*256,cy=Math.floor(i/w)*256;for(let y=0;y<256;y++){const s=y*2048,d=((cy+y)*W+cx)*4;color.set(rgba.subarray(s,s+1024),d);normal.set(rgba.subarray(s+1024,s+2048),d)}},{pause});
 return {width:W,height:h*256,color,normal};
}
export function groundRect(placement,origin){
 const {landscape:l}=cityPlacement(placement.x,placement.y,placement.facade);if(!l)return null;const [ox,oy]=origin,x0=l.left-1.5-ox,south=oy-(l.bottom-1.5);
 return {x0,x1:x0+l.width,z0:south-l.height,z1:south,width:l.width,height:l.height};
}
// base(x,z) kare biriminde zemin yüksekliğidir. Çıktı: kare biriminde yükseklik, satır 0 güney.
export function groundHeights(ground,rect,base=()=>0){
 const {width:w,height:h,low,high}=ground.record,W=w*16+1,H=h*16+1,under=new Float32Array(W*H);
 for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++)under[k]=base(rect.x0+x/16,rect.z1-y/16)*CELL_UNITS;
 return modifyTerrain(under,ground.heights,ground.weights,low,high).map(v=>v/CELL_UNITS);
}
export function groundGeometry(record,rect,heights){
 const W=record.width*16+1,H=record.height*16+1,position=new Float32Array(W*H*3),uv=new Float32Array(W*H*2),index=new Uint32Array((W-1)*(H-1)*6);
 for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){position.set([rect.x0+x/16,heights[k],rect.z1-y/16],k*3);uv.set([x/(W-1),y/(H-1)],k*2)}
 for(let y=0,k=0;y<H-1;y++)for(let x=0;x<W-1;x++,k+=6){const a=y*W+x;index.set([a,a+1,a+W,a+1,a+W+1,a+W],k)}
 return {position,uv,index};
}
const g=v=>Number.isInteger(v)?v+'.':String(v),v3=a=>'vec3('+a.map(g).join(',')+')';
// Eksen: istemcide kuzey +z, sahnede −z. n, l ve bakış aynı biçimde çevrilir.
const SCENE_LIGHT=[LIGHT.dir[0],LIGHT.dir[1],-LIGHT.dir[2]];
export const LIGHT_GLSL=`
const vec3 cityLight=${v3(SCENE_LIGHT)};const vec3 cityTint=${v3(LIGHT.color)};
vec3 cityAmbient(float back){vec3 a=${v3(LIGHT.ambient)};return mix(a*.3,vec3((a.x+a.y+a.z)/3.),2./3.)*mix(.1,1.,back);}
vec3 cityDecode(vec2 rg){vec2 n=rg*2.-1.;return vec3(n,sqrt(1.-clamp(dot(n,n),0.,1.)));}
vec3 terrainShade(vec3 c,float a,vec3 n,float gloss,vec3 eye){
 float d=clamp(smoothstep(.2,.8,clamp(dot(n,cityLight),0.,1.)),0.,.7);vec3 lamp=${g(LIGHT.atten)}*cityTint;
 vec3 half_=normalize(eye+vec3(-.4,0.,-.5));vec3 spec=lamp*pow(clamp(dot(half_,n),0.,1.),exp2(gloss*10.+1.))*(1.-a);
 return sqrt((lamp*d+cityAmbient(1.-d))*c*c+spec);
}
vec3 underWater(vec3 c,float worldY){float r=sqrt(clamp((-24.-worldY*${g(CELL_UNITS)})/10.,0.,1.));return mix(c,mix(vec3(.437,.417,.218),vec3(.1,.1,.11),r),1.-(r-1.)*(r-1.));}
vec3 cityEncode(vec3 c){return mix(c*12.92,pow(c,vec3(.41666))*1.055-.055,step(vec3(.0031308),c));}
`;
// Bölge zeminine ve dağlara özgün arazi ışığını uygular; hole verilirse şehrin karesini zeminden keser.
// bump: arazi parçasının sağ yarısı (R,G nesne normali). Eğimi zaten içerir, köşe normali yerine geçer (tools/audit-city-ground.mjs).
export function clientTerrainLight(material,uniforms,bump=null){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey?.()||'';
 material.onBeforeCompile=(shader,renderer)=>{
  before?.call(material,shader,renderer);Object.assign(shader.uniforms,uniforms,bump?{cityBump:{value:bump}}:{});
  shader.vertexShader='varying vec3 vCity;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vec4 cityAt=vec4(transformed,1.);\n #ifdef USE_INSTANCING\n cityAt=instanceMatrix*cityAt;\n #endif\n vCity=(modelMatrix*cityAt).xyz;');
  shader.fragmentShader='varying vec3 vCity;uniform float cityLit;uniform vec4 cityHole;\n'+(bump?'uniform sampler2D cityBump;\n':'')+LIGHT_GLSL+shader.fragmentShader.replace('#include <map_fragment>','if(vCity.x>cityHole.x&&vCity.x<cityHole.y&&vCity.z>cityHole.z&&vCity.z<cityHole.w)discard;\n#include <map_fragment>').replace('#include <colorspace_fragment>','if(cityLit>.5){'+(bump?'vec3 q=cityDecode(texture2D(cityBump,vMapUv).rg),cityN=normalize(vec3(q.x,q.z,-q.y));':'vec3 cityN=normalize((vec4(normal,0.)*viewMatrix).xyz);')+'gl_FragColor.rgb=terrainShade(cityEncode(diffuseColor.rgb),1.,cityN,0.,normalize(cameraPosition-vCity));}else{\n#include <colorspace_fragment>\n}');
 };
 material.customProgramCacheKey=()=>key+'|rtw-client-light-1'+(bump?'b':'');material.needsUpdate=true;return material;
}
export const NO_HOLE=[1e6,1e6,1e6,1e6];
// Erebor'un dağı (55005/0) ve Ayrıkvadi'nin kayası (35008/1): building_fancy_extend_v8. Tex0.a → 1−parlaklık, Tex1.rg → normal, Tex1.b → keskinlik. İkinci eksen cross(N,T).
export function fancyMaterial(THREE,color,frame,geometry){
 if(geometry.attributes.position.count*3!==frame.normal.length)throw Error('Teğet tabanı köşe sayısı');
 // Kaynak eksen sol elli: normal ve teğetin z'si köşelerle birlikte çevrilir.
 const flip=a=>Float32Array.from(a,(v,i)=>i%3===2?-v:v);geometry.setAttribute('normal',new THREE.BufferAttribute(flip(frame.normal),3));geometry.setAttribute('cityTangent',new THREE.BufferAttribute(flip(frame.tangent),3));
 const {rgba,errors}=decodeAstc(frame.map,frame.width,frame.height,8,8);if(errors)throw Error('Normal haritası');
 const normal=new THREE.DataTexture(new Uint8Array(rgba.buffer),frame.width,frame.height);normal.wrapS=normal.wrapT=THREE.RepeatWrapping;normal.magFilter=THREE.LinearFilter;normal.minFilter=THREE.LinearMipmapLinearFilter;normal.generateMipmaps=true;normal.needsUpdate=true;
 return new THREE.ShaderMaterial({uniforms:{map:{value:color},tex1:{value:normal}},
  vertexShader:'attribute vec3 cityTangent;varying vec2 vUv;varying vec3 vN,vT,vCity;void main(){vUv=uv;mat3 m=mat3(modelMatrix);vN=normalize(m*normal);vT=normalize(m*cityTangent);vec4 p=modelMatrix*vec4(position,1.);vCity=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:LIGHT_GLSL+`uniform sampler2D map,tex1;varying vec2 vUv;varying vec3 vN,vT,vCity;
  void main(){vec4 c=texture2D(map,vUv),t=texture2D(tex1,vUv);vec3 q=cityDecode(t.rg),b=-cross(vN,vT),n=normalize(vT*q.x+b*q.y+vN*q.z);
   float d=dot(n,cityLight);vec3 lamp=${g(LIGHT.atten)}*cityTint,h=normalize(normalize(cameraPosition-vCity)+cityLight);
   vec3 spec=lamp*pow(clamp(dot(h,n),0.,1.),exp2(t.b*10.+1.))*(1.-c.a);
   gl_FragColor=vec4(sqrt((lamp*clamp(d,0.,1.)+cityAmbient(clamp(-d,0.,1.)))*c.rgb*c.rgb+spec),1.);}`});
}
function waterMesh(THREE,water,rect,y,textures){
 const [nw,nh]=water.normal,[rw,rh]=water.reflect,n=nw*nh/4,make=(data,w,h)=>{const {rgba,errors}=decodeAstc(data,w,h,8,8);if(errors)throw Error('Su dokusu');const t=new THREE.DataTexture(new Uint8Array(rgba.buffer),w,h);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;textures.push(t);return t};
 const geometry=new THREE.PlaneGeometry(rect.width,rect.height);geometry.rotateX(-Math.PI/2);
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{wave:{value:make(water.data.subarray(0,n),nw,nh)},sky:{value:make(water.data.subarray(n),rw,rh)},time:{value:0}},
  vertexShader:'varying vec3 vCity;void main(){vec4 p=modelMatrix*vec4(position,1.);vCity=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`uniform sampler2D wave,sky;uniform float time;varying vec3 vCity;
  void main(){if(max(abs(vCity.x),abs(vCity.z))>11.5)discard;vec2 u=vCity.xz+.5;float a=fract(.4*time),b=fract(.4*time+.5);
   vec3 t=mix(texture2D(wave,u+vec2(0.,.125*a)).xyz,texture2D(wave,u+vec2(0.,.125*b)+.5).xyz,2.*abs(.5-a));
   vec3 n=normalize(mix(vec3(0.,1.,0.),vec3(t.x*2.-1.,t.z,t.y*2.-1.),.25)),e=normalize(cameraPosition-vCity)*vec3(1.,1.,-1.),r=normalize(reflect(-e,n));
   vec2 s=vec2(atan(r.z,r.x)*.159+.5,1.-r.y)*4.;float f=mix(.1,1.,pow(1.-clamp(dot(e,n),0.,1.),.8));
   gl_FragColor=vec4(mix(vec3(.35,.5,.5),texture2D(sky,s,-1.).rgb*1.4,clamp(f-.1,0.,1.)),clamp(.2+f,0.,1.));}`});
 const mesh=new THREE.Mesh(geometry,material);mesh.position.set((rect.x0+rect.x1)/2,y+WATER_LEVEL/CELL_UNITS,(rect.z0+rect.z1)/2);mesh.renderOrder=-1;mesh.name='Şehir nehir suyu';return mesh;
}
// Şehir arazisi örgüsü. setBase zemin dokusu değişince, relief yükseklik kabartması açılıp kapanınca çağrılır.
export async function cityGroundMesh(THREE,ground,rect,level,{pause,under=()=>0}={}){
 const atlas=await decodeAtlas(ground,pause),{record}=ground,textures=[];
 const make=(data,w,h,format=THREE.RGBAFormat)=>{const t=new THREE.DataTexture(data,w,h,format);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.anisotropy=4;t.needsUpdate=true;textures.push(t);return t};
 const parts=groundGeometry(record,rect,groundHeights(ground,rect,under)),geometry=new THREE.BufferGeometry(),position=new THREE.BufferAttribute(parts.position,3);
 geometry.setAttribute('position',position);geometry.setAttribute('uv',new THREE.BufferAttribute(parts.uv,2));geometry.setIndex(new THREE.BufferAttribute(parts.index,1));geometry.computeVertexNormals();
 const material=new THREE.ShaderMaterial({uniforms:{colorMap:{value:make(atlas.color,atlas.width,atlas.height)},normalMap2:{value:make(atlas.normal,atlas.width,atlas.height)},alphaMap2:{value:make(new Uint8Array(ground.alpha),record.width*64,record.height*64,THREE.RedFormat)},baseMap:{value:null},baseUv:{value:new THREE.Matrix3()},hasBase:{value:0}},
  vertexShader:'varying vec2 vUv;varying vec3 vCity;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vCity=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:LIGHT_GLSL+`uniform sampler2D colorMap,normalMap2,alphaMap2,baseMap;uniform mat3 baseUv;uniform float hasBase;varying vec2 vUv;varying vec3 vCity;
  void main(){if(max(abs(vCity.x),abs(vCity.z))>11.5)discard;float a=texture2D(alphaMap2,vUv).r;vec4 c=texture2D(colorMap,vUv),t=texture2D(normalMap2,vUv);
   vec3 base=hasBase>.5?cityEncode(texture2D(baseMap,(baseUv*vec3(.5+vCity.x/23.,.5-vCity.z/23.,1.)).xy).rgb):vec3(.27,.32,.23);
   c=mix(vec4(base,1.),c,a);vec3 q=cityDecode(t.rg),n=normalize(mix(vec3(0.,1.,0.),vec3(q.x,q.z,-q.y),a));
   gl_FragColor=vec4(underWater(terrainShade(c.rgb,c.a,n,t.b*a,normalize(cameraPosition-vCity)),vCity.y),1.);}`});
 const group=new THREE.Group(),mesh=new THREE.Mesh(geometry,material);mesh.position.y=level;mesh.name='Şehir arazisi';group.add(mesh);
 const water=ground.water?waterMesh(THREE,ground.water,rect,level,textures):null;if(water)group.add(water);
 return {group,mesh,water,hole:[rect.x0+.01,rect.x1-.01,rect.z0+.01,rect.z1-.01],
  setBase(map){if(map)map.updateMatrix();material.uniforms.baseMap.value=map;material.uniforms.hasBase.value=map?1:0;if(map)material.uniforms.baseUv.value.copy(map.matrix)},
  relief(base){const h=groundHeights(ground,rect,(x,z)=>under(x,z)+base(x,z));for(let k=0;k<h.length;k++)position.setY(k,h[k]);position.needsUpdate=true;geometry.computeBoundingSphere()},
  setTime(t){if(water)water.material.uniforms.time.value=t},
  dispose(){for(const t of textures)t.dispose();geometry.dispose();material.dispose();if(water){water.geometry.dispose();water.material.dispose()}}};
}
