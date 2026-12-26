import {createCommanderDesk,SKILL_RESET_COST} from './commander-desk.mjs';
export async function openCommanderDeskUI(host,request){
 const read=async path=>{const r=await request('/contents/'+path,{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw Error('Tablo HTTP '+r.status);return r.json()};
 const list=(await read('catalog/tables/summary.json')).tables;
 const names=['hero','pay_skill_points','equipment','equipment_rarity','multiple_effect','troop','skill'];
 const tables=Object.fromEntries(await Promise.all(names.map(async n=>{const p=list.find(t=>t.module.endsWith('db_data/cfg/tb_cfg_'+n+'.py'))?.path;if(!p)throw Error('Eksik tablo '+n);const d=await read(p);if(!d.rows)throw Error('Tablo yapısı '+n);return [n,d.rows]})));
 const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e};
 const root=el('section'),hero=el('select'),body=el('div'),msg=el('p');let desk;
 root.append(el('h3','Komutan yönetimi'),hero,msg,body);
 for(const h of Object.values(tables.hero))if(h.is_release&&h.require_influence_level)hero.add(new Option(h.name+' • '+h.heroid,h.heroid));
 const key=()=> 'rtw-commander-desk-v1-'+hero.value;
 let saveBlocked=false;
 function save(){if(saveBlocked)return;try{localStorage.setItem(key(),JSON.stringify(desk.snapshot()))}catch{msg.textContent+=' | Kayıt yazılamadı'}}
 function act(fn){try{const r=fn();msg.textContent=r.ok?'İşlem başarılı':r.reason;if(r.ok)save();render();return r}catch(e){msg.textContent=e.message;return {ok:false}}}
 function button(label,fn,disabled=false){const b=el('button',label);b.disabled=disabled;b.onclick=fn;return b}
 function render(){
 const v=desk.view();body.replaceChildren();
 if(v.loadout.errors.length){body.append(el('p',v.loadout.errors.join('; ')));return}
 body.append(el('p','Seviye '+v.level+' | R'+v.respect.rank+' | Kalan puan '+v.points.left));
 const progression=el('fieldset');progression.append(el('legend','Komutan gelişimi'));
 for(const [label,value,set,min] of [['Seviye',v.level,n=>desk.setLevel(n),1],['Toplam saygı puanı',v.respect.amount,n=>desk.setRespect(n),0]]){
  const row=el('label',label+' '),input=el('input');input.type='number';input.min=String(min);input.step='1';input.value=String(value);
  row.append(input,button('Uygula',()=>{const n=input.valueAsNumber;if(!Number.isSafeInteger(n)||n<min){msg.textContent='Geçerli tam sayı girin';return}act(()=>set(n))}));progression.append(row);
 }
 progression.append(el('p',v.respect.next===null?'Sonraki saygı eşiği yok':'Sonraki saygı eşiği: '+v.respect.next+' | Eksik: '+v.respect.missing));body.append(progression);
 for(const t of v.titles){const group=el('fieldset');group.append(el('legend','Unvan '+t.index));for(const s of t.skills){const line=el('div');line.append(button((tables.skill[s.id]?.name||s.id)+' '+s.level+'/'+s.cap,()=>act(()=>desk.learn(s.id)),!s.canLearn));if(s.reason)line.append(el('span',' '+s.reason));group.append(line)}body.append(group)}
 for(const slot of v.slots){const group=el('fieldset'),pick=el('select'),sub=el('select');group.append(el('legend','Ekipman yuvası '+slot.position),el('p',slot.item?String(tables.equipment[slot.item.item]?.name||slot.item.item):'Boş'));for(const o of desk.slotOptions(slot.position)){const opt=new Option((tables.equipment[o.item]?.name||o.item)+(o.ok?'':' | '+o.reason),o.item);opt.disabled=!o.ok;pick.add(opt)}sub.hidden=true;const equip=button('Kuşan',()=>{const r=desk.equip(Number(pick.value),{sub:Number(sub.value)||0});if(r.choices){sub.replaceChildren(...r.choices.map(x=>new Option(String(x),x)));sub.hidden=false;msg.textContent=r.reason;return}act(()=>r)},slot.locked||!Array.from(pick.options).some(o=>!o.disabled));pick.onchange=()=>{sub.hidden=true;sub.replaceChildren()};group.append(pick,sub,equip,button('Çıkar',()=>act(()=>desk.unequip(slot.position)),!slot.item));body.append(group)}
 body.append(el('p','Sıfırlama bedeli: '+SKILL_RESET_COST+' mücevher. Bakiye doğrulanmadığı için işlem kapalı.'),button('Sıfırla',()=>{},true));
 const stats=el('pre');stats.textContent=JSON.stringify({base:v.attributes,flat:Object.fromEntries(Object.entries(v.loadout.commander).filter(([k])=>k.endsWith('Flat'))),percent:Object.fromEntries(Object.entries(v.loadout.commander).filter(([k])=>k.endsWith('Percent')))},null,2);body.append(stats);
 }
 function start(){body.replaceChildren();saveBlocked=false;try{desk=createCommanderDesk({tables,heroid:Number(hero.value)});const saved=localStorage.getItem(key());if(saved&&!desk.restore(JSON.parse(saved))){saveBlocked=true;msg.textContent='Eski kayıt korunuyor'}render()}catch(e){msg.textContent=e.message}}
 hero.onchange=start;start();host.replaceChildren(root);return {dispose(){root.remove()}};
}
