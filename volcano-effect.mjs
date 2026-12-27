// Hüküm Dağı dumanı: huoshan01.sfx. Kaynak: scenes3d.npk içindeki sfx, gim, mtg, mesh ve okunabilir gölgelendirici kaynağı; UV kayması libclient.so.
// Kanıt düzeyi: Ö = özgün dosyadan okundu, Ç = veriden çıkarım. Ç olanlar plan çıktısında ayrıca işaretlenir.
import {readAstcKtx,decodeAstc} from './astc-decode.mjs';
export const SMOKE='fx/effect/scenes/npc_city/huoshan/huoshan01.sfx';
// Malzeme saydamlık kipi (Ö: libclient 0x12a6000, gölgelendirici makroları).
export const TRANSPARENT=Object.freeze({1:'opak',2:'karışım, derinlik yazmaz',3:'alfa testi',4:'karışım, derinlik yazar',5:'toplamalı, derinlik yazmaz',6:'karışım + alfa testi'});
// Kareler arası doğrusal ara değer (Ö: 0x12ea09c, Interpolator 0 → 0x12f2934). Uçlarda ilk/son değer kalır.
export function sampleFrames(frames,t){
 if(!frames?.length)return null;if(t<=frames[0].time)return frames[0].value;
 for(let i=1;i<frames.length;i++)if(t<frames[i].time){const a=frames[i-1],b=frames[i],k=(t-a.time)/(b.time-a.time);return Array.isArray(a.value)?a.value.map((v,j)=>v+(b.value[j]-v)*k):a.value+(b.value-a.value)*k}
 return frames.at(-1).value;
}
// UV kayması (Ö: 0x12e8094, 0x12e9bf4; saat 0x14d766c/0x14d78d4): saat |hız| ile ilerler, süre dolunca kalanla başa döner; kayma = saat·işaret/süre + başlangıç.
// Ö: saat birimi milisaniyedir. UV saati (0x14d7990) ile çizici saati (0x120bb40) aynı kare süresini toplar; gölgelendirici zamanı çizici saatinin 1/1000'idir (0x11e3d84).
export function uvOffset({speed=0,duration=100,offset=0},seconds){if(!speed)return offset;const clock=Math.abs(speed)*seconds*1000%duration;return offset+Math.sign(speed)*clock/duration}
// Gölgelendirici zamanı (Ö: 0x128a890): modf(ms·1e-5)·100, yani saniye ama her 100 saniyede sıfırlanır; tam yüzler ayrıca FrameTimeIndex'e yazılır.
export const frameTime=seconds=>{const t=seconds/100;return (t-Math.trunc(t))*100};
// Işık karesi karışımı (Ö: 0x9d4414 sabitleri, 0x9cfb1c → 0x126e64c aygıt durumu, common/shader/blendadd.fx). gain: doku renginin ve alfasının çarpanı.
const ADD=['SrcAlpha','One'],MIX=['SrcAlpha','OneMinusSrcAlpha'];
export const SPRITE_BLEND=Object.freeze({0:{factors:MIX,gain:1},1:{factors:['SrcColor','OneMinusSrcColor'],gain:1},2:{factors:ADD,gain:1},3:{factors:['DstColor','Zero'],gain:1,addColor:true},4:{factors:ADD,gain:1},5:{factors:ADD,gain:4},6:{factors:MIX,gain:4},7:{factors:MIX,gain:2},8:{factors:ADD,gain:2}});
const kids=(n,tag)=>n.children.filter(c=>c.tag===tag),framesOf=n=>n?kids(n,'Frame').map(f=>({time:f.attrs.Time,value:f.attrs.Value})):[];
const argb=([a,r,g,b])=>[r/255,g/255,b/255,a/255]; // Ç: açılış/kapanış kareleri alfa=255 ile siyahtan beyaza gider
function track(n){
 const t={};const s=kids(n,'TrackScale')[0],r=kids(n,'TrackRotate')[0];
 if(s){const [x,y,z]=['XScale','YScale','ZScale'].map(k=>framesOf(kids(s,k)[0]));t.scale=s.attrs.YZCopyFromX?[x,x,x]:[x,y,z]}
 if(r)t.rotate={axis:r.attrs.AxesDir,from:r.attrs.StartAngle,to:r.attrs.EndAngle,seconds:r.attrs.TimeLen};
 return t;
}
// Efekt ağacını çizim listesine çevirir. level: 0 düşük, 2 orta, 4 yüksek (Ç: RenderLevel ile L_/M_/H_ ad önekleri birebir eşleşir).
export function effectPlan(root,level=4){
 if(root.tag!=='FxGroup')throw Error('Efekt kökü');const draws=[],skipped=[];
 const visit=(n,chain)=>{for(const c of n.children){
  if(!['Dummy','Model','Sprite','ParticleRes','PolyTube'].includes(c.tag))continue;const a=c.attrs,name=a.Name;
  if(a.FxIgnore){skipped.push({name,type:c.tag,reason:'özgün dosyada kapalı'});continue}
  const step={position:a.PosOffset,...track(c)},next=[...chain,step];
  if(c.tag==='Dummy'){visit(c,next);continue}
  if((a.RenderLevel??0)>level){skipped.push({name,type:c.tag,reason:'kalite düzeyi '+a.RenderLevel});continue}
  const size=framesOf(kids(c,'ScaleFrame')[0]),comp=kids(c,'ShaderComponent')[0],uniforms={};
  for(const u of comp?kids(comp,'Uniforms'):[]){for(const k of u.children)if(k.tag.endsWith('_Keyframe'))uniforms[k.tag.slice(0,-9)]=framesOf(k).map(f=>({time:f.time,value:Array.isArray(f.value)?argb(f.value):f.value}))}
  draws.push({type:c.tag,name,chain:next,size,uniforms,bias:a.RenderBias??0,order:draws.length,...(c.tag==='Model'?{model:a.ModelName.replaceAll('\\','/'),mode:a.TransparentMode||null}:{texture:a.Texture,radius:a.Radius,ratio:a.TextureRatio??1,blend:a.BlendMode,facing:a.DirType<2,direction:a.Direction,depthTest:a.EnableZBuffer!==false,color:framesOf(kids(c,'ColorFrame')[0]).map(f=>({time:f.time,value:argb(f.value)}))})});
 }};
 visit(root,[]);return {draws,skipped};
}
// Malzeme: doku, gölgelendirici değerleri ve Tex0 kayması.
export function smokeMaterial(root){
 const find=(n,t)=>n.tag===t?n:n.children.reduce((r,c)=>r||find(c,t),null),table=find(root,'ParamTable'),state=find(root,'RenderStates'),stage=find(root,'Stage0')?.attrs||{},param={};
 for(const c of table.children)param[c.tag]=c.attrs.Value;
 return {shader:find(root,'Technique').attrs.TechName.split('\\').pop().split('.')[0],param,mode:find(root,'TransparentMode')?.attrs.TransparentMode??1,cull:state.attrs.CullBack==='True',
  uv:stage.TextureAnim==='True'?{u:{scale:Number(stage.UScale),speed:Number(stage.USpeed),duration:Number(stage.UTime),offset:Number(stage.UOffset)},v:{scale:Number(stage.VScale),speed:Number(stage.VSpeed),duration:Number(stage.VTime),offset:Number(stage.VOffset)}}:null};
}
// Tek alt yüzeyli duman örgüsü: konum, normal, indeks, UV.
export function parseSmokeMesh(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(d.getUint32(0)!==0x3480c8bb||d.getUint32(12,true)!==bytes.length-16)throw Error('Mesh başlığı');
 const v=d.getUint32(16,true),t=d.getUint32(20,true);if(d.getUint16(26,true)!==1||d.getUint32(28,true)!==v||d.getUint32(32,true)!==t)throw Error('Tek yüzey bekleniyordu');
 const flag=d.getUint16(36+24*v,true),ix=38+24*v;if(flag!==0||ix+6*t+8*v>bytes.length)throw Error('Mesh akışı');
 const read=(o,n)=>Float32Array.from({length:n},(_,i)=>d.getFloat32(o+i*4,true)),index=Uint16Array.from({length:t*3},(_,i)=>d.getUint16(ix+i*2,true)),out={position:read(36,v*3),normal:read(36+12*v,v*3),uv:read(ix+6*t,v*2),index};
 if(index.some(i=>i>=v)||[...out.position,...out.normal,...out.uv].some(x=>!Number.isFinite(x)))throw Error('Mesh sınırı');return out;
}
// flow_water_mask(_zoff)_96.fx satır satır GLSL karşılığı. Sis ve REFLECTION_ENABLE bu malzemelerde kapalıdır.
export const VERTEX=`uniform vec2 u_scale;uniform vec2 u_shift;uniform vec2 u_tile;uniform vec2 u_speed;uniform float u_time;uniform float u_intensity;
varying vec2 vMask;varying vec2 vBase;varying vec2 vFlow;varying float vRim;
void main(){vec4 w=modelMatrix*vec4(position,1.0);vec3 n=normalize(mat3(modelMatrix)*normal),e=normalize(cameraPosition-w.xyz);
vMask=uv;vBase=((uv-.5)*u_scale+.5+u_shift)*u_tile;vFlow=vBase-u_time*u_speed;vRim=pow(abs(dot(n,e)),u_intensity);gl_Position=projectionMatrix*viewMatrix*w;}`;
export const FRAGMENT=`uniform sampler2D t_base;uniform sampler2D t_normal;uniform sampler2D t_mask;uniform vec3 water_color;uniform float water_alpha;uniform float change_color_bright;uniform float distort_intensity;uniform float AlphaMtl;
varying vec2 vMask;varying vec2 vBase;varying vec2 vFlow;varying float vRim;
void main(){vec2 d=(texture2D(t_normal,vFlow).xy*2.0-1.0)*.2*distort_intensity;vec4 c=texture2D(t_base,vBase+d)*change_color_bright;
gl_FragColor=vec4(c.rgb*(1.0-water_alpha)+water_color*water_alpha,c.a*AlphaMtl*vRim*texture2D(t_mask,vMask).a);}`;
// uvmapnew_nx (Ö): arşivdeki Splendor paketi 40348327 içindeki ForwardPassPS ve ondan önceki sayı ifadeleri. İfade kodları libclient Opera::UniformExpression sınıflarıyla çözüldü:
// Scalar.x = cos(2π·angle_uv), .y = sin(2π·angle_uv); Vector0 = color·intensity; Vector1 = (tiling_x, tiling_y); Vector2 = zaman·speed·(dire_x, dire_y). Buradaki zaman 100 saniyede sıfırlanmaz.
export const MAP_VERTEX=`varying vec2 vMask;void main(){vMask=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0);}`;
export const MAP_FRAGMENT=`uniform sampler2D t_mask;uniform sampler2D t_map;uniform sampler2D t_noise;uniform vec2 u_turn;uniform vec2 u_tile;uniform vec2 u_shift;uniform vec3 u_color;uniform float AlphaMtl;varying vec2 vMask;
void main(){vec2 p=vMask-.5;vec2 q=vec2(p.x*u_turn.x-p.y*u_turn.y,p.x*u_turn.y+p.y*u_turn.x)+.5;vec3 m=texture2D(t_map,q).xyz;m*=m;vec3 k=texture2D(t_mask,vMask).xyz;k*=k;
float n=texture2D(t_noise,m.xy*u_tile+u_shift).x;vec3 c=m.x*k*u_color*n*n;gl_FragColor=vec4(sqrt(max(c,vec3(0.0))),clamp(c.x,0.0,1.0)*AlphaMtl);}`;
export const mapShift=(p,seconds)=>[p.dire_x??0,p.dire_y??1].map(d=>seconds*(p.speed??.1)*d);
const SPRITE_VERTEX=`uniform vec2 u_size;uniform float u_facing;varying vec2 vMask;void main(){vMask=uv;vec4 c=modelMatrix*vec4(position*vec3(u_size,1.0),1.0);if(u_facing>.5){c=viewMatrix*vec4(modelMatrix[3].xyz,1.0);c.xy+=position.xy*u_size;gl_Position=projectionMatrix*c;}else gl_Position=projectionMatrix*viewMatrix*c;}`;
const SPRITE_FRAGMENT=`uniform sampler2D t_base;uniform vec4 u_color;uniform float u_gain;varying vec2 vMask;void main(){vec4 c=texture2D(t_base,vMask)*u_gain*u_color;gl_FragColor=vec4(c.rgb,min(c.a,1.0));}`;
const FLOW=new Set(['flow_water_mask_96','flow_water_mask_zoff_96']);
export const PORTED=new Set([...FLOW,'uvmapnew_nx']);
export const textureKeys=shader=>FLOW.has(shader)?['Tex0','NormalMap','TexReflection']:shader==='uvmapnew_nx'?['Tex1','Tex2','Tex3']:[];
// pack: tools/pack-volcano-effect.mjs çıktısı. Donanım ASTC açmıyorsa (çoğu masaüstü) aynı doku yazılımda çözülür.
// Sol elli NeoX eksenleri çevrilmeden bırakılır; eksen dönüşümü sahnenin işidir.
export function buildVolcano(THREE,renderer,pack,{level=0}={}){
 const native=renderer.extensions.has('WEBGL_compressed_texture_astc'),group=new THREE.Group(),bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),textures=new Map(),items=[],missing=[];
 const texture=path=>{if(!textures.has(path)){const k=readAstcKtx(bytes(pack.textures[path])),t=native?new THREE.CompressedTexture([{data:k.data,width:k.width,height:k.height}],k.width,k.height,THREE['RGBA_ASTC_'+k.block.join('x')+'_Format']):new THREE.DataTexture(new Uint8Array(decodeAstc(k.data,k.width,k.height,...k.block).rgba.buffer),k.width,k.height);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;textures.set(path,t)}return textures.get(path)};
 const place=(d,m,mesh,uniforms)=>{mesh.renderOrder=100+d.bias*20+d.order;mesh.frustumCulled=false;let parent=group;const nodes=d.chain.map(s=>{const n=new THREE.Group();n.position.fromArray(s.position);parent.add(n);parent=n;return [n,s]});parent.add(mesh);items.push({d,m,mesh,nodes,uniforms});};
 for(const d of effectPlan(pack.effect,level).draws){
  if(d.type==='Sprite'){
   const b=SPRITE_BLEND[d.blend];if(!b||b.addColor){missing.push(d.name+': karışım kipi '+d.blend);continue}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,1,0,1,1,0,1,-1,0,-1,-1,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
   const c=sampleFrames(d.color,0)??[1,1,1,1],uniforms={t_base:{value:texture(d.texture)},u_size:{value:new THREE.Vector2(d.radius,d.radius*d.ratio)},u_facing:{value:d.facing?1:0},u_color:{value:new THREE.Vector4(...c)},u_gain:{value:b.gain}};
   place(d,null,new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms,vertexShader:SPRITE_VERTEX,fragmentShader:SPRITE_FRAGMENT,transparent:true,depthWrite:false,depthTest:d.depthTest,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE[b.factors[0]+'Factor'],blendDst:THREE[b.factors[1]+'Factor']})),uniforms);continue}
  if(d.type!=='Model'){missing.push(d.name+': '+d.type);continue}
  const m=pack.models[d.model];if(!PORTED.has(m.material.shader)){missing.push(d.name+': '+m.material.shader+' taşınmadı');continue}
  const p=m.material.param,g=new THREE.BufferGeometry(),f=(k,x)=>p[k]??x;g.setAttribute('position',new THREE.Float32BufferAttribute(m.mesh.position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(m.mesh.normal,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(m.mesh.uv,2));g.setIndex(m.mesh.index);
  const mode=d.mode||m.material.mode,flow=FLOW.has(m.material.shader),turn=2*Math.PI*f('angle_uv',0),uniforms=flow?{t_base:{value:texture(p.Tex0)},t_normal:{value:texture(p.NormalMap)},t_mask:{value:texture(p.TexReflection)},water_color:{value:new THREE.Vector3(...f('water_color',[0,0,0]).slice(0,3))},water_alpha:{value:f('water_alpha',.5)},change_color_bright:{value:f('change_color_bright',1)},distort_intensity:{value:f('distort_intensity',1)},AlphaMtl:{value:1},u_intensity:{value:f('u_intensity',0)},u_tile:{value:new THREE.Vector2(f('u_tile',1),f('v_tile',1))},u_speed:{value:new THREE.Vector2(f('u_speed',0),f('v_speed',.1))},u_scale:{value:new THREE.Vector2(m.material.uv?.u.scale??1,m.material.uv?.v.scale??1)},u_shift:{value:new THREE.Vector2()},u_time:{value:0}}:{t_mask:{value:texture(p.Tex1)},t_map:{value:texture(p.Tex2)},t_noise:{value:texture(p.Tex3)},u_turn:{value:new THREE.Vector2(Math.cos(turn),Math.sin(turn))},u_tile:{value:new THREE.Vector2(f('tiling_x',1),f('tiling_y',1))},u_shift:{value:new THREE.Vector2()},u_color:{value:new THREE.Vector3(...f('color',[.05951124,1,.1499598]).slice(0,3).map(c=>c*f('intensity',30)))},AlphaMtl:{value:1}};
  place(d,m,new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms,vertexShader:flow?VERTEX:MAP_VERTEX,fragmentShader:flow?FRAGMENT:MAP_FRAGMENT,transparent:mode!==1,depthWrite:mode===1||mode===4,depthTest:!m.material.shader.includes('zoff'),blending:mode===5?THREE.AdditiveBlending:THREE.NormalBlending,side:m.material.cull?THREE.FrontSide:THREE.DoubleSide})),uniforms);
 }
 // DirType 2: kare Direction yönüne bakar (Ö: 0x9d4d54 bakış matrisi).
 const axis=new THREE.Vector3(),orient=(mesh,dir)=>{const z=new THREE.Vector3(0,0,1);mesh.quaternion.setFromUnitVectors(z,axis.fromArray(dir).normalize())};
 function update(seconds){for(const {d,m,mesh,nodes,uniforms:u} of items){
  for(const [n,s] of nodes){if(s.scale)n.scale.set(...s.scale.map(k=>sampleFrames(k,0)??1));if(s.rotate){const r=s.rotate,k=r.from===r.to?0:seconds/r.seconds%1;n.quaternion.setFromAxisAngle(axis.fromArray(r.axis).normalize(),(r.from+(r.to-r.from)*k)*Math.PI/180)}}
  if(!m){if(!d.facing)orient(mesh,d.direction);continue}mesh.scale.setScalar(sampleFrames(d.size,0)??1);const o=d.uniforms;if(o.AlphaMtl)u.AlphaMtl.value=sampleFrames(o.AlphaMtl,0);if(o.water_alpha)u.water_alpha.value=sampleFrames(o.water_alpha,0);if(o.water_color)u.water_color.value.fromArray(sampleFrames(o.water_color,0));
  if(m.material.shader==='uvmapnew_nx'){u.u_shift.value.set(...mapShift(m.material.param,seconds));continue}
  if(m.material.uv)u.u_shift.value.set(uvOffset(m.material.uv.u,seconds),uvOffset(m.material.uv.v,seconds));u.u_time.value=frameTime(seconds);}}
 update(0);group.name='Hüküm Dağı dumanı';
 return {group,update,missing,dispose(){for(const {mesh} of items){mesh.geometry.dispose();mesh.material.dispose()}for(const t of textures.values())t.dispose()}};
}
