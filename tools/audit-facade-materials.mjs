// Kullanım: node tools/audit-facade-materials.mjs /yol/RTW-Asset-Vault /yol/world3d_1.npk.part01.zip   (yalnız okur; unzip gerekir)
// Oyunun kendi .mtg/.gim dosyalarından yüzey → doku bağını çıkarır ve facade-bindings.mjs ile karşılaştırır.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {hashPath} from '../npk-resources.js';
import {parseNeoxXml,materials,submeshes} from '../neox-xml.mjs';
import {FACADE_BINDINGS} from '../facade-bindings.mjs';
import {decodePng} from './png.mjs';
import {primitives} from './glb.mjs';
const [root,zip]=process.argv.slice(2);if(!root||!zip)throw Error('Vault yolu ve world3d_1.npk.part01.zip gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),sha=b=>createHash('sha256').update(b).digest('hex');
const records=new Map(json('catalog/extracted/world3d_1.npk.json').records.map(r=>[r.hash,r])),hex=p=>hashPath(p).toString(16).padStart(8,'0');
const raw=path=>{const r=records.get(hex(path));if(!r)return null;const b=execFileSync('unzip',['-p',zip,r.rawPath],{maxBuffer:1<<26});if(sha(b)!==r.sha256)throw Error('SHA '+path);return b};
const index=new Map(json('catalog/regional-facade-index.json').models.map(m=>[m.facade,m]));
// Opak yüzeyin 3B alanının ne kadarı alfa<128 dokuya denk geliyor (üçgen ağırlık merkezi, alan ağırlıklı).
const lost=(p,im)=>{let all=0,cut=0;for(let t=0;t<p.index.length;t+=3){const v=[0,1,2].map(k=>p.index[t+k]),[a,b,c]=v.map(i=>p.pos.slice(i*3,i*3+3)),u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]),area=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]),q=(k,n)=>{const x=(p.uv[v[0]*2+k]+p.uv[v[1]*2+k]+p.uv[v[2]*2+k])/3;return Math.min(n-1,Math.floor((x-Math.floor(x))*n))};all+=area;if(im.data[(q(1,im.height)*im.width+q(0,im.width))*4+3]<128)cut+=area}return cut/all};
// Bu üç gim'de sınır kutusu bugünkü geometriden eskidir. Tek yüzeyli Carn Dûm'da sıra belirsizliği yoktur; öteki ikisinde
// ad ve kutu ters sırayı düşündürür, ama dizin sırası bağımsız dikiş ölçümüyle doğrulanır (match-facade-textures: 55006 y0, 34011 y0 ve y1 kesin).
const STALE=new Set([55002,55006,34011]),stale=new Set();
let ok=0,bad=0,empty=0,opaque=0;
for(const f of json('catalog/facade-archive-path-matches.json').rows){
 const base=f.gim.replace(/\.gim$/,''),mtg=raw(base+'.mtg'),gim=raw(base+'.gim'),model=index.get(f.id);
 if(hex(base+'.mesh')!==model.meshHash)throw Error('Mesh yolu '+f.id);
 const M=materials(parseNeoxXml(mtg)),S=submeshes(parseNeoxXml(gim)),bound=FACADE_BINDINGS.get(f.id+':'+model.meshHash);
 const mesh=primitives(readFileSync(join(root,model.uv.path)));
 // GLB yüzey sırası ile gim Sub sırası aynı mı: özgün sınır kutusu, geometrinin kendisinden ölçülenle karşılaştırılır.
 if(mesh.length!==S.length)throw Error('Yüzey sayısı '+f.id);
 S.forEach((s,i)=>{let box=0;const p=mesh[i].pos;for(let c=0;c<3;c++){let a=Infinity,b=-Infinity;for(let k=c;k<p.length;k+=3){a=Math.min(a,p[k]);b=Math.max(b,p[k])}box=Math.max(box,Math.abs((a+b)/2-s.center[c]),Math.abs((b-a)/2-s.half[c]))}if(box>.5)stale.add(f.id);
  const m=M[s.material],name=m.textures.Tex0||'';if(!name){empty++;console.log(f.id,f.name,i,'özgün Tex0 BOŞ → doku yok');return}
  const hash=hex(name),b=bound?.[i],cat=model.slots.find(x=>x.primitive===i),same=b&&b.textureHash===hash&&b.mode===m.mode&&Math.abs(b.alphaTest-(m.mode===1?0:m.alphaRef/255))<1e-9&&(!cat||cat.textureHash===hash);
  let cut='';if(m.mode===1){opaque++;const im=decodePng(readFileSync(join(root,'catalog/rgba-preview',hash+'.png')));cut=' | opak; eski .5 alfa eşiği yüzey alanının %'+(lost(mesh[i],im)*100).toFixed(1)+' kadarını siliyordu'}
  same?ok++:bad++;console.log(f.id,f.name,i,s.name,'→',name.split('\\').pop(),hash,'mod',m.mode,'AlphaRef',m.alphaRef,same?'TAMAM':'UYUŞMAZ',cut)});
}
console.log('\n'+ok+' yüzey özgün malzeme dosyasıyla aynı, '+bad+' farklı, '+empty+' yüzeyin özgün dokusu yok, '+opaque+' opak yüzey | sınır kutusu eski modeller: '+[...stale].join());if(bad||[...stale].some(f=>!STALE.has(f)))process.exitCode=1;
