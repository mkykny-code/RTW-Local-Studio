// Doku parçalarını çekirdeklere dağıtır; sayfa bu sırada donmaz. İşçi açılamazsa veya bozulursa kalan parçalar burada, araya nefes koyarak açılır: sonuç aynıdır.
import {decodeAstc} from './astc-decode.mjs';
const breath=()=>new Promise(r=>setTimeout(r));
const spawn=()=>new Worker(new URL('./decode-worker.mjs?v=1',import.meta.url),{type:'module'});
export const poolSize=(cores=globalThis.navigator?.hardwareConcurrency)=>Math.max(1,Math.min(4,(Number(cores)||2)-1));
// read(i) → parçanın baytları; use(i,rgba) her parça için bir kez çağrılır, sıra değişebilir. Bozuk blok bütün işi durdurur.
export async function decodeAll(count,read,use,{width=512,height=256,pause=breath,start=typeof Worker==='function'?spawn:null,size=poolSize(),patience=8000}={}){
 const done=new Set();let next=0,mode='işçi',fatal=null;const finish=(i,rgba,errors)=>{if(done.has(i))return;if(errors||!rgba)throw Error('Doku bloğu '+i);done.add(i);use(i,rgba)};
 if(start&&count>1){const workers=[];try{for(let k=0;k<Math.min(size,count);k++)workers.push(start());
  await new Promise((ok,no)=>{let timer;const alive=()=>{clearTimeout(timer);timer=setTimeout(()=>no(Error('işçi yanıt vermedi')),patience)},stop=(f,v)=>{clearTimeout(timer);f(v)},feed=w=>{if(next>=count)return;const i=next++,data=read(i).slice();w.postMessage({i,data,width,height},[data.buffer])};alive();
   for(const w of workers){w.onerror=e=>{e.preventDefault?.();stop(no,Error('işçi'))};w.onmessageerror=()=>stop(no,Error('işçi'));w.onmessage=({data:m})=>{try{finish(m.i,m.rgba,m.errors)}catch(e){fatal=e;return stop(no,e)}alive();if(done.size===count)stop(ok);else feed(w)};feed(w);feed(w)}});
 }catch(e){if(fatal)throw fatal;mode='sayfa'}finally{for(const w of workers)w.terminate()}}else mode='sayfa';
 let last=performance.now();for(let i=0;i<count&&done.size<count;i++){if(done.has(i))continue;const {rgba,errors}=decodeAstc(read(i),width,height,8,8);finish(i,rgba,errors);if(performance.now()-last>40){await pause();last=performance.now()}}
 return mode;
}
