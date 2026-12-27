// ASTC LDR çözücü (Khronos veri biçimi belirtimi, 2B bloklar). Özgün dokular ASTC'dir; çoğu masaüstü tarayıcı bunu donanımda açmaz.
// Doğrulama: tools/audit-astc-decode.mjs, Vault'taki astcenc çıktılarıyla piksel piksel karşılaştırır.
const LEVELS=[2,3,4,5,6,8,10,12,16,20,24,32,40,48,64,80,96,128,160,192,256];
const split=l=>{let b=0,t=0,q=0;if(l%3===0){t=1;l/=3}else if(l%5===0){q=1;l/=5}while(l>1){l>>=1;b++}return {b,t,q}},PARTS=new Map(LEVELS.map(l=>[l,split(l)]));
const bitCount=(n,l)=>{const {b,t,q}=PARTS.get(l);return n*b+(t?Math.ceil(8*n/5):q?Math.ceil(7*n/3):0)};
const TRIT=Array.from({length:256},(_,T)=>{let c,t3,t4;if((T>>2&7)===7){c=T>>5<<2|T&3;t3=t4=2}else{c=T&31;if((T>>5&3)===3){t4=2;t3=T>>7}else{t4=T>>7;t3=T>>5&3}}let t0,t1,t2;if((c&3)===3){t2=2;t1=c>>4;t0=(c>>3&1)<<1|(c>>2&1&~(c>>3))}else if((c>>2&3)===3){t2=2;t1=2;t0=c&3}else{t2=c>>4;t1=c>>2&3;t0=(c>>1&1)<<1|(c&1&~(c>>1))}return [t0,t1,t2,t3,t4]});
const QUINT=Array.from({length:128},(_,Q)=>{let q0,q1,q2,c;if((Q>>1&3)===3&&Q>>5===0){const n=~Q&1;return [4,4,(Q&1)<<2|(Q>>4&n)<<1|(Q>>3&n)]}if((Q>>1&3)===3){q2=4;c=(Q>>3&3)<<3|(~(Q>>5)&3)<<1|Q&1}else{q2=Q>>5;c=Q&31}if((c&7)===5){q1=4;q0=c>>3}else{q1=c>>3;q0=c&7}return [q0,q1,q2]});
const pattern=(s,m)=>[...s].reduce((v,c)=>v<<1|(c==='0'?0:m>>(c.charCodeAt(0)-97)&1),0);
// Tamsayı dizisi (BISE): {m: düz bitler, d: üçlü/beşli basamak}
function sequence(read,n,level){const {b,t,q}=PARTS.get(level),out=[];if(!t&&!q){while(out.length<n)out.push({m:read(b),d:0});return out}
 const size=t?5:3,widths=t?[2,2,1,2,1]:[3,2,2],table=t?TRIT:QUINT;while(out.length<n){let v=0,s=0;const m=[];for(let i=0;i<size;i++){const more=out.length+i<n;m.push(more?read(b):0);if(more)v|=read(widths[i])<<s;s+=widths[i]}for(let i=0;i<size&&out.length<n;i++)out.push({m:m[i],d:table[v][i]})}return out}
const COLOR={6:[204,'0'],12:[93,'b000b0bb0'],24:[44,'cb000cbcb'],48:[22,'dcb000dcb'],96:[11,'edcb000ed'],192:[5,'fedcb000f'],10:[113,'0'],20:[54,'b0000bb00'],40:[26,'cb0000cbc'],80:[13,'dcb0000dc'],160:[6,'edcb0000e']},WEIGHT={6:[50,'0'],12:[23,'b000b0b'],24:[11,'cb000cb'],10:[28,'0'],20:[13,'b0000b0']};
const replicate=(v,from,to)=>{let r=0,n=0;while(n<to){r=r<<from|v;n+=from}return r>>n-to};
const cache=new Map(),lookup=(kind,level)=>{const key=kind+level;if(!cache.has(key)){const {b,t,q}=PARTS.get(level),d=t?3:q?5:1,table=[];for(let i=0;i<d;i++)for(let m=0;m<1<<b;m++){let v;if(kind==='c'){if(d===1)v=replicate(m,b,8);else{const [C,B]=COLOR[level],A=m&1?511:0;v=i*C+pattern(B,m)^A;v=A&128|v>>2}}else{if(d===1)v=replicate(m,b,6);else if(!b)v=(d===3?[0,32,63]:[0,16,32,47,63])[i];else{const [C,B]=WEIGHT[level],A=m&1?127:0;v=i*C+pattern(B,m)^A;v=A&32|v>>2}if(v>32)v++}table[i<<b|m]=v}cache.set(key,{table,b})}return cache.get(key)};
const values=(read,n,level,kind)=>{const {table,b}=lookup(kind,level);return sequence(read,n,level).map(({m,d})=>table[d<<b|m])};
function partition(seed,x,y,count,small){if(count===1)return 0;if(small){x<<=1;y<<=1}seed+=(count-1)*1024;let r=seed>>>0;r^=r>>>15;r=r-(r<<17)>>>0;r=r+(r<<7)>>>0;r=r+(r<<4)>>>0;r^=r>>>5;r=r+(r<<16)>>>0;r^=r>>>7;r^=r>>>3;r=(r^r<<6)>>>0;r^=r>>>17;r>>>=0;
 const s=[0,4,8,12,16,20,24,28].map(k=>(r>>>k&15)**2),a=seed&2?4:5,b=count===3?6:5,[p,q]=seed&1?[a,b]:[b,a],k=i=>s[i]>>(i&1?q:p),f=(i,n)=>k(i)*x+k(i+1)*y+(r>>>n)&63,v=[f(0,14),f(2,10),count<3?0:f(4,6),count<4?0:f(6,2)];
 return v[0]>=v[1]&&v[0]>=v[2]&&v[0]>=v[3]?0:v[1]>=v[2]&&v[1]>=v[3]?1:v[2]>=v[3]?2:3}
const clamp=v=>Math.max(0,Math.min(255,v)),blue=([r,g,b,a])=>[r+b>>1,g+b>>1,b,a];
function endpoints(mode,v){
 const delta=i=>{let a=v[i+1],b=v[i];b=b>>1|a&128;a=a>>1&63;if(a&32)a-=64;return [b,a]};
 switch(mode){
  case 0:return [[v[0],v[0],v[0],255],[v[1],v[1],v[1],255]];
  case 1:{const l=v[0]>>2|v[1]&192,h=Math.min(255,l+(v[1]&63));return [[l,l,l,255],[h,h,h,255]]}
  case 4:return [[v[0],v[0],v[0],v[2]],[v[1],v[1],v[1],v[3]]];
  case 5:{const [l,d]=delta(0),[a,e]=delta(2);return [[l,l,l,a],[l+d,l+d,l+d,a+e].map(clamp)]}
  case 6:case 10:{const s=v.slice(0,3),k=s.map(c=>c*v[3]>>8);return mode===6?[[...k,255],[...s,255]]:[[...k,v[4]],[...s,v[5]]]}
  case 8:case 12:{const a=[v[0],v[2],v[4],mode===12?v[6]:255],b=[v[1],v[3],v[5],mode===12?v[7]:255];return b[0]+b[1]+b[2]>=a[0]+a[1]+a[2]?[a,b]:[blue(b),blue(a)]}
  case 9:case 13:{const d=[0,2,4].map(delta);if(mode===13)d.push(delta(6));const a=d.map(x=>x[0]),b=d.map(x=>x[0]+x[1]),s=d[0][1]+d[1][1]+d[2][1];if(mode===9){a.push(255);b.push(255)}return s>=0?[a,b.map(clamp)]:[blue(b).map(clamp),blue(a).map(clamp)]}
 }return null}
const ERROR=[255,0,255,255],MODES=[[2,3,4,5,6,8],[10,12,16,20,24,32]];
// Bir bloğu out(x,y,r,g,b,a) ile yazar. HDR veya geçersiz blok belirtimdeki gibi macenta olur ve false döner.
function block(src,o,bw,bh,put){
 const bits=(p,n)=>{let v=0;for(let i=0;i<n;i++){const q=p+i;v|=(src[o+(q>>3)]>>(q&7)&1)<<i}return v},fill=c=>{for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)put(x,y,c)},bad=()=>{fill(ERROR);return false};
 const m=bits(0,11);if((m&511)===508){if(m&512)return bad();fill([64,80,96,112].map(p=>bits(p+8,8)));return true}
 let r,w,h,A=m>>5&3,B=m>>7&3,dual=m>>10&1,high=m>>9&1;
 if(m&3){r=m>>4&1|(m&3)<<1;const k=m>>2&3;if(k===0)[w,h]=[B+4,A+2];else if(k===1)[w,h]=[B+8,A+2];else if(k===2)[w,h]=[A+2,B+8];else [w,h]=B&2?[(B&1)+2,A+2]:[A+2,(B&1)+6]}
 else{r=m>>4&1|(m>>2&3)<<1;if(B===0)[w,h]=[12,A+2];else if(B===1)[w,h]=[A+2,12];else if(B===2){[w,h]=[A+6,(m>>9&3)+6];dual=high=0}else if(A===0)[w,h]=[6,10];else if(A===1)[w,h]=[10,6];else return bad()}
 if(r<2||w>bw||h>bh)return bad();const wl=MODES[high][r-2],nw=w*h*(dual+1),wb=bitCount(nw,wl),parts=bits(11,2)+1;if(nw>64||wb<24||wb>96||dual&&parts===4)return bad();
 let start=17,extra=0;const cem=[];if(parts===1)cem.push(bits(13,4));else{start=29;const e=bits(23,6),k=e&3;if(!k)for(let i=0;i<parts;i++)cem.push(e>>2);else{extra=3*parts-4;const all=e|bits(128-wb-extra,extra)<<6;for(let i=0;i<parts;i++)cem.push(k-1+(all>>2+i&1)<<2|all>>2+parts+2*i&3)}}
 const need=cem.reduce((s,c)=>s+((c>>2)+1)*2,0),room=128-wb-extra-(dual?2:0)-start;if(need>18)return bad();let cl=0;for(const l of LEVELS)if(l>=6&&bitCount(need,l)<=room)cl=l;if(!cl)return bad();
 let p=start;const cv=values(n=>{const v=bits(p,n);p+=n;return v},need,cl,'c'),ep=[];let i=0;for(const c of cem){const n=((c>>2)+1)*2,e=endpoints(c,cv.slice(i,i+=n));if(!e)return bad();ep.push(e)}
 let q=127;const gw=values(n=>{let v=0;for(let k=0;k<n;k++,q--)v|=(src[o+(q>>3)]>>(q&7)&1)<<k;return v},nw,wl,'w'),plane=dual?bits(128-wb-extra-2,2):-1,seed=parts>1?bits(13,10):0;
 const Ds=Math.floor((1024+(bw>>1))/(bw-1)),Dt=Math.floor((1024+(bh>>1))/(bh-1)),color=[0,0,0,0],step=dual+1;
 for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const gs=Ds*x*(w-1)+32>>6,gt=Dt*y*(h-1)+32>>6,fs=gs&15,ft=gt&15,g=(gs>>4)+(gt>>4)*w,w11=fs*ft+8>>4,w10=ft-w11,w01=fs-w11,w00=16-fs-ft+w11,at=(k,c)=>gw[k*step+c]??0,mix=c=>at(g,c)*w00+at(g+1,c)*w01+at(g+w,c)*w10+at(g+w+1,c)*w11+8>>4,w0=mix(0),w1=dual?mix(1):w0,[a,b]=ep[partition(seed,x,y,parts,bw*bh<31)];
  for(let c=0;c<4;c++){const t=c===plane?w1:w0,v=a[c]*257*(64-t)+b[c]*257*t+32>>6;color[c]=v===65535?255:v>>8}put(x,y,color)}
 return true;
}
export function decodeAstc(data,width,height,bw,bh){
 const cols=Math.ceil(width/bw),rows=Math.ceil(height/bh);if(!(width>0&&height>0&&width<=4096&&height<=4096)||data.length<cols*rows*16)throw Error('ASTC boyutu');const rgba=new Uint8ClampedArray(width*height*4);let errors=0;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(!block(data,(r*cols+c)*16,bw,bh,(x,y,v)=>{const px=c*bw+x,py=r*bh+y;if(px<width&&py<height)rgba.set(v,(py*width+px)*4)}))errors++;return {width,height,rgba,errors};
}
const SIZE={0x93b0:[4,4],0x93b2:[5,5],0x93b4:[6,6],0x93b7:[8,8]};
// KTX1 kabının ilk mip düzeyi.
export function readAstcKtx(b){const d=new DataView(b.buffer,b.byteOffset,b.byteLength);if(b.length<68||d.getUint32(0)!==0xab4b5458||d.getUint32(12,true)!==0x04030201)throw Error('KTX başlığı');const block=SIZE[d.getUint32(28,true)];if(!block)throw Error('ASTC biçimi');const o=64+d.getUint32(60,true);if(o+4>b.length)throw Error('KTX sınırı');const n=d.getUint32(o,true);if(o+4+n>b.length)throw Error('KTX sınırı');return {block,width:d.getUint32(36,true),height:d.getUint32(40,true),data:b.subarray(o+4,o+4+n)}}
export function decodeAstcKtx(b){const k=readAstcKtx(b);return decodeAstc(k.data,k.width,k.height,...k.block)}
