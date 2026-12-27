import {respectProgress,commandAtLevel,troopStats,troopCapacity,LIMITS} from './game-rules.mjs';
const TABLES={heroes:'357954bd',points:'240087a5',troops:'d41d7740'};
const ACTIONS={1:'3. unvan açıldı',2:'4. unvan açıldı',3:'aksesuar yuvası açıldı',4:'özel ekipman görevleri açıldı'};
// Girdiden ekran metnini üretir; DOM'suz olduğu için test edilebilir.
export function commanderReport(hero,points,troop,respect,level){
 const p=respectProgress(hero,points,respect);if(!p)return ['Bu komutanın saygı kademesi yok.'];
 const command=commandAtLevel(hero,level),t=troopStats(troop);
 return [(p.recruited?'Katıldı':'Katılması için '+(hero.respect-respect).toLocaleString('tr-TR')+' saygı gerekli')+' • Saygı R'+p.level,
  p.next===null?'En yüksek saygı seviyesi':'R'+(p.level+1)+' için '+p.missing.toLocaleString('tr-TR')+' saygı daha',
  ...p.actions.map(a=>ACTIONS[a]||'Açılan özellik '+a),
  'Seviye '+level+' temel komuta '+command+' → en fazla '+troopCapacity(command,troop).toLocaleString('tr-TR')+' asker',
  'Asker: can '+t.hp+' • hasar '+t.damageMin+'–'+t.damageMax+' • savunma '+t.defense+' • hız '+t.speed+' • kuşatma '+t.siege];
}
export async function openCommanderPanel(host,request){
 const read=async h=>{const r=await request('/contents/catalog/tables/table-'+h+'.json',{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw Error('Tablo HTTP '+r.status);const d=await r.json();if(!d.rows)throw Error('Tablo yapısı');return d.rows};
 const [heroes,points,troops,names]=await Promise.all([read(TABLES.heroes),read(TABLES.points),read(TABLES.troops),request('/contents/catalog/troop-table-decoded.json',{headers:{Accept:'application/vnd.github.raw+json'}}).then(r=>r.json()).catch(()=>null)]);
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n},root=el('section'),out=el('ul');
 const field=(label,node)=>{const l=el('label',label+' ');l.style.display='block';l.append(node);root.append(l);return node};
 root.append(el('h3','Komutan hesapları'),el('p','Kurallar APK istemcisinden çözüldü. Yetenek, teknoloji ve ekipman ekleri dahil değildir.'));
 const hero=field('Komutan',el('select')),respect=field('Toplam saygı',el('input')),level=field('Seviye',el('input')),troop=field('Asker',el('select'));
 for(const h of Object.values(heroes))if(h.is_release&&h.require_influence_level)hero.add(new Option(h.name+' • '+h.heroid,String(h.heroid)));
 const tr=new Map((names?.records||[]).map(r=>[r.troop_id,r.tr?.name]));for(const t of Object.values(troops))troop.add(new Option((tr.get(t.troop_id)||t.name)+' • '+t.troop_id,String(t.troop_id)));
 Object.assign(respect,{type:'number',min:'0',step:'100',value:'0',inputMode:'numeric'});Object.assign(level,{type:'number',min:'1',max:String(LIMITS.heroLevel),value:'1',inputMode:'numeric'});
 out.setAttribute('aria-live','polite');root.append(out);
 const show=()=>{const l=Math.min(LIMITS.heroLevel,Math.max(1,Math.trunc(Number(level.value))||1)),s=Math.max(0,Number(respect.value)||0);out.replaceChildren(...commanderReport(heroes[hero.value],points,troops[troop.value],s,l).map(t=>el('li',t)))};
 for(const n of [hero,respect,level,troop])n.oninput=show;show();host.replaceChildren(root);return {dispose(){root.remove()}};
}
