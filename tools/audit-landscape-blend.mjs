// Kullanım: node tools/audit-landscape-blend.mjs /yol/libclient.so   (APK lib/arm64-v8a; llvm-objdump gerekir)
// Özgün işlevlerin makine kodunu küçük bir arm64 yorumlayıcısıyla rastgele yüzeylerde çalıştırır, landscape-blend.mjs ile bit düzeyinde karşılaştırır.
// Kitaplık çalıştırılmaz ve içeriği yazdırılmaz.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {blendHeight} from '../landscape-blend.mjs';
import {composeTiles,TILE} from '../resland-blend.mjs';
const lib=process.argv[2];if(!lib)throw Error('libclient.so yolu gerekli');
const FN={1:[0xea96e0,0xea98a0],2:[0xea98a0,0xea99f8],3:[0xea99f8,0xea9b44],4:[0xea9b44,0xea9d48+4],5:[0xea9d4c,0xeaa128]};
console.log('libclient.so SHA-256',createHash('sha256').update(readFileSync(lib)).digest('hex'));
const code=([a,b])=>new Map(execFileSync('llvm-objdump',['-d','--no-show-raw-insn','--start-address='+a,'--stop-address='+b,lib],{encoding:'utf8',maxBuffer:1<<26}).split('\n').map(l=>l.match(/^\s*([0-9a-f]+):\s+(\S+)\s*(.*)$/)).filter(Boolean).map(m=>[parseInt(m[1],16),[m[2],m[3].split(' <')[0].split('//')[0].trim()]]));
const im=t=>t[0]==='-'?-BigInt(t.slice(1)):BigInt(t);
const M64=(1n<<64n)-1n,sx=(v,b)=>BigInt.asIntN(b,v),f=Math.fround;
function run(prog,start,args,mem){
 const x=Array(31).fill(0n),v=new Float32Array(32),vb=new Uint32Array(v.buffer),dv=new DataView(mem);let sp=BigInt(mem.byteLength-4096),pc=start,z=0,n=0,c=0,o=0,steps=0;args.forEach((a,i)=>x[i]=BigInt(a));
 const rd=r=>r==='xzr'||r==='wzr'?0n:r==='sp'?sp:r[0]==='x'?x[+r.slice(1)]:x[+r.slice(1)]&0xffffffffn,wr=(r,val)=>{if(/zr$/.test(r))return;if(r==='sp')sp=val&M64;else x[+r.slice(1)]=r[0]==='x'?val&M64:val&0xffffffffn},fr=r=>v[+r.slice(1)],bits=r=>r[0]==='w'?32:64;
 const ops=s=>{const out=[];let d=0,cur='';for(const ch of s){if(ch==='[')d++;if(ch===']')d--;if(ch===','&&!d){out.push(cur.trim());cur=''}else cur+=ch}if(cur.trim())out.push(cur.trim());return out};
 const val=(p,i)=>{let a=p[i][0]==='#'?im(p[i].slice(1)):rd(p[i]);if(p[i+1]){const [k,s]=p[i+1].split(/\s+/),q=BigInt((s||'#0').slice(1));if(k==='lsl')a<<=q;else if(k==='sxtw')a=sx(a&0xffffffffn,32)<<q;else if(k==='uxtw')a=(a&0xffffffffn)<<q;else throw Error('kaydırma '+k)}return a};
 const addr=(p,i)=>{const pre=p[i].endsWith('!'),t=ops(p[i].replace('!','').slice(1,-1));let a=rd(t[0]);if(t[1])a+=val(t,1);if(pre)wr(t[0],a);if(p[i+1]){const b=rd(t[0]);wr(t[0],b+im(p[i+1].slice(1)));a=b}return Number(a&M64)};
 const flags=(a,b,w)=>{const r=BigInt.asUintN(w,a-b),A=BigInt.asUintN(w,a),B=BigInt.asUintN(w,b);z=r===0n;n=sx(r,w)<0n;c=A>=B;o=(sx(A,w)-sx(B,w))!==sx(r,w)};
 const cond=k=>({eq:z,ne:!z,gt:!z&&n===o,le:z||n!==o,lt:n!==o,ge:n===o,mi:n,lo:!c,hs:c,hi:c&&!z,ls:!c||z})[k];
 for(;;){
  if(++steps>5e6)throw Error('adım sınırı');const ins=prog.get(pc);if(!ins)throw Error('kod dışı '+pc.toString(16));const [m,t]=ins,p=ops(t);let next=pc+4;
  if(m==='ret')return;
  else if(m==='cbz'){if(rd(p[0])===0n)next=parseInt(p[1])}
  else if(m==='cbnz'){if(rd(p[0])!==0n)next=parseInt(p[1])}
  else if(m==='b')next=parseInt(p[0]);
  else if(m.startsWith('b.')){if(cond(m.slice(2)))next=parseInt(p[0])}
  else if(m==='add')wr(p[0],rd(p[1])+val(p,2));else if(m==='sub')wr(p[0],rd(p[1])-val(p,2));
  else if(m==='cmp')flags(rd(p[0]),val(p,1),bits(p[0]));
  else if(m==='mov'){if(p[0][0]==='v')throw Error('vektör');wr(p[0],p[1][0]==='#'?im(p[1].slice(1)):rd(p[1]))}
  else if(m==='orr')wr(p[0],rd(p[1])|val(p,2));else if(m==='sxtw')wr(p[0],sx(rd(p[1])&0xffffffffn,32));
  else if(m==='mul')wr(p[0],rd(p[1])*rd(p[2]));else if(m==='madd')wr(p[0],rd(p[1])*rd(p[2])+rd(p[3]));
  else if(m==='lsl')wr(p[0],rd(p[1])<<BigInt(p[2].slice(1)));
  else if(m==='sbfiz')wr(p[0],sx(rd(p[1])&((1n<<BigInt(p[3].slice(1)))-1n),Number(p[3].slice(1)))<<BigInt(p[2].slice(1)));
  else if(m==='ldpsw'){const a=addr(p,2);wr(p[0],BigInt(dv.getInt32(a,true)));wr(p[1],BigInt(dv.getInt32(a+4,true)))}
  else if(m==='ldrsw')wr(p[0],BigInt(dv.getInt32(addr(p,1),true)));
  else if(m==='ldrb')wr(p[0],BigInt(dv.getUint8(addr(p,1))));
  else if(m==='strb'||m==='sturb')dv.setUint8(addr(p,1),Number(rd(p[0])&255n));
  else if((m==='ldr'||m==='ldur')&&p[0][0]==='b')vb[+p[0].slice(1)]=dv.getUint8(addr(p,1));
  else if(m==='csel')wr(p[0],cond(p[3])?rd(p[1]):rd(p[2]));
  else if(m==='smull')wr(p[0],sx(rd(p[1]),32)*sx(rd(p[2]),32));
  else if(m==='smaddl')wr(p[0],sx(rd(p[1]),32)*sx(rd(p[2]),32)+rd(p[3]));
  else if(m==='ucvtf'||m==='scvtf')v[+p[0].slice(1)]=p[1][0]==='s'?vb[+p[1].slice(1)]:Number(m==='ucvtf'?rd(p[1]):sx(rd(p[1]),32));
  else if(m==='fcvtzs')wr(p[0],BigInt(Math.trunc(fr(p[1]))));
  else if(m==='ldr'){const a=addr(p,1);if(p[0][0]==='s')v[+p[0].slice(1)]=dv.getFloat32(a,true);else if(p[0][0]==='w')wr(p[0],BigInt(dv.getUint32(a,true)));else wr(p[0],dv.getBigUint64(a,true))}
  else if(m==='str'){const a=addr(p,1);if(p[0][0]==='s')dv.setFloat32(a,fr(p[0]),true);else if(p[0][0]==='w')dv.setUint32(a,Number(rd(p[0])),true);else dv.setBigUint64(a,rd(p[0]),true)}
  else if(m==='stp'){const a=addr(p,2);dv.setBigUint64(a,rd(p[0]),true);dv.setBigUint64(a+8,rd(p[1]),true)}
  else if(m==='ldp'){const a=addr(p,2),l=dv.getBigUint64(a,true),h=dv.getBigUint64(a+8,true);wr(p[0],l);wr(p[1],h)}
  else if(m==='fmov')v[+p[0].slice(1)]=Number(p[1].slice(1));
  else if(/^f(mul|add|sub|div|minnm)$/.test(m)){const a=fr(p[1]),b=fr(p[2]);v[+p[0].slice(1)]=f(m==='fmul'?a*b:m==='fadd'?a+b:m==='fsub'?a-b:m==='fdiv'?a/b:Math.min(a,b))}
  else if(m==='fneg')v[+p[0].slice(1)]=-fr(p[1]);
  else if(m==='fcmp'){const a=fr(p[0]),b=p[1][0]==='#'?Number(p[1].slice(1)):fr(p[1]);z=a===b;n=a<b;c=!(a<b);o=false}
  else if(m==='fcsel')v[+p[0].slice(1)]=cond(p[3])?fr(p[1]):fr(p[2]);
  else throw Error('desteklenmeyen komut '+m+' '+t);
  pc=next;
 }
}
let seed=12345;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;let failed=0;
for(const op of [1,2,3,4,5]){
 const prog=code(FN[op]);let checked=0,bad=0;
 for(let trial=0;trial<40;trial++){
  const mem=new ArrayBuffer(1<<17),dv=new DataView(mem),dim=16,side=17,H=4096,N=16384,W=28672,R=40960,B1=45056,B2=49152,h=[],nx=[],w=[];
  for(let i=0;i<side*side;i++){h[i]=f(rnd()<.1?0:rnd()*100-50);nx[i]=f(rnd()<.1?0:rnd()*100-50);w[i]=f(Math.floor(rnd()*256)/255);dv.setFloat32(H+i*12+4,h[i],true);dv.setFloat32(N+i*12+4,nx[i],true);dv.setFloat32(W+i*12+4,w[i],true)}
  // Dikdörtgen kaydı: +0x14 ızgara, +0x28 yeni genişlik, +0x2c sol, +0x30 üst satır, +0x34 sağ, +0x38 alt satır, +0x40/+0x44 kayma.
  const l=Math.floor(rnd()*8),r=l+Math.floor(rnd()*8),b=Math.floor(rnd()*8),t=b+Math.floor(rnd()*8);dv.setInt32(R+0x14,dim,true);dv.setInt32(R+0x28,dim,true);dv.setInt32(R+0x2c,l,true);dv.setInt32(R+0x30,t,true);dv.setInt32(R+0x34,r,true);dv.setInt32(R+0x38,b,true);dv.setInt32(R+0x40,l,true);dv.setInt32(R+0x44,b,true);
  run(prog,FN[op][0],op===5?[H,N,W,R,B1,B2]:[H,N,R,B1,B2],mem);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){const i=y*side+x,inside=x>=l&&x<=r&&y>=b&&y<=t,want=inside?blendHeight(op,h[i],nx[i],w[i]):h[i],got=dv.getFloat32(H+i*12+4,true);if(inside)checked++;if(!Object.is(want+0,got+0))bad++}
 }
 if(bad||!checked)failed++;console.log('işlem',op,'| karşılaştırılan nokta',checked,'| fark',bad);
}
// 0xeaa3f8: üst üste gelen iki arazi parçasının renk ve normal karışımı. composeTiles ile bayt bayt karşılaştırılır.
{const B=[0xeaa3f8,0xeaa6fc],prog=code(B),N=TILE;let checked=0,bad=0;
 for(let trial=0;trial<6;trial++){
  const mem=new ArrayBuffer(1<<18),dv=new DataView(mem),u=new Uint8Array(mem),A0=4096,A1=12288,T0=32768,T1=81920,rgb=i=>{const o=new Uint8Array(N*N*4).fill(255);for(let k=0;k<N*N;k++)for(let c=0;c<3;c++)o[k*4+c]=Math.floor(rnd()*256);return o},pic={0:rgb(),1:rgb()},al={0:new Uint8Array(N*N),1:new Uint8Array(N*N)};
  for(const q of [0,1])for(let k=0;k<N*N;k++)al[q][k]=rnd()<.2?0:rnd()<.2?255:Math.floor(rnd()*256);
  const plan={minX:0,minY:0,width:1,height:1},maps=new Map([[0,{alpha:al[0]}],[1,{alpha:al[1]}]]),first=composeTiles(plan,[{x:0,y:0,id:0}],i=>pic[i],maps).data;
  // Motorun belleği: 32 piksellik renk ve yanında 32 piksellik normal yerine, renk 0. ve normal N·3. baytta duran satırlar.
  const row=N*6;for(let k=0;k<N*N;k++){const y=Math.floor(k/N),x=k%N;u[A0+k]=first[k*4+3];u[A1+k]=al[1][k];for(const off of [0,N*3])for(let c=0;c<3;c++){u[T0+y*row+off+x*3+c]=first[k*4+c];u[T1+y*row+off+x*3+c]=pic[1][k*4+c]}}
  const sp=mem.byteLength-4096,w=(o,v)=>dv.setInt32(sp+o,v,true),q=(o,v)=>dv.setBigUint64(sp+o,BigInt(v),true);w(0,N);q(8,T0);w(0x10,row);q(0x18,T1);w(0x20,row);w(0x28,N*3);w(0x30,N*3);w(0x38,N);w(0x40,1);w(0x48,1);w(0x50,3);w(0x58,0);
  run(prog,B[0],[0,0,0,0,0,A0,N,A1],mem);
  const both=composeTiles(plan,[{x:0,y:0,id:0},{x:0,y:0,id:1}],i=>pic[i],maps).data;
  for(let k=0;k<N*N;k++){const y=Math.floor(k/N),x=k%N;checked++;if(u[A0+k]!==both[k*4+3])bad++;if(both[k*4+3])for(const off of [0,N*3])for(let c=0;c<3;c++){checked++;if(u[T0+y*row+off+x*3+c]!==both[k*4+c])bad++}}
 }
 if(bad||!checked)failed++;console.log('renk karışımı 0xeaa3f8 | karşılaştırılan bayt',checked,'| fark',bad)}
console.log(failed?'BAŞARISIZ':'GEÇTİ');if(failed)process.exitCode=1;
