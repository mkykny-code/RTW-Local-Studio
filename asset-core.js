// Only read user-selected data. No package code, external paths or network calls.
const M=1024**2, N=2143, C=N*N, enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i});
export function crc(a){let x=0xffffffff;for(let i=0;i<a.length;i++)x=(x>>>8)^crcTable[(x^a[i])&255];return (x^0xffffffff)>>>0}
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
async function slice(f,start,len){
 check(Number.isSafeInteger(start)&&start>=0&&len>=0&&start+len<=f.size,'Eksik veya bozuk kayıt');
 return new Uint8Array(await f.slice(start,start+len).arrayBuffer())
}
async function unpack(blob,format,limit){
 const reader=blob.stream().pipeThrough(new DecompressionStream(format)).getReader();
 const a=new Uint8Array(limit);let offset=0;
 try{for(;;){let {done,value}=await reader.read();if(done)break;
   check(offset+value.length<=limit,'Boyut sınırı aşıldı');a.set(value,offset);offset+=value.length}}
 finally{await reader.cancel().catch(()=>{})}
 return a.subarray(0,offset)
}
const safe=s=>s.length>0&&s.length<=512&&!/(^[/\\]|^[a-z]:|(?:^|[/\\])\.\.(?:[/\\]|$)|[\x00-\x1f])/i.test(s);
export async function directory(f){
 const start=Math.max(0,f.size-65557),tail=await slice(f,start,f.size-start),v=view(tail);
 let i=tail.length-22;
 for(;i>=0;i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===tail.length)break;
 check(i>=0,'ZIP biçiminde değil veya arşiv eksik');
 const n=v.getUint16(i+10,true),size=v.getUint32(i+12,true),pos=v.getUint32(i+16,true);
 check(n!==65535&&v.getUint32(i+4,true)===0&&size<=20*M&&pos+size<=start+i,'Çok parçalı, ZIP64 veya büyük arşiv dizini');
 const bytes=await slice(f,pos,size),d=view(bytes),entries=[];let k=0;
 for(let j=0;j<n;j++){
  check(k+46<=size&&d.getUint32(k,true)===0x02014b50,'Dizin bozuk');
  const u=a=>d.getUint16(k+a,true),w=a=>d.getUint32(k+a,true),l=u(28),end=k+46+l+u(30)+u(32);
  check(end<=size,'Dosya adı eksik');
  let path='';try{path=dec.decode(bytes.subarray(k+46,k+46+l)).replaceAll('\\','/')}catch{}
  if(path&&!path.endsWith('/')&&safe(path))entries.push({path,flags:u(8),method:u(10),checksum:w(16),compressed:w(20),size:w(24),at:w(42),boundary:pos});
  k=end;
 }
 return entries
}
export async function read(f,e){
 if(e.direct)return slice(f,0,f.size);
 check(!(e.flags&1)&&[0,8].includes(e.method),'Korumalı veya desteklenmeyen sıkıştırma');
 const h=view(await slice(f,e.at,30)),offset=e.at+30+h.getUint16(26,true)+h.getUint16(28,true);
 check(h.getUint32(0,true)===0x04034b50&&offset+e.compressed<=e.boundary&&h.getUint16(8,true)===e.method&&!(h.getUint16(6,true)&1),'Yerel başlık hatası');
 const a=e.method===0?await slice(f,offset,e.compressed):await unpack(f.slice(offset,offset+e.compressed),'deflate-raw',e.size);
 check(a.length===e.size&&crc(a)===e.checksum,'CRC veya uzunluk uyuşmuyor');return a
}
export function glbInfo(a){
 const d=view(a),n=d.getUint32(12,true);
 check(d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===a.length&&d.getUint32(16,true)===0x4e4f534a&&n+20<=a.length,'GLB başlığı geçersiz');
 const json=JSON.parse(dec.decode(a.subarray(20,20+n)));
 check(json.asset?.version==='2.0'&&json.meshes?.length,'GLB 2.0 geometrisi eksik');
 const labels=(json.nodes||[]).filter(x=>Number.isInteger(x.mesh)&&typeof x.name==='string').map(x=>x.name.slice(0,140));
 let triangles=0;
 for(const mesh of json.meshes)for(const prim of mesh.primitives||[]){
   const accessor=json.accessors?.[prim.indices??prim.attributes?.POSITION];
   if((prim.mode??4)===4&&Number.isSafeInteger(accessor?.count)&&accessor.count>=0)triangles+=Math.floor(accessor.count/3)
 }
 const sceneName=labels.find(name=>/(?:minas[-_ ]?tirith|fortress|castle|citadel|city|stronghold|ş[e]hir|kale)/i.test(name));
 return {triangles,materials:json.materials?.length||0,sceneName,meshes:json.meshes.length,embedded:(json.images||[]).filter(x=>Number.isInteger(x.bufferView)||x.uri?.startsWith('data:')).length,external:[...(json.buffers||[]),...(json.images||[])].filter(x=>x.uri&&!x.uri.startsWith('data:')).length}
}
export function objGLB(a){
 // Triangulate simple convex OBJ faces. Geometry only.
 const vertices=[],tri=[],min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
 for(const line of dec.decode(a).split(/\r?\n/)){
  const [kind,...words]=line.split('#')[0].trim().split(/\s+/);
  if(kind==='v'){
   const p=words.slice(0,3).map(Number);check(p.length===3&&p.every(x=>Number.isFinite(Math.fround(x)))&&vertices.length<300000,'Geçersiz veya büyük OBJ');vertices.push(p)
  }else if(kind==='f'){
   check(words.length>=3&&words.length<4096,'Geçersiz yüz');
   const ids=words.map(w=>{let j=Number(w.split('/')[0]);check(Number.isInteger(j)&&j!==0,'Geçersiz indis');return j<0?vertices.length+j:j-1});
   for(let i=2;i<ids.length;i++)for(const j of [ids[0],ids[i-1],ids[i]]){
    check(vertices[j]&&tri.length<1800000,'OBJ sınırı veya hatalı indis');
    vertices[j].forEach((q,k)=>{const x=Math.fround(q);tri.push(x);min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x)})
   }
  }
 }
 check(tri.length,'OBJ yüz içermiyor');
 const bytes=tri.length*4,doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:bytes}],bufferViews:[{buffer:0,byteLength:bytes,target:34962}],accessors:[{bufferView:0,componentType:5126,count:tri.length/3,type:'VEC3',min,max}]};
 const j=enc.encode(JSON.stringify(doc)),n=(j.length+3)&~3,a2=new Uint8Array(28+n+bytes),v=view(a2);
 [0x46546c67,2,a2.length,n,0x4e4f534a].forEach((x,i)=>v.setUint32(i*4,x,true));a2.fill(32,20,20+n);a2.set(j,20);v.setUint32(20+n,bytes,true);v.setUint32(24+n,0x004e4942,true);
 tri.forEach((x,i)=>v.setFloat32(28+n+4*i,x,true));return a2
}
export function mapData(a,b){
 check(a.length===C&&(!b||b.length===2*C),'Harita sürümü veya boyutu farklı');
 const out=new Uint8Array(2*C),counts=Array(8).fill(0);let linked=0;
 for(let i=0;i<C;i++){
  counts[out[i]=a[i]&7]++;
  let j=i;
  if(b)for(let k=0;k<4&&b[j*2]===127;k++){
    let p=b[2*j+1],dx=p>>4,dy=p&15;
    if(!p||dx*N>j||dy>j%N)break;
    j-=dx*N+dy
  }
  out[C+i]=b?b[2*j]:127;
  if(b&&b[2*i]===127&&out[C+i]!==127)linked++
 }
 return {bytes:out,counts,linked,resources:!!b}
}
const expected=['world3d_1','world3d_2','scenes3d','model_1','model_2','model_3','others','res_builtin'].map(x=>x+'.npk');
const group=n=>/^world3d|^scenes3d/.test(n)?'Dünya / sahne':/^model/.test(n)?'Model':/^ui/.test(n)?'Arayüz':/^script/.test(n)?'Betik':/^wwise/.test(n)?'Ses':'Diğer';
export async function scan(files,progress=()=>{},maxMB=48,gallery=false,studio=false){
 const parts={},rawSources={};
 const log={inputs:files.length,entries:0,npk:[],models:[],images:0,skipped:0,notes:[],tested:0,failures:0,inner:0},images=[],outputs=[],maps=new Map(),seen=new Set(),refs=[];
 let budget=320*M,exportSize=0,items=0,work=0;
 function skip(n,msg){log.skipped++;if(log.notes.length<60)log.notes.push(n.slice(-96)+' · '+msg)}
 function keep(name,a){if(exportSize+a.length>maxMB*M||outputs.length>=80){skip(name,'Çıktı sınırı');return}exportSize+=a.length;outputs.push({name,bytes:a})}
 async function visit(file,root,depth){
  const isZip=/\.(apk|obb|zip)$/i.test(root);
  const entries=isZip?await directory(file):[{path:file.name,size:file.size,compressed:file.size,direct:true}];
  if(depth)log.inner++;
  log.entries+=entries.length;
  const names=new Set(entries.map(e=>e.path.toLowerCase()));
  for(const e of entries){
   if(++items>180000)throw Error('Dosya sayısı sınırı');
   const path=e.path,n=path.split('/').pop().toLowerCase(),id=(e.direct?'':root+'!')+path,ext=n.split('.').pop();
   if(!(items%600))progress(log.entries+' kayıt · '+items+' incelendi');
   if(ext==='npk'){
    if(log.npk.length<800)log.npk.push({file:n,group:group(n),bytes:e.size});else skip(n,'Katalog sınırı');
    if(e.size)seen.add(n);continue
   }
   const archive=['apk','obb','zip'].includes(ext),model=['glb','obj','gltf'].includes(ext),image=['webp','png','jpg','jpeg'].includes(ext),map=/^(map_all_data|resources_in_map)\.bin(\.zlib)?$/.test(n);
   if(studio){
    const special=/^(world|labels|terrain-type)-1\.0\.412132(-en)?\.(json|bin)$/.exec(n);
    if(special){
     if(e.size>15*M||e.compressed>16*M||e.size>budget||parts[special[1]]){skip(n,'Katman sınırı veya tekrar');continue}
     budget-=e.size;
     try{const raw=await read(file,e);parts[special[1]]=special[1]==='terrain-type'?raw:JSON.parse(dec.decode(raw));rawSources[special[1]]=id}
     catch(err){log.failures++;skip(n,err.message)}
     continue
    }
    if(!model&&!map&&!archive&&!image)continue
   }
   if(image)log.images++;
   if(gallery&&!image&&!archive)continue;
   if(!archive&&!model&&!image&&!map)continue;
   if(!gallery&&image&&(images.length>=12||!/(?:ground|texture|terrain|diffuse|albedo|world|map)/i.test(n)&&!e.direct))continue;
   if(archive&&depth>=2){skip(n,'İç arşiv derinliği');continue}
   if(e.size>budget||e.size>(archive?96:ext==='obj'?5:image?6:24)*M||e.compressed>100*M||!e.size||++work>900){skip(n,'İşleme sınırı');continue}
   budget-=e.size;
   if(archive||e.size>M)progress('İşleniyor · '+n.slice(-60));
   try{
    let a=await read(file,e);log.tested++;
    if(archive){await visit(new Blob([a]),id,depth+1);continue}
    if(map){
     if(n.endsWith('.zlib'))a=await unpack(new Blob([a]),'deflate',C*2);
     const key=id.slice(0,-n.length);
     if(!maps.has(key))maps.set(key,{});
     maps.get(key)[n.startsWith('map_all')?'a':'b']=a;continue
    }
    if(image){
     if(images.reduce((s,x)=>s+x.bytes.length,0)+a.length<=(gallery?64:14)*M)images.push({name:gallery?id:n,bytes:a});
     else if(gallery)skip(n,'Galeri boyut sınırı');
     else skip(n,'Görsel belleği sınırı');
     continue
    }
    if(ext==='gltf'){
     const doc=JSON.parse(dec.decode(a));check(doc.asset?.version==='2.0'&&doc.meshes?.length,'Geçersiz glTF');
     const links=(doc.images||[]).map(x=>x.uri).filter(x=>typeof x==='string'&&!x.startsWith('data:'));
     const matched=links.filter(x=>safe(x)&&names.has((path.slice(0,path.lastIndexOf('/')+1)+x).toLowerCase())).length;
     log.models.push({file:n,meshes:doc.meshes.length,matched,external:links.length,embedded:(doc.images||[]).length-links.length});continue
    }
    if(ext==='obj')a=objGLB(a);
    const info=glbInfo(a);
    log.models.push({file:n,...info,converted:ext==='obj'});
    if(!info.external){
     const next='model-'+log.models.length+'.glb';
     keep(next,a);
     if(outputs.at(-1)?.name===next)log.models.at(-1).output=next
    }else skip(n,'Harici bağımlılıklar var. GLB pakete eklenmedi')
   }catch(err){log.failures++;skip(n,err.message)}
  }
 }
 for(const file of files){
   progress('Dizin · '+file.name.slice(-70));
   try{await visit(file,file.name,0)}catch(e){log.failures++;skip(file.name,e.message)}
 }
 log.missing=expected.filter(n=>!seen.has(n));
 const layers=[];
 for(const [key,x] of maps)try{
   if(!x.a){skip(key,'Arazi katmanı eksik');continue}
   if(layers.length>=2){skip(key,'İki harita sınırı');continue}
   layers.push({...mapData(x.a,x.b),title:key.split('!').pop().slice(-72)||'Temel harita'})
 }catch(e){log.failures++;skip(key,e.message)}
 log.maps=layers.map(({bytes,...rest})=>rest);
 if(studio){
  const {localLayer,pointsOf}=await import('./studio-core.js');
  const points=pointsOf(parts.world,parts.labels);
  const terrain=parts['terrain-type']?localLayer(parts['terrain-type']):layers[0]?.bytes.slice(0,C);
  return {log,terrain,points,outputs,images,layers:[],rawData:{world:parts.world,labels:parts.labels,sources:rawSources}}
 }
 return {log,layers,images,outputs}
}
// Small, uncompressed ZIP for the bounded web output.
export async function bundleBlobs(files,notify=()=>{}){
 const ready=[];
 for(const {name,blob} of files){
  notify(ready.length+1);
  let x=0xffffffff;
  for(let pos=0;pos<blob.size;pos+=1048576){
   const chunk=new Uint8Array(await blob.slice(pos,pos+1048576).arrayBuffer());
   for(let i=0;i<chunk.length;i++)x=(x>>>8)^crcTable[(x^chunk[i])&255]
  }
  ready.push({name,bytes:blob,checksum:(x^0xffffffff)>>>0})
 }
 return bundle(ready)
}
export function bundle(files){
 const parts=[],index=[];let start=0,central=0;
 for(const {name,bytes,checksum} of files){
  const size=bytes instanceof Blob?bytes.size:bytes.length;
  check(/^[a-z0-9._-]+$/i.test(name),'Geçersiz çıktı adı');
  const n=enc.encode(name),h=new Uint8Array(30+n.length),d=view(h);
  d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(12,33,true);
  d.setUint32(14,checksum??crc(bytes),true);d.setUint32(18,size,true);d.setUint32(22,size,true);d.setUint16(26,n.length,true);h.set(n,30);
  const c=new Uint8Array(46+n.length),v=view(c);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);c.set(h.subarray(4,30),6);v.setUint32(42,start,true);c.set(n,46);
  parts.push(h,bytes);index.push(c);central+=c.length;start+=h.length+size
 }
 const end=new Uint8Array(22),d=view(end);d.setUint32(0,0x06054b50,true);d.setUint16(8,files.length,true);d.setUint16(10,files.length,true);d.setUint32(12,central,true);d.setUint32(16,start,true);
 return new Blob([...parts,...index,end],{type:'application/zip'})
}
