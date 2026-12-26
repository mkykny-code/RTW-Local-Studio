// Bounded verified byte cache, independent of WebGL resources.
export function createByteCache(maxBytes=32*1024*1024,maxEntries=12){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||!Number.isSafeInteger(maxEntries)||maxEntries<1)throw Error('Cache bounds');
 const rows=new Map(),pending=new Map();let bytes=0,generation=0,hits=0,misses=0;
 function clear(){generation++;rows.clear();pending.clear();bytes=0}
 async function get(key,load){
  if(rows.has(key)){hits++;const b=rows.get(key);rows.delete(key);rows.set(key,b);return b.slice(0)}
  if(pending.has(key)){hits++;return (await pending.get(key)).slice(0)}
  misses++;const gen=generation,task=Promise.resolve().then(load).then(b=>{
   if(!(b instanceof ArrayBuffer))throw Error('Cache requires ArrayBuffer');
   if(gen===generation&&b.byteLength<=maxBytes){while(rows.size>=maxEntries||bytes+b.byteLength>maxBytes){const k=rows.keys().next().value;bytes-=rows.get(k).byteLength;rows.delete(k)}rows.set(key,b);bytes+=b.byteLength}
   return b
  });pending.set(key,task);
  try{return (await task).slice(0)}finally{if(pending.get(key)===task)pending.delete(key)}
 }
 return {get,clear,stats:()=>({bytes,entries:rows.size,hits,misses})};
}
