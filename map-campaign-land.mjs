import {readTerrainResource} from './terrain-raster.mjs';
import {landOutput,RES} from './economy-rules.mjs';
import {commandCost,reinforceSeconds,troopStats} from './game-rules.mjs';
import {MAX_TROOPS} from './combat-bonuses.mjs';

const cache=new WeakMap();
export async function readFields(request){
 if(cache.has(request))return cache.get(request);
 const task=(async()=>{
  let d=await (await request('/contents/catalog/scripts/map-3f178e9b-0.bin.zlib')).json();
  if(!d.content&&/^[a-f0-9]{40}$/.test(d.sha))d=await (await request('/git/blobs/'+d.sha)).json();
  if(d.encoding!=='base64'||typeof d.content!=='string'||d.content.length>4000000)throw Error('Arazi paketi');
  const raw=new Uint8Array(9184898);
  const packed=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  let n=0;
  try{for(;;){
   const {value,done}=await stream.read();if(done)break;
   raw.set(value,n);n+=value.length;
  }}finally{await stream.cancel()}
  if(n!==raw.length||Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('')!=='732783c37ee1d73b639af67ccc235319181aa25bef365e59b140f0f93d523bcb')throw Error('Arazi SHA');
  return wid=>readTerrainResource(raw,Math.trunc(wid/10000),wid%10000);
 })();
 cache.set(request,task);
 try{return await task}catch(e){cache.delete(request);throw e}
}
export function fieldTile(tables,wid){
 const p=tables.fieldAt?.(wid),row=tables.res_output?.[p?.rid];
 if(!row||p.special||row.res_type!==p.rid)return null;
 return {wid:p.x*10000+p.y,rid:p.rid,output:landOutput(row)};
}
export function income(tables,state){
 const rates={};
 for(const wid of state.fields??[]){
  const tile=fieldTile(tables,wid);if(!tile||tile.wid!==wid)throw Error('Arazi kaydı doğrulanamadı');
  for(const [name,k] of Object.entries(RES)){
   const rate=tile.output.find(([id])=>id===k)?.[1]??0;
   rates[name]=(rates[name]??0)+rate;
  }
 }
 return rates;
}
const no=reason=>({ok:false,reason});
export function occupy(tables,state,view,id,won=false){
 const army=state.armies.find(a=>a.id===id);
 if(!army||army.march||army.state!==(won?'savaş bekliyor':'vardı'))return no('Ordu hedefte değil');
 const tile=fieldTile(tables,army.at);
 if(!tile||tile.wid===state.home)return no('Uygun üretim arazisi yok');
 if(state.fields?.includes(tile.wid))return no('Arazi zaten sizin');
 // Close the old production period before changing the field callback.
 for(const [key,r] of Object.entries(view.resources))state.stock[key]={at:state.now,amount:r.amount};
 (state.fields??=[]).push(tile.wid);army.state='vardı';
 return {ok:true,tile};
}
export function dispatch(tables,state,view,id,t,n){
 const army=state.armies.find(a=>a.id===id);
 if(state.supply||!army||army.march||army.at===state.home)return no('Takviye gönderilemez');
 if(!Number.isSafeInteger(t)||!Number.isSafeInteger(n)||n<1||!(t in tables.troop)||n>(state.troops[t]||0))return no('Yedek asker yetersiz');
 const merged={...army.troops,[t]:(army.troops[t]||0)+n};
 const cost=Object.entries(merged).reduce((s,[tid,count])=>s+commandCost(count,tables.troop[tid]),0);
 if(Object.keys(merged).length>MAX_TROOPS||cost>view.heroes[army.hero].command)return no('Ordu kapasitesi yetersiz');
 const seconds=reinforceSeconds(state.home,army.at,troopStats(tables.troop[t]).speed);
 if(!Number.isSafeInteger(seconds)||seconds<1)return no('Takviye süresi hesaplanamadı');
 // Reserved soldiers remain in barracks accounting until the actual transfer.
 state.supply={id,t,n,to:army.at,start:state.now,end:state.now+seconds};
 return {ok:true,end:state.supply.end};
}
export function validateExtra(tables,state,view){
 const fields=state.fields??[];
 if(!Array.isArray(fields)||fields.length!==new Set(fields).size||fields.some(x=>!Number.isSafeInteger(x)||x===state.home||fieldTile(tables,x)?.wid!==x))throw Error('Arazi kaydı geçersiz');
 const q=state.supply;if(!q)return;
 const copy={...state,supply:null,now:q.start};
 if(!Number.isSafeInteger(q.start)||q.start<0||q.start>state.now||q.end<=state.now||!dispatch(tables,copy,view,q.id,q.t,q.n).ok||q.end!==copy.supply.end||q.to!==copy.supply.to)throw Error('Takviye kaydı geçersiz');
}
export function deliver(state){
 const q=state.supply,army=state.armies.find(a=>a.id===q.id);
 if(!army||army.at!==q.to||army.march||state.now!==q.end||!(state.troops[q.t]>=q.n))throw Error('Takviye uyuşmazlığı');
 state.troops[q.t]-=q.n;if(!state.troops[q.t])delete state.troops[q.t];
 army.troops[q.t]=(army.troops[q.t]||0)+q.n;
 delete state.supply;
 return {kind:'takviye',at:q.end,troop:q.t,soldiers:q.n};
}
