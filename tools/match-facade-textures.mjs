// Kullanım: node tools/match-facade-textures.mjs /yol/RTW-Asset-Vault   (yalnız okur)
// Fikir: aynı 3B kenarın iki yanındaki yüzler dokunun farklı yerlerini kullanır. Doğru dokuda iki taraf aynı renktedir.
// Puan = kenar farkı / rastgele eşlenmiş fark. 0 kusursuz süreklilik, 1 ilişki yok.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {decodePng} from './png.mjs';
import {FACADE_BINDINGS} from '../facade-bindings.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const sha=b=>createHash('sha256').update(b).digest('hex'),json=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
const read=r=>{const b=readFileSync(join(root,r.path));if(sha(b)!==r.sha256)throw Error('SHA '+r.path);return b};
export function primitives(b){
 const n=b.readUInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(28+n);
 const get=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],c={SCALAR:1,VEC2:2,VEC3:3}[a.type],[s,f]={5126:[4,'readFloatLE'],5125:[4,'readUInt32LE'],5123:[2,'readUInt16LE']}[a.componentType],o=(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||c*s;return Array.from({length:a.count*c},(_,k)=>bin[f](o+Math.floor(k/c)*stride+k%c*s))};
 return j.meshes.flatMap(m=>m.primitives).map(p=>({pos:get(p.attributes.POSITION),uv:get(p.attributes.TEXCOORD_0),index:get(p.indices)}));
}
export function seams({pos,uv,index}){
 let size=0;for(let c=0;c<3;c++){let a=Infinity,b=-Infinity;for(let i=c;i<pos.length;i+=3){a=Math.min(a,pos[i]);b=Math.max(b,pos[i])}size=Math.max(size,b-a)}
 const ids=new Map(),id=v=>{const k=[0,1,2].map(c=>Math.round(pos[v*3+c]/size*20000)).join();if(!ids.has(k))ids.set(k,ids.size);return ids.get(k)},edges=new Map();
 for(let t=0;t<index.length;t+=3)for(const [a,b] of [[0,1],[1,2],[2,0]]){let x=index[t+a],y=index[t+b],i=id(x),j=id(y);if(i===j)continue;if(i>j)[x,y,i,j]=[y,x,j,i];const k=i+','+j;(edges.get(k)||edges.set(k,[]).get(k)).push([x,y])}
 const far=(a,b)=>Math.abs(uv[a*2]-uv[b*2])>.004||Math.abs(uv[a*2+1]-uv[b*2+1])>.004;
 return [...edges.values()].filter(e=>e.length===2&&(far(e[0][0],e[1][0])||far(e[0][1],e[1][1])));
}
export function seamScore(im,uv,pairs){
 const {width:w,height:h,data}=im,wrap=(v,n)=>((v%n)+n)%n,px=([a,b],t)=>{const u=uv[a*2]*(1-t)+uv[b*2]*t,v=uv[a*2+1]*(1-t)+uv[b*2+1]*t,x=wrap(u,1)*w-.5,y=wrap(v,1)*h-.5,x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0;return [0,1,2].map(c=>{const g=(X,Y)=>data[(wrap(Y,h)*w+wrap(X,w))*4+c];return (g(x0,y0)*(1-fx)+g(x0+1,y0)*fx)*(1-fy)+(g(x0,y0+1)*(1-fx)+g(x0+1,y0+1)*fx)*fy})};
 const L=[],R=[];for(const [a,b] of pairs)for(const t of [.15,.38,.62,.85]){L.push(px(a,t));R.push(px(b,t))}
 const d=(a,b)=>(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]))/3;let s=0,r=0;
 for(let i=0;i<L.length;i++){s+=d(L[i],R[i]);for(let k=1;k<=5;k++)r+=d(L[i],R[(i+Math.floor(L.length*k/6)+1)%L.length])/5}
 return s/Math.max(r,1e-3*L.length);
}
// Karar eşiği: en iyi puan ≤ 0,75 ve ikinciden en az 0,15 iyi. Aksi halde "kararsız".
export function decide(scores){const s=[...scores].sort((a,b)=>a[1]-b[1]);return s.length>1&&s[0][1]<=.75&&s[1][1]-s[0][1]>=.15?s[0][0]:null}
const text=s=>s.map(([h,v])=>h+'='+v.toFixed(3)).join(' ');
const evaluate=(uv,textures)=>{const images=textures.map(t=>[t.hash,decodePng(read(t))]);return primitives(read(uv)).map(p=>{const e=seams(p);return {count:e.length,scores:e.length<12?[]:images.map(([h,im])=>[h,seamScore(im,p.uv,e)])}})};
let right=0,wrong=0,open=0,failed=0;
for(const m of json('catalog/regional-facade-index.json').models){const slots=m.slots.filter(s=>!s.shadow);if(slots.length<2)continue;const r=evaluate(m.uv,slots.map(s=>s.texture));for(const s of slots){const d=decide(r[s.primitive].scores);if(!d)open++;else if(d===s.textureHash)right++;else{wrong++;console.log('YANLIŞ',m.facade,s.primitive,text(r[s.primitive].scores))}}}
console.log('Kalibrasyon (önceden çözülmüş yüzeyler): '+right+' doğru, '+wrong+' yanlış, '+open+' kararsız');if(wrong)failed++;
for(const m of json('catalog/facade-unresolved-review.json').models){
 const bound=FACADE_BINDINGS.get(m.facade+':'+m.meshHash);console.log('\n'+m.name+' | '+m.facade+' | '+m.uv.path);if(!m.textures.length){console.log('  aday doku yok');continue}
 evaluate(m.uv,m.textures).forEach((r,i)=>{const d=decide(r.scores),b=bound?.[i],ok=!b||(b.evidence==='seam'?d===b.textureHash:!d||d===b.textureHash);if(!ok)failed++;console.log('  yüzey '+i+' ['+(m.primitives[i].best?.names||[]).join()+'] dikiş '+r.count+' | '+text(r.scores)+' | karar '+(d||'kararsız')+' | kayıt '+(b?b.textureHash+' ('+b.evidence+')':'yok')+(ok?'':'  UYUŞMAZ'))});
}
if(failed)process.exitCode=1;
