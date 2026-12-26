import {createCityGame} from './city-game.mjs?v=2';
// Only exact client bytes; no generated terrain or guessed coordinates.
export async function openNativeMap({host,jobRequest,layers,markers=[],initialHash='fb44ccfa'}){
 const n=2143,valid=layers.filter(x=>/^catalog\/scripts\/map-[a-f0-9]{8}-\d+\.bin\.zlib$/.test(x.previewPath||'')&&x.squareLayouts?.some(s=>s.width===n&&[1,2].includes(s.channels)&&x.bytes===n*n*s.channels)&&/^[a-f0-9]{64}$/.test(x.sha256));
 host.replaceChildren();
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e};
 const title=el('h3','RTW 2.0 • Orijinal dünya verisi');host.append(title);
 const note=el('p','Harita katmanları yükleniyor. Renkler veri kimliğini gösterir; oyun içi kaplama ve yükseklik henüz uygulanmadı.');host.append(note);
 const select=el('select'),channel=el('select'),load=el('button','Katmanı aç'),zoom=el('input'),reset=el('button','Tüm dünya'),inspect=el('p'),canvas=el('canvas'),city=el('select'),goto=el('button','Şehre git');
 const structures=markers.filter(m=>Number.isInteger(m.x)&&Number.isInteger(m.y)&&m.x>=1&&m.x<=n&&m.y>=1&&m.y<=n);const cities=structures.filter(m=>m.city_type===8);const facadeCounts=new Map();for(const m of cities){const k=m.facade==null?'Tanımsız':String(m.facade);facadeCounts.set(k,(facadeCounts.get(k)||0)+1)}const facadeReport=el('details');facadeReport.append(el('summary','Şehir/kale görünüm kimlikleri ('+facadeCounts.size+')'));for(const [id,count] of [...facadeCounts].sort((a,b)=>a[0].localeCompare(b[0],'tr',{numeric:true}))){const group=el('details');group.append(el('summary','FacadeID '+id+' | '+count+' şehir/kale | model eşlemesi doğrulanmadı'));for(const m of cities.filter(m=>(m.facade==null?'Tanımsız':String(m.facade))===id)){const jump=el('button',(m.nameTR||m.nameEN||String(m.wid))+' | X '+m.x+' Y '+m.y);jump.onclick=()=>{city.value=String(m.wid);goto.click()};group.append(jump)}facadeReport.append(group)}host.append(facadeReport);for(const m of cities)city.add(new Option(m.nameTR||m.nameEN||String(m.wid),String(m.wid)));
 zoom.type='range';zoom.min='0';zoom.max='5';zoom.step='.1';zoom.value='0';
 canvas.width=canvas.height=960;canvas.style.cssText='width:100%;max-width:960px;display:block;background:#121a22;touch-action:none;border-radius:10px';
 for(const x of valid)select.add(new Option(x.module.split('\\').pop()+' · '+x.bytes+' B',x.hash));
 if(valid.some(x=>x.hash===initialHash))select.value=initialHash;
 channel.add(new Option('İlk veri baytı','0'));channel.add(new Option('İkinci veri baytı','1'));
 host.append(select,channel,load,zoom,reset,city,goto,canvas,inspect);goto.disabled=!cities.length;
 const game=createCityGame(cities),gamePanel=el('section'),gameStats=el('p'),gameMessage=el('p'),claim=el('button','Şehri yönet'),upgrade=el('button','Seviye yükselt'),recruit=el('button','10 asker eğit'),advance=el('button','Sonraki tur');
 const target=el('select'),marchBtn=el('button','10 asker gönder'),marchStats=el('p');target.setAttribute('aria-label','Hedef şehir');for(const m of cities)target.add(new Option(m.nameTR||m.nameEN||String(m.wid),String(m.wid)));gamePanel.append(el('h3','Şehir yönetimi • Yerel prototip'),el('p','Deneysel kurallar; orijinal oyun ekonomisi değildir. Sayfa yenilenince sıfırlanır.'),gameStats,claim,upgrade,recruit,advance,el('h4','Asker yürüyüşü'),target,marchBtn,marchStats,gameMessage);host.append(gamePanel);
 function refreshGame(){const m=cities.find(c=>String(c.wid)===city.value),s=game.state(city.value),c=s.city;gameStats.textContent=(m?.nameTR||m?.nameEN||m?.wid||'Şehir seç')+' | Tur '+s.turn+' | Yönetilen '+s.owned+(c?' | Seviye '+c.level+' | Odun '+c.wood+' | Taş '+c.stone+' | Gıda '+c.food+' | Asker '+c.troops:' | Yönetilmiyor');claim.disabled=!m||!!c;upgrade.disabled=!c||c.level>=10||c.wood<40*c.level||c.stone<40*c.level;recruit.disabled=!c||c.food<30||c.troops>=10000;advance.disabled=!s.owned;marchBtn.disabled=!c||c.troops<10||city.value===target.value||!target.value;marchStats.textContent=game.movements().map(m=>{const dest=cities.find(c=>String(c.wid)===m.to);return m.count+' asker → '+(dest?.nameTR||dest?.nameEN||m.to)+' | '+m.remaining+' tur'}).join(' / ')||'Yürüyüşte asker yok.';}
 city.addEventListener('change',()=>{gameMessage.textContent='';refreshGame()});claim.onclick=()=>{gameMessage.textContent=game.claim(city.value)?'Şehir yönetimi başladı.':'İşlem yapılamadı.';refreshGame()};upgrade.onclick=()=>{gameMessage.textContent=game.upgrade(city.value)?'Şehir yükseltildi.':'Yetersiz kaynak veya seviye sınırı.';refreshGame()};recruit.onclick=()=>{gameMessage.textContent=game.recruit(city.value)?'10 asker eğitildi.':'İşlem yapılamadı.';refreshGame()};advance.onclick=()=>{game.advance();gameMessage.textContent='Kaynak üretimi ve asker hareketi tamamlandı.';refreshGame();draw()};target.onchange=refreshGame;marchBtn.onclick=()=>{gameMessage.textContent=game.march(city.value,target.value,10)?'Askerler yola çıktı.':'Yürüyüş başlatılamadı.';refreshGame();draw()};refreshGame();

 const ctx=canvas.getContext('2d',{alpha:false}),bitmap=el('canvas');bitmap.width=bitmap.height=n;const bc=bitmap.getContext('2d',{alpha:false});
 let active=null,bytes=null,channels=1,x=n/2,y=n/2,span=n,serial=0,drag=null,overlay='cities';
 const palette=[[57,91,61],[99,131,77],[65,116,159],[140,141,139],[155,128,75],[108,137,100],[176,165,117],[69,78,86]];
 function color(v,isTerrain){if(isTerrain)return palette[v&7];if(v===0)return[19,29,34];return [(v*73)%180+55,(v*47)%180+55,(v*97)%180+55]}
 let drawFrame=0;
 function scheduleDraw(){if(!drawFrame)drawFrame=requestAnimationFrame(()=>{drawFrame=0;draw()})}
 function draw(){
  if(!bytes)return;
  span=n/Math.pow(2,Number(zoom.value));x=Math.max(span/2,Math.min(n-span/2,x));y=Math.max(span/2,Math.min(n-span/2,y));
  ctx.imageSmoothingEnabled=false;
  // Game data order is x-major: image column=x, row=y.
  ctx.drawImage(bitmap,x-span/2,y-span/2,span,span,0,0,canvas.width,canvas.height);
  if(overlay!=='none'){
   for(const m of (overlay==='structures'?structures:cities)){const px=((m.x-1)-(x-span/2))*canvas.width/span,py=((m.y-1)-(y-span/2))*canvas.height/span;if(px<0||py<0||px>960||py>960)continue;ctx.beginPath();ctx.arc(px,py,span<600?5:3,0,2*Math.PI);ctx.fillStyle=m.city_type===8?(game.state(m.wid).city?'#63dc9c':'#eaca8c'):'#9dd9eb';ctx.fill();if(span<450&&m.city_type===8){ctx.font='13px system-ui';ctx.fillStyle='#fff';ctx.fillText(m.nameTR||m.nameEN||m.wid,px+7,py-6)}}
  }
  for(const m of game.movements()){const px=(m.x-1-(x-span/2))*canvas.width/span,py=(m.y-1-(y-span/2))*canvas.height/span;if(px<0||py<0||px>960||py>960)continue;ctx.fillStyle='#f3a54c';ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.fill();ctx.font='12px system-ui';ctx.fillText(String(m.count),px+7,py-5)}
  ctx.strokeStyle='rgba(255,255,255,.5)';ctx.beginPath();ctx.moveTo(470,480);ctx.lineTo(490,480);ctx.moveTo(480,470);ctx.lineTo(480,490);ctx.stroke();
  inspect.textContent='Merkez X '+Math.floor(x+1)+' / Y '+Math.floor(y+1)+' | görünür alan '+Math.ceil(span)+' kare';
 }
 function raster(){
  const img=bc.createImageData(n,n),dest=img.data,terrain=/\\map_all_data\.py$/i.test(active.module),ch=Math.min(channels-1,Number(channel.value));channel.disabled=channels===1;
  for(let yy=0;yy<n;yy++)for(let xx=0;xx<n;xx++){
   const v=bytes[(xx*n+yy)*channels+ch],c=color(v,terrain),i=(yy*n+xx)*4;dest[i]=c[0];dest[i+1]=c[1];dest[i+2]=c[2];dest[i+3]=255;
  }bc.putImageData(img,0,0);draw()
 }
 async function loadLayer(){
  const id=++serial,layer=valid.find(x=>x.hash===select.value);if(!layer)return;
  load.disabled=true;note.textContent='Özel depodan doğrulanmış katman okunuyor…';
  try{
   let r=await jobRequest('/contents/'+layer.previewPath);let d=await r.json();
   if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob kimliği');d=await(await jobRequest('/git/blobs/'+d.sha)).json()}
   if(d.encoding!=='base64'||typeof d.content!=='string')throw Error('Katman okunamadı');
   const packed=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));if(packed.length>4*1024*1024)throw Error('Sıkıştırılmış boyut sınırı');
   const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(),parts=[];let total=0;
   try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>layer.bytes)throw Error('Katman boyutu aşıldı');parts.push(value)}}finally{await reader.cancel().catch(()=>{})}
   if(total!==layer.bytes)throw Error('Katman boyutu eşleşmedi');const raw=new Uint8Array(total);let at=0;for(const b of parts){raw.set(b,at);at+=b.length}
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
   if(sha!==layer.sha256)throw Error('SHA-256 doğrulanamadı');if(id!==serial)return;
   active=layer;bytes=raw;channels=raw.length/(n*n);x=y=n/2;zoom.value='0';channel.value='0';raster();
   note.textContent=layer.module+' | '+n+' × '+n+' | SHA-256 doğrulandı. Renkler ham katman kodlarını temsil eder; 3B yükseklik ve kaplama değildir.';
  }catch(e){note.textContent='Harita yüklenemedi: '+e.message}finally{load.disabled=false}
 }
 load.onclick=loadLayer;select.onchange=loadLayer;channel.onchange=()=>{if(bytes)raster()};zoom.oninput=scheduleDraw;
 reset.onclick=()=>{x=y=n/2;zoom.value='0';draw()};goto.onclick=()=>{const m=cities.find(v=>String(v.wid)===city.value);if(!m)return;x=m.x-1;y=m.y-1;zoom.value='4';draw();inspect.textContent=(m.nameTR||m.nameEN||m.wid)+' | X '+m.x+' Y '+m.y+' | görünüm '+m.facade;refreshGame()};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,cx:x,cy:y}};
 canvas.onpointermove=e=>{if(!drag)return;const r=canvas.getBoundingClientRect();x=drag.cx-(e.clientX-drag.x)*span/r.width;y=drag.cy-(e.clientY-drag.y)*span/r.height;scheduleDraw()};
 canvas.onpointerup=e=>{if(!drag)return;const r=canvas.getBoundingClientRect();if(bytes&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){const xx=Math.floor(x-span/2+(e.clientX-r.left)*span/r.width),yy=Math.floor(y-span/2+(e.clientY-r.top)*span/r.height);if(xx>=0&&xx<n&&yy>=0&&yy<n){const p=(xx*n+yy)*channels;inspect.textContent='X '+(xx+1)+' / Y '+(yy+1)+' | WID '+((xx+1)*10000+yy+1)+' | Ham değer '+Array.from(bytes.subarray(p,p+channels)).join(' / ')}}drag=null};
 canvas.onpointercancel=()=>{drag=null};canvas.onwheel=e=>{e.preventDefault();zoom.value=String(Math.max(0,Math.min(5,Number(zoom.value)+(e.deltaY<0?.35:-.35))));scheduleDraw()};
 if(valid.length)await loadLayer();else note.textContent='Doğrulanmış tarayıcı katmanı bulunamadı.';
 let view3d=null;const host3d=el('section');host.append(host3d);
 return {async command(q){if(q==='3d kapat'){view3d?.dispose();view3d=null;host3d.replaceChildren();return}if(q==='orijinal kaplama'){const d=await(await jobRequest('/contents/catalog/master/terrain-default.ktx')).json();if(d.encoding!=='base64')throw Error('KTX okunamadı');const b=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(sha!=='56ebb067449d777694cbd6e93f0cea05abc60658130c2a9cfcc8af371b140504')throw Error('KTX SHA-256 eşleşmedi');const {openTerrainTexture}=await import('./world-3d.js?v=8');view3d?.dispose();view3d=null;view3d=openTerrainTexture(host3d,b);host3d.scrollIntoView({block:'nearest'});return}if(!bytes)throw Error('Harita katmanı yüklenmedi');if(q==='deneysel arazi'){const d=await(await jobRequest('/contents/catalog/master/terrain-hypothesis.json',{headers:{Accept:'application/vnd.github.raw+json'}})).json();const {openHeightHypothesis}=await import('./world-3d.js?v=8');view3d?.dispose();view3d=null;view3d=openHeightHypothesis(host3d,d);host3d.scrollIntoView({block:'nearest'});return}if(q==='3d harita'){const {openWorld3D}=await import('./world-3d.js?v=12');const catalog=await(await jobRequest('/contents/catalog/facade-placement-candidates.json',{headers:{Accept:'application/vnd.github.raw+json'}})).json();const modelSource={models:catalog.models.filter(m=>m.geometry?.independentGeometryMatch&&m.geometry?.glbHashMatch),async load(m){if(!/^[a-f0-9]{8}$/.test(m.meshHash))throw Error('hash');const d=await(await jobRequest('/contents/catalog/extracted/preview/world3d_1.npk-'+m.meshHash+'.glb')).json();if(d.encoding!=='base64')throw Error('GLB erişilemedi');const b=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(sha!==m.glbSha256)throw Error('GLB SHA eşleşmedi');return b.buffer}};view3d?.dispose();view3d=null;view3d=openWorld3D(host3d,bitmap,cities,modelSource);host3d.scrollIntoView({block:'nearest'});return}if(q==='şehirleri göster'){overlay='cities';draw()}else if(q==='yapıları göster'){overlay='structures';draw()}else if(q==='arazi göster'){overlay='none';draw()}else if(q==='dünya haritası'||q==='2d harita'){reset.click()}else if(q==='harita durumu'){inspect.textContent='2143 × 2143 | '+valid.length+' katman | '+cities.length+' şehir/kale | '+structures.length+' açık konum | 3D '+(view3d?'açık':'kapalı')}else if(q==='tam ekran'){if(host.requestFullscreen)return host.requestFullscreen();throw Error('Bu tarayıcı tam ekran API desteklemiyor')}else if(/^koordinat \d+ \d+$/.test(q)){const [a,b]=q.split(' ').slice(1).map(Number);if(a<1||a>n||b<1||b>n)throw Error('Koordinat 1–2143 arasında olmalı');x=a-1;y=b-1;zoom.value='4';draw()}else if(q.endsWith(' git')){const name=q.slice(0,-4).trim();const m=cities.find(v=>[v.nameTR,v.nameEN].some(t=>t?.toLocaleLowerCase('tr-TR')===name));if(!m)throw Error('Şehir bulunamadı');city.value=String(m.wid);goto.click()}else throw Error('Harita komutu tanınmadı')}};
}
