import {respectThreshold,LIMITS} from './game-rules.mjs';
import {createCommanderDesk,SKILL_RESET_COST} from './commander-desk.mjs';
export async function openCommanderDeskUI(host,request,options={}){
 const read=async path=>{const r=await request('/contents/'+path,{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw Error('Tablo HTTP '+r.status);return r.json()};
 async function fetchTables(){
 const list=(await read('catalog/tables/summary.json')).tables;
 const names=['hero','pay_skill_points','equipment','equipment_rarity','multiple_effect','troop','skill'];
 return Object.fromEntries(await Promise.all(names.map(async n=>{const p=list.find(t=>t.module.endsWith('db_data/cfg/tb_cfg_'+n+'.py'))?.path;if(!p)throw Error('Eksik tablo '+n);const d=await read(p);if(!d.rows)throw Error('Tablo yapısı '+n);return [n,d.rows]})));
 }
 const tables=options.tables??await fetchTables();
 const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e};
 const root=el('section'),hero=el('select'),body=el('div'),msg=el('p');let desk;
 root.append(el('h3','Komutan yönetimi'),hero,msg,body);
 for(const h of Object.values(tables.hero))if(h.is_release&&h.require_influence_level)hero.add(new Option(h.name+' • '+h.heroid,h.heroid));
 const key=()=> 'rtw-commander-desk-v1-'+hero.value;
 if(options.heroid){hero.value=String(options.heroid);hero.disabled=true;if(!hero.value)throw Error('Komutan bulunamadı')}
 let saveBlocked=false,saved=null;
 function save(){if(saveBlocked)return;
  try{
   if(localStorage.getItem(key())!==saved)throw Error('Kayıt başka bir pencerede değişti');
   const data=JSON.stringify(desk.snapshot());localStorage.setItem(key(),data);saved=data;
  }catch(e){saveBlocked=true;msg.textContent='Kayıt yazılamadı · '+e.message}
 }
 function act(fn){if(saveBlocked){msg.textContent="Kayıt korunuyor. Tekrar açın.";return {ok:false}}try{const r=fn();msg.textContent=r.ok?'İşlem başarılı':r.reason;if(r.ok)save();render();return r}catch(e){msg.textContent=e.message;return {ok:false}}}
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
 progression.append(button('R25',()=>act(()=>desk.setRespect(respectThreshold(tables.hero[v.hero],tables.pay_skill_points,LIMITS.respectLevel))),v.respect.rank===25),
  button('Seviye 50',()=>act(()=>desk.setLevel(LIMITS.heroLevel)),v.level===50));
 progression.append(el('p',v.respect.next===null?'Sonraki saygı eşiği yok':'Sonraki saygı eşiği: '+v.respect.next+' | Eksik: '+v.respect.missing));body.append(progression);
 for(const t of v.titles){const group=el('fieldset');group.append(el('legend','Unvan '+t.index));for(const s of t.skills){const line=el('div');line.append(button((tables.multiple_effect[s.id]?.name||tables.skill[s.id]?.name||s.id)+' '+s.level+'/'+s.cap,()=>act(()=>desk.learn(s.id)),!s.canLearn));if(s.reason)line.append(el('span',' '+s.reason));group.append(line)}body.append(group)}
 for(const slot of v.slots){
  const group=el('fieldset'),pick=el('select'),sub=el('select');
  group.append(el('legend','Ekipman yuvası '+slot.position),el('p',slot.item?String(tables.equipment[slot.item.item]?.name||slot.item.item):'Boş'));
  const label=(title,input)=>{const row=el('label',title+' ');row.append(input);group.append(row);input.setAttribute('aria-label',title);input.style.maxWidth='100%';return row};
  const options=desk.slotOptions(slot.position).filter(o=>o.ok);
  if(!options.length){group.append(el('p',slot.locked?'R1 ile açılır':'Uygun eşya bulunamadı'));body.append(group);continue}
  for(const o of options)pick.add(new Option(tables.equipment[o.item]?.name||o.item,String(o.item)));
  if(slot.item)pick.value=String(slot.item.item);
  const enhance=el('select'),refine=el('select');
  label('Eşya',pick);const subLabel=label('Alt özellik',sub);label('Güçlendirme',enhance);label('Arıtma',refine);
  const levels=(input,limit,current)=>{
   input.replaceChildren();for(let i=0;i<=limit;i++)input.add(new Option(String(i),String(i)));
   input.value=String(current??0);
  };
  pick.onchange=()=>{
   const item=tables.equipment[pick.value],rarity=tables.equipment_rarity[item.rarity],saved=slot.item?.item===item.equipment_id?slot.item:null;
   levels(enhance,rarity.strengthen_level_max,saved?.strengthen);levels(refine,rarity.refine_level_max,saved?.refine);
   sub.replaceChildren();
   for(const [id] of item.special_effect)sub.add(new Option((tables.multiple_effect[id]?.name||'Etki')+' · '+id,String(id)));
   subLabel.hidden=!sub.length;if(saved?.sub)sub.value=String(saved.sub);
  };
  pick.onchange();
  group.append(button('Kuşan',()=>act(()=>desk.equip(+pick.value,{strengthen:+enhance.value,refine:+refine.value,sub:+sub.value||0,mastery:slot.item?.item===+pick.value?slot.item.mastery:100}))));
  if(slot.item)group.append(button('Çıkar',()=>act(()=>desk.unequip(slot.position))));
  body.append(group);
 }
 body.append(el('p','Sıfırlama bedeli '+SKILL_RESET_COST+' mücevher. Bakiye doğrulanmadı.'));
 const stats=el('pre');stats.textContent=JSON.stringify({base:v.attributes,flat:Object.fromEntries(Object.entries(v.loadout.commander).filter(([k])=>k.endsWith('Flat'))),percent:Object.fromEntries(Object.entries(v.loadout.commander).filter(([k])=>k.endsWith('Percent')))},null,2);body.append(stats);
 }
 function start(){body.replaceChildren();saveBlocked=false;try{desk=createCommanderDesk({tables,heroid:Number(hero.value)});saved=localStorage.getItem(key());if(saved!==null&&!desk.restore(JSON.parse(saved))){saveBlocked=true;msg.textContent='Eski kayıt korunuyor'}render()}catch(e){saveBlocked=true;msg.textContent=e.message}}
 hero.onchange=start;start();host.replaceChildren(root);return {dispose(){root.remove()}};
}
