// Read-only verified game tables. Positional rows never imply verified field names.
export async function openTables({host,jobRequest}){
 const read=async path=>(await jobRequest('/contents/'+path,{headers:{Accept:'application/vnd.github.raw+json'}})).json();
 const summary=await read('catalog/tables/summary.json');
 if(!Array.isArray(summary.tables)||summary.tables.length!==summary.count)throw Error('Tablo kataloğu geçersiz');
 const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e};
 const good=summary.tables.filter(t=>t.status!=='unresolved'&&/^catalog\/tables\/table-[a-f0-9]{8}\.json$/.test(t.path));
 const labels={tb_cfg_hero:'Komutanlar',tb_cfg_troop:'Askerler',tb_cfg_equipment:'Ekipmanlar',tb_cfg_item:'Eşyalar',tb_cfg_build:'Binalar',tb_cfg_build_level:'Bina seviyeleri',tb_cfg_skill:'Yetenekler',tb_cfg_world_city:'Dünya şehir kayıtları',tb_cfg_ai_city_weight:'YZ şehir ağırlıkları',tb_cfg_ai_corps:'YZ ordu verileri',tb_cfg_world_road_detail:'Dünya yol detayları'};
 host.replaceChildren();const select=el('select'),load=el('button','Tabloyu aç'),search=el('input'),note=el('p'),grid=el('div'),more=el('button','Daha fazla'),download=el('button','JSON indir');
 const positional=good.filter(t=>t.status==='static-positional-validated').length;
 host.append(el('h3','RTW 2.0 • Orijinal oyun tabloları'),el('p',summary.validated+'/'+summary.count+' veri tablosu · '+positional+' alan adı belirsiz · '+summary.errors+' çözülemeyen · '+summary.schemaCount+' şema'),select,load,search,download,note,grid,more);
 search.placeholder='Kimlik, isim veya özellik ara';download.disabled=true;more.hidden=true;
 for(const t of good){const base=t.module.split('/').pop().replace(/\.py$/,'');const prefix=t.module.startsWith('locale/')?t.module.split('/')[2].toUpperCase()+' • ':'';select.add(new Option(prefix+(labels[base]||base)+' ('+t.rows+')'+(t.status==='static-positional-validated'?' • alan adı belirsiz':''),t.hash))}
 const hero=good.find(t=>t.module==='db_data/cfg/tb_cfg_hero.py');if(hero)select.value=hero.hash;
 let rows=[],active=null,limit=30,serial=0,raw=null;
 function render(){
  if(!active)return;const q=search.value.toLocaleLowerCase('tr-TR').trim(),filtered=rows.filter(r=>!q||JSON.stringify(r).toLocaleLowerCase('tr-TR').includes(q));grid.replaceChildren();
  for(const row of filtered.slice(0,limit)){const section=el('details'),name=row.label?.name||row.data?.name||row.data?.title||'Kayıt';section.append(el('summary',row.id+' • '+name),el('pre',JSON.stringify(row,null,2)));grid.append(section)}
  note.textContent=active.module+' · '+filtered.length+'/'+rows.length+' kayıt · '+active.status+(active.status==='static-positional-validated'?' · Alanların anlamı doğrulanmadı.':'');more.hidden=filtered.length<=limit;
 }
 async function open(){
  const item=good.find(t=>t.hash===select.value);if(!item)return;
  const id=++serial;load.disabled=true;download.disabled=true;note.textContent='Orijinal tablo okunuyor…';
  try{
   const d=await read(item.path);if(!d.rows||Object.keys(d.rows).length!==item.rows||d.status!==item.status)throw Error('Tablo kimliği doğrulanamadı');
   let localized=null;const tr=good.find(t=>t.module===item.module.replace(/^db_data\/cfg\//,'locale/cfg/tr/'));
   if(tr&&tr!==item){try{const v=await read(tr.path);if(v.rows&&v.keyMap&&Object.keys(v.rows).length===tr.rows)localized=v}catch{}}
   if(id!==serial)return;active=item;raw=d;limit=30;
   rows=Object.entries(d.rows).map(([id,data])=>{const r={id,data},a=localized?.rows[id];if(Array.isArray(a)){r.label={};for(const [key,index] of Object.entries(localized.keyMap))if(Number.isInteger(index)&&index>=0&&index<a.length)r.label[key]=a[index]}return r});download.disabled=false;render()
  }catch(e){note.textContent=e.message}finally{load.disabled=false}
 }
 load.onclick=open;select.onchange=open;search.oninput=()=>{limit=30;render()};more.onclick=()=>{limit+=30;render()};download.onclick=()=>{if(!raw||!active)return;const url=URL.createObjectURL(new Blob([JSON.stringify(raw,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download=active.hash+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 if(good.length)await open()
}
