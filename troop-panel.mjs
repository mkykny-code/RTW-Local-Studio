export async function openTroopPanel(host,request){
 const response=await request('/contents/catalog/troop-table-decoded.json',{headers:{Accept:'application/vnd.github.raw+json'}});
 if(!response.ok)throw Error('Asker tablosu HTTP '+response.status);
 const data=await response.json();if(!Array.isArray(data.fields)||data.fields.length!==43||!Array.isArray(data.records)||data.records.length!==88||new Set(data.records.map(r=>r.troop_id)).size!==88||!data.records.every(r=>data.fields.every(k=>Object.hasOwn(r,k))&&typeof r.tr?.name==='string'))throw Error('Asker tablo yapısı');
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const root=el('section'),search=el('input'),select=el('select'),out=el('pre');search.placeholder='Türkçe isim veya asker ID';out.style.whiteSpace='pre-wrap';root.append(el('h3','Orijinal asker tablosu • 88 kayıt / 43 alan'),el('p','Ham kaynak değerleri; oyun ekranındaki ölçek ve savaş formülü henüz doğrulanmadı.'),search,select,out);
 const show=()=>{const r=data.records.find(r=>String(r.troop_id)===select.value);out.textContent=r?r.tr.name+' | '+r.troop_id+'\n'+data.fields.map(k=>k+': '+JSON.stringify(r[k])).join('\n'):'Kayıt bulunamadı'};
 const filter=()=>{const q=search.value.toLocaleLowerCase('tr-TR');select.replaceChildren();for(const r of data.records.filter(r=>r.tr.name.toLocaleLowerCase('tr-TR').includes(q)||String(r.troop_id).includes(q)))select.add(new Option(r.tr.name+' • '+r.troop_id,String(r.troop_id)));show()};search.oninput=filter;select.onchange=show;filter();host.replaceChildren(root);return {dispose(){root.remove()}};
}
