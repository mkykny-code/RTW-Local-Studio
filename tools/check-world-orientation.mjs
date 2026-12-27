// Gerçek tarayıcıda yön denetimi. Oyun varlığı kullanmaz: sentetik raster üzerine referans koordinatlar boyanır.
// Kullanım: node tools/check-world-orientation.mjs <playwright yolu> [chromium|webkit|msedge|chrome yolu] [çıktı klasörü] [yerel three klasörü]
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const [pw,engine='chromium',out='',three='']=process.argv.slice(2);if(!pw)throw Error('Playwright yolu gerekli');
const root=join(dirname(fileURLToPath(import.meta.url)),'..'),lib=createRequire(import.meta.url)(pw);
const gl=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const browser=engine==='webkit'?await lib.webkit.launch():await lib.chromium.launch({...(engine==='msedge'?{channel:'msedge'}:engine==='chromium'?{}:{executablePath:engine}),args:[...(process.platform==='linux'?['--no-sandbox']:[]),...gl]});
const REF={hobbiton:[563,943],havens:[409,837],edoras:[1136,963],erebor:[1091,1689],minas:[1463,1088],andrast:[1063,350],doom:[1535,1224]};
const cities=JSON.parse(readFileSync(join(root,'fixtures/v71-regional-catalog.json'))).placements.map(c=>({wid:c.wid,x:c.x,y:c.y,facade:c.facade,nameEN:c.name,city_type:8}));
if(out)mkdirSync(out,{recursive:true});
const results=[];const check=(name,ok,detail='')=>{results.push(ok);console.log((ok?'GEÇTİ ':'KALDI ')+name+(detail===''?'':' · '+(typeof detail==='string'?detail:JSON.stringify(detail))))};
const type=f=>/\.m?js$/.test(f)?'text/javascript':'application/octet-stream';
async function open(options){
 const context=await browser.newContext(options),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://studio.test/**',r=>{const p=new URL(r.request().url()).pathname;if(p==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0"><div id=h></div>'});try{return r.fulfill({contentType:type(p),body:readFileSync(join(root,p))})}catch{return r.fulfill({status:404,body:''})}});
 if(three)await page.route('https://esm.sh/**',r=>{const p=new URL(r.request().url()).pathname.replace('/three@0.170.0',''),f=p?p:'/build/three.module.js';return r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:readFileSync(join(three,f),'utf8').replace(/from 'three'/g,"from 'https://esm.sh/three@0.170.0'")})});
 await page.goto('https://studio.test/');return {page,errors,context};
}
async function openMap(page){
 await page.evaluate(async({REF,cities})=>{
  const n=2143,raw=new Uint8Array(n*n);Object.values(REF).forEach(([X,Y],i)=>{for(let x=X-21;x<=X+19;x++)for(let y=Y-21;y<=Y+19;y++)raw[x*n+y]=i+1});
  const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
  const packed=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());let text='';for(let i=0;i<packed.length;i+=8192)text+=String.fromCharCode(...packed.subarray(i,i+8192));
  const path='catalog/scripts/map-00000000-0.bin.zlib',layer={previewPath:path,hash:'00000000',module:'sentetik',bytes:n*n,sha256:await hex(raw),squareLayouts:[{width:n,channels:1}]};
  const {openNativeMap}=await import('/native-map.js');
  window.controller=await openNativeMap({host:document.querySelector('#h'),layers:[layer],markers:cities,initialHash:'00000000',jobRequest:async p=>{if(p==='/contents/'+path)return {ok:true,json:async()=>({encoding:'base64',content:btoa(text)})};throw Error('GitHub HTTP 404')}});
  window.info=()=>[...document.querySelectorAll('p')].map(p=>p.textContent).find(t=>/^(Merkez X|X \d|.*\| X \d)/.test(t));
  window.color=i=>[(i*73)%180+55,(i*47)%180+55,(i*97)%180+55];
  // Boyalı karelerin ekrandaki ağırlık merkezi.
  window.blocks=async(canvas,count)=>{const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;const g=c.getContext('2d');g.drawImage(canvas,0,0);const d=g.getImageData(0,0,c.width,c.height).data,s=Array.from({length:count},()=>[0,0,0]);for(let i=0;i<d.length;i+=4)for(let k=1;k<=count;k++){const [r,q,b]=window.color(k);if(Math.abs(d[i]-r)<9&&Math.abs(d[i+1]-q)<9&&Math.abs(d[i+2]-b)<9){const t=s[k-1];t[0]+=i/4%c.width;t[1]+=Math.floor(i/4/c.width);t[2]++;break}}return s.map(([x,y,m])=>m>8?[(x/m+.5)/c.width,(y/m+.5)/c.height,m]:null)};
 },{REF,cities});
}
const names=Object.keys(REF);
function geography(label,p){
 const o=Object.fromEntries(names.map((k,i)=>[k,p[i]]));if(names.some(k=>!o[k]))return check(label+' yerler görünür',false,o);
 const c=.5,ok=o.andrast[0]<c&&o.andrast[1]>c&&names.every(k=>k==='andrast'||o[k][1]<o.andrast[1])&&o.havens[0]<o.hobbiton[0]&&o.havens[1]<c&&o.erebor[0]>c&&o.erebor[1]<c&&o.minas[0]<o.doom[0]&&o.doom[0]>c&&o.doom[1]>c&&o.edoras[0]<o.minas[0];
 check(label+' coğrafya: Andrast GB, Lindon KB, Erebor KD, Mordor GD',ok,Object.fromEntries(names.map(k=>[k,o[k].slice(0,2).map(v=>+v.toFixed(3))])));
}
async function shot(page,name){if(out)writeFileSync(join(out,name),await page.screenshot())}
for(const [label,options] of [['masaüstü',{viewport:{width:1100,height:900}}],['iPhone boyu dokunmatik',{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,...(engine==='webkit'?{isMobile:true}:{isMobile:true})}]]){
 const {page,errors,context}=await open(options);await openMap(page);
 await page.evaluate(()=>window.controller.command('arazi göster'));
 const flat=()=>page.evaluate(()=>window.blocks([...document.querySelectorAll('canvas')].find(c=>c.width===960),7));
 const expected=async(cx,cy,span)=>page.evaluate(async({REF,cx,cy,span})=>{const P=await import('/world-projection.mjs');return Object.values(REF).map(([x,y])=>{const p=P.mapToScreen(x-.5,y-.5,{x:cx,y:cy,span,size:1});return [p.x,p.y]})},{REF,cx,cy,span});
 const two=await flat(),want=await expected(1071.5,1071.5,1900);geography(label+' 2B',two);
 check(label+' 2B piksel = dönüşüm',two.every((p,i)=>p&&Math.hypot(p[0]-want[i][0],p[1]-want[i][1])<.003));
 const canvas=page.locator('canvas').first();await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();
 // Dokun: Andrast'ın koordinatı seçilir. WebKit dokunmayı tam piksele yuvarlar; pay 1,5 CSS pikselidir.
 const tap=async(x,y)=>options.hasTouch?page.touchscreen.tap(x,y):page.mouse.click(x,y);
 await tap(box.x+want[5][0]*box.width,box.y+want[5][1]*box.height);const picked=(await page.evaluate(()=>window.info())).match(/^X (\d+) \/ Y (\d+) \| WID (\d+) \| Ham değer (\d+)/);
 check(label+' dokunma Andrast’ı seçer',!!picked&&Math.hypot(picked[1]-1063,picked[2]-350)<=1.5*1900/box.width&&picked[4]==='6',picked?.[0]);
 // Yakınlaştır ve dört yöne sürükle: içerik parmağı izler.
 await page.evaluate(()=>{const s=[...document.querySelectorAll('select')].find(e=>[...e.options].some(o=>o.value==='10630350'));s.value='10630350';window.go=[...document.querySelectorAll('button')].find(b=>/Detaylı dünya|Şehre git/.test(b.textContent))});
 await page.evaluate(()=>{const z=document.querySelector('input[type=range]');z.value='2';z.dispatchEvent(new Event('input',{bubbles:true}))});await page.waitForFunction(()=>/^Merkez X/.test(window.info()));
 for(const [name,dx,dy] of [['sağa',60,0],['sola',-60,0],['aşağı',0,60],['yukarı',0,-60]]){
  const read=()=>page.evaluate(()=>window.info().match(/Merkez X (\d+) \/ Y (\d+)/).slice(1).map(Number)),b=await canvas.boundingBox(),a=await read(),x=b.x+b.width/2,y=b.y+Math.min(b.height,500)/2;
  if(options.hasTouch&&engine!=='webkit'){const cdp=await context.newCDPSession(page),t=(type,px,py)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:px,y:py}]});await t('touchStart',x,y);for(let i=1;i<=6;i++)await t('touchMove',x+dx*i/6,y+dy*i/6);await t('touchEnd')}
  else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:6});await page.mouse.up()}
  await page.waitForFunction(([p,q])=>{const m=window.info()?.match(/^Merkez X (\d+) \/ Y (\d+)/);return m&&(+m[1]!==p||+m[2]!==q)},a,{timeout:5000}).catch(()=>{});await page.waitForTimeout(250);const c=await read(),k=475/b.width,ex=[(-dx-dy)*Math.SQRT1_2*k,(-dx+dy)*Math.SQRT1_2*k];
  check(label+' sürükleme '+name,Math.abs(c[0]-a[0]-ex[0])<2.1&&Math.abs(c[1]-a[1]-ex[1])<2.1,{adim:[c[0]-a[0],c[1]-a[1]],beklenen:ex.map(v=>+v.toFixed(1))});
 }
 await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Tüm dünya').click());await page.evaluate(()=>window.controller.command('şehirleri göster'));await shot(page,(engine==='webkit'?'webkit':'chromium')+'-2b-'+(options.hasTouch?'telefon':'masaustu')+'.png');
 // 3B dünya: aynı raster, gerçek WebGL.
 const three3=await page.evaluate(async({REF,cities})=>{
  const n=2143,bitmap=document.createElement('canvas');bitmap.width=bitmap.height=n;const g=bitmap.getContext('2d');g.fillStyle='rgb(19,29,34)';g.fillRect(0,0,n,n);Object.values(REF).forEach(([x,y],i)=>{g.fillStyle='rgb('+window.color(i+1)+')';g.fillRect(x-21,y-21,41,41)});
  const probe=document.createElement('canvas');if(!probe.getContext('webgl2'))return {yok:'WebGL2 yok'};
  const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return get.call(this,t,/webgl/.test(t)?{...o,preserveDrawingBuffer:true}:o)};
  const host=document.createElement('div');document.body.prepend(host);window.scrollTo(0,0);const {openWorld3D}=await import('/world-3d.js'),T=await import('https://esm.sh/three@0.170.0'),{overviewPose}=await import('/terrain-camera.mjs'),{overviewToScene,sceneToWorld}=await import('/world-orientation.mjs');
  window.view=openWorld3D(host,bitmap,[],null,null);window.host3=host;await new Promise(r=>setTimeout(r,900));const canvas=host.querySelector('canvas'),seen=await window.blocks(canvas,7),cam=new T.PerspectiveCamera(45,canvas.width/canvas.height,.1,500);cam.position.fromArray(overviewPose(cam.aspect));cam.lookAt(0,0,0);cam.updateMatrixWorld();
  const ground=seen.map(p=>{if(!p)return null;const o=new T.Vector3(p[0]*2-1,1-p[1]*2,.5).unproject(cam).sub(cam.position),k=-cam.position.y/o.y,q=sceneToWorld((cam.position.x+o.x*k)*21.43,(cam.position.z+o.z*k)*21.43,1071.5,1071.5);return [q.x+.5,q.y+.5]});
  return {seen,ground,want:Object.values(REF).map(([x,y])=>{const p=overviewToScene(x,y),v=new T.Vector3(p.x,0,p.z).project(cam);return [(v.x+1)/2,(1-v.y)/2]})};
 },{REF,cities});
 if(three3.yok)check(label+' 3B',false,three3.yok);else{
  geography(label+' 3B',three3.seen);check(label+' 3B piksel = kamera izdüşümü',three3.seen.every((p,i)=>p&&Math.hypot(p[0]-three3.want[i][0],p[1]-three3.want[i][1])<.02));
  const flatMap=await page.evaluate(async two=>{const P=await import('/world-projection.mjs');return two.map(p=>{const m=P.screenToMap(p[0],p[1],{x:1071.5,y:1071.5,span:1900,size:1});return [m.x+.5,m.y+.5]})},two),gap=Math.max(...flatMap.map((p,i)=>Math.hypot(p[0]-three3.ground[i][0],p[1]-three3.ground[i][1])));
  check(label+' aynı yer 2B ve 3B pikselinden aynı koordinata döner (kare farkı)',gap<9,+gap.toFixed(2));
  await shot(page,(engine==='webkit'?'webkit':'chromium')+'-3b-'+(options.hasTouch?'telefon':'masaustu')+'.png');
 }
 // Bölgesel 3B: kuzeyde sarı, doğuda mavi alan; düğme ve sürükleme yönü.
 const region=await page.evaluate(async()=>{
  window.view?.dispose();const host=window.host3;host.style.width='100%';const codes=Array(529).fill(0),set=(dx,dy,v)=>{for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)codes[(11+dy+y)*23+11+dx+x]=v};set(-3,3,769);set(3,3,65521);
  const window0={x0:989,y0:989,width:23,height:23,codes,sourceSha256:'0'.repeat(64),origin:[1000,1000]};window.moves=[];const {openMountainSample}=await import('/world-3d.js');
  window.view=await openMountainSample(host,{records:[],origin:[1000,1000],totalCandidates:0},new Map(),1,window0,null,null,null,{prefs:{},auto:false,setAuto(){},move:async(x,y)=>{window.moves.push([x,y])}});
  window.spots=()=>{const canvas=host.querySelector('canvas'),c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;const g=c.getContext('2d');g.drawImage(canvas,0,0);const d=g.getImageData(0,0,c.width,c.height).data,s={y:[0,0,0],b:[0,0,0]};for(let i=0;i<d.length;i+=4){const k=d[i]-d[i+2]>60?'y':d[i+2]-d[i]>18&&d[i+2]>90?'b':null;if(k){s[k][0]+=i/4%c.width;s[k][1]+=Math.floor(i/4/c.width);s[k][2]++}}return Object.fromEntries(Object.entries(s).map(([k,[x,y,m]])=>[k,m>20?[x/m/c.width,y/m/c.height]:null]))};
  await new Promise(r=>setTimeout(r,700));const first=window.spots();for(const t of ['Kuzey','Batı','Doğu','Güney']){[...host.querySelectorAll('button')].find(b=>b.textContent===t).click();await new Promise(r=>setTimeout(r,60))}return {first,moves:window.moves};
 });
 const {y,b}=region.first;check(label+' bölgesel 3B: kuzey üstte, doğu sağda',!!y&&!!b&&y[1]<.45&&Math.abs(y[0]-.5)<.03&&b[0]>.55&&Math.abs(b[1]-.5)<.06,region.first);
 check(label+' dört yön düğmesi',JSON.stringify(region.moves)==='[[-1,1],[-1,-1],[1,1],[1,-1]]',region.moves);
 const c3=page.locator('canvas').first();await c3.scrollIntoViewIfNeeded();const b3=await c3.boundingBox();await page.mouse.move(b3.x+b3.width/2,b3.y+200);await page.mouse.down();await page.mouse.move(b3.x+b3.width/2,b3.y+240,{steps:5});await page.mouse.up();await page.waitForTimeout(250);
 const after=await page.evaluate(()=>window.spots());check(label+' bölgesel sürükleme parmağı izler',!!after.y&&after.y[1]>y[1]+.03&&Math.abs(after.y[0]-y[0])<.03,after);
 check(label+' sayfa hatası yok',errors.length===0,errors.join(' | '));await context.close();
}
console.log(browser.version(),results.filter(Boolean).length+'/'+results.length);await browser.close();process.exit(results.every(Boolean)?0:1);
