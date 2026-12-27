import {inspectConquest} from './map-campaign-report.mjs';
import {readFields,fieldTile} from './map-campaign-land.mjs';
import {campaign,readCampaignTables,targetId,nextEvent,encounter} from './map-campaign.mjs';
export async function openCampaign(host,request,home,point,onChange,language='tr'){
 const [tables,fields]=await Promise.all([readCampaignTables(request,language),
  Promise.all([readFields(request),readCampaignTables(request,language,['res_output'])]).catch(()=>null)]);
 if(fields)Object.assign(tables,fields[1],{fieldAt:fields[0]});
 const tr=language!=='en',t=(a,b)=>tr?a:b;
 const el=(tag,s='')=>{const e=document.createElement(tag);e.textContent=s;return e};
 const status=el('p'),body=el('div'),setup=el('div');
 status.setAttribute('role','status');
 const button=(label,fn,disabled=false)=>{
  const b=el('button',label);b.type='button';b.disabled=disabled;
  b.onclick=()=>{try{fn()}catch(e){status.textContent=e.message}};return b;
 };
 const label=(parent,title,input)=>{const l=el('label',title+' ');l.append(input);parent.append(l);return input};
 const list=(parent,title,options)=>{
  const s=el('select');s.style.maxWidth='100%';
  for(const [value,name] of options)s.add(new Option(name,String(value)));
  return label(parent,title,s);
 };
 const number=(parent,title,value,max=100000)=>{
  const n=el('input');n.type='number';n.min=1;n.max=max;n.step=1;n.value=value;n.style.width='6em';return label(parent,title,n);
 };
 const group=title=>{const f=el('fieldset');f.style.minWidth='0';f.append(el('legend',title));body.append(f);return f};
 const faction=list(setup,t('Fraksiyon','Faction'),Object.values(tables.faction).filter(f=>f.open_status===1).map(f=>[f.faction_id,f.name]));
 const hero=list(setup,t('Komutan','Commander'),Object.values(tables.hero).filter(h=>h.is_release&&h.require_influence_level).map(h=>[h.heroid,h.name]));
 let session,extra;
 const profile=el('div');
 const loadDetails=async()=>{
  const {battleTables}=await import('./map-campaign-battle.mjs');
  if(!extra)extra=battleTables(request,tables,language).catch(e=>{extra=null;throw e});
  return extra;
 };
 const edit=button(t('Komutan, yetenek ve ekipman','Commander, skills and equipment'),async()=>{
  if(profile.childNodes.length){profile.replaceChildren();return}
  hero.disabled=edit.disabled=true;
  try{
   const {openCommanderDeskUI}=await import('./commander-desk-ui.mjs');
   await openCommanderDeskUI(profile,request,{tables:await loadDetails(),heroid:+hero.value});
  }catch(e){status.textContent=e.message}finally{hero.disabled=edit.disabled=false}
 });
 hero.onchange=()=>profile.replaceChildren();
 setup.append(edit,profile,el('p',t('Yeni sefer, komutan seviyesini atama anında kaydeder. Mevcut sefer kendi seviyesini korur.','A new campaign uses the current commander level. Existing campaigns keep their saved level.')));
 function start(){
  const heroid=Number(hero.value),data=localStorage.getItem('rtw-commander-desk-v1-'+heroid);
  const level=data?JSON.parse(data).level:1;
  if(!Number.isInteger(level)||level<1||level>50)throw Error(t('Komutan seviyesi geçersiz','Invalid commander level'));
  const c=campaign({tables,home:home.wid,factionId:Number(faction.value),heroid,level,storage:localStorage});
  session=c;status.textContent=t('Şehir açıldı','City opened');render();
 }
 setup.append(button(t('Komutanı ata / kaydı aç','Assign / load save'),start));
 host.replaceChildren(el('h3',(tr?home.nameTR:home.nameEN)||home.nameEN||String(home.wid)),setup,status,body);
 function act(...args){
  const r=session.act(...args);
  status.textContent=r.ok?t('Kaydedildi','Saved'):r.reason+(r.max!==undefined?' · max '+r.max:'');
  if(r.ok)render();
 }
 function render(){
  const {realm,heroid}=session,v=realm.view(),commander=v.heroes[heroid];
  body.replaceChildren();
  const stock=group(t('Şehir ve üretim','City and production')+' · '+v.now+' s');
  const names=tr?['Odun','Taş','Demir','Gıda']:['Wood','Stone','Iron','Food'];
  stock.append(el('p',tables.faction[v.faction].name+' · '+tables.hero[heroid].name+' Lv.'+commander.level+' · '+t('Komuta','Command')+' '+commander.command+' · '+t('Zindelik','Vitality')+' '+commander.vitality));
  stock.append(el('p',Object.values(v.resources).map((r,i)=>names[i]+' '+r.amount+' (+'+r.perHour+'/h)').join(' · ')+' · '+t('Altın','Gold')+' '+v.gold));
  const land=session.territory(),next=Math.min(nextEvent(v),land.supply?.end??Infinity);
  const describe=tile=>tile.wid+' · '+tile.output.filter(([id])=>id<=4).map(([id,n])=>names[id-1]+' +'+n+'/h').join(' · ');
  const holdings=el('div');holdings.dataset.fields='owned';
  holdings.append(el('p',t('Ambar kapasitesi ','Storage ')+v.storage+' · '+t('Arazi sayısı ','Owned fields ')+land.fields.length));
  if(!fields)holdings.append(el('p',t('Arazi verisi yüklenemedi','Land data unavailable')));
  if(!v.storage)holdings.append(el('p',t('Üretimi depolamak için ambar inşa edin.','Build a storehouse to keep production.')));
  for(const f of land.fields)holdings.append(el('div',describe(f)));
  stock.append(holdings);
  stock.append(button(t('Sonraki olay','Next event')+(isFinite(next)?' · '+(next-v.now)+' s':''),()=>act('advance',next),!isFinite(next)),button('+1 h',()=>act('advance',v.now+3600)),button(t('Vergi topla','Collect tax'),()=>act('collectTax'),!v.taxes.ready||!v.taxes.gold));
  const build=group(t('İnşaat','Construction'));
  const choices=Object.values(tables.build).filter(b=>b.city_type===1).map(b=>[b,realm.buildOption(b.build_id)]).sort((a,b)=>Number(b[1].ok)-Number(a[1].ok));
  const pick=list(build,t('Bina','Building'),choices.map(([b,o])=>[b.build_id,b.name+' Lv.'+(v.builds[b.build_id]||0)+' · '+(o.ok?o.seconds+' s':o.reason)]));
  const cost=el('p'),upgrade=button(t('İnşa et / yükselt','Build / upgrade'),()=>act('startBuild',+pick.value));
  pick.onchange=()=>{
   const o=realm.buildOption(+pick.value);
   upgrade.disabled=!o.ok;
   const missing=(o.missing??[]).map(m=>m.build?(tables.build[m.build]?.name||m.build)+' Lv.'+m.level:m.resource+' '+m.missing);
   cost.textContent=o.ok?Object.entries(o.cost??{}).map(([k,n])=>k+' '+n).join(' · '):[o.reason,...missing].join(' · ');
  };
  build.append(upgrade,cost);pick.onchange();
  for(const q of v.building)build.append(button(t('İptal','Cancel')+' · '+tables.build[q.build].name+' '+(q.end-v.now)+' s',()=>act('cancelBuild',q.id)));
  const train=group(t('Asker eğitimi','Training')+' · '+v.barracks.used+'/'+v.barracks.total);
  const troop=list(train,t('Birlik','Unit'),v.unlocked.map(id=>[id,tables.troop[id].name+' · '+t('Irk','Race')+' '+tables.troop[id].race_id]));
  const n=number(train,t('Asker','Soldiers'),1),trainButton=button(t('Eğit','Train'),()=>act('train',+troop.value,n.valueAsNumber)),limit=el('span');
  troop.onchange=()=>{const o=realm.trainOption(+troop.value);n.max=o.max||0;trainButton.disabled=!o.ok;limit.textContent=o.ok?' Max '+o.max:o.reason};
  train.append(trainButton,limit);troop.onchange();
  for(const q of v.training)train.append(button(t('İptal','Cancel')+' · '+tables.troop[q.troop].name+' × '+q.soldiers+' · '+(q.end-v.now)+' s',()=>act('cancelTraining',q.id)));
  const troops=group(t('Ordu','Army')),counts=[];
  for(const [id,n] of Object.entries(v.troops)){
   const field=number(troops,tables.troop[id].name+' / '+n,counts.length?0:1,n);field.min=0;counts.push([id,field]);
  }
  troops.append(button(t('Ordu kur','Form army'),()=>act('createArmy',heroid,Object.fromEntries(counts.map(([id,f])=>[id,f.valueAsNumber]).filter(([,v])=>v!==0))),!!v.armies.length||!counts.length));
  for(const a of v.armies){
   const row=group('#'+a.id+' · '+a.state+' · '+a.x.toFixed(1)+', '+a.y.toFixed(1));
   row.append(el('p',Object.entries(a.troops).map(([id,n])=>tables.troop[id].name+' × '+n).join(' · ')));
   if(a.march){row.append(el('p','→ '+a.march.to+' · '+(a.march.end-v.now)+' s'));continue}
   if(land.supply){
    const q=land.supply;
    row.append(el('p',t('Takviye yolda · ','Reinforcement en route · ')+tables.troop[q.t].name+' × '+q.n+' · '+(q.end-v.now)+' s'));
    continue;
   }
   const at=fieldTile(tables,a.at),owned=tile=>land.fields.some(f=>f.wid===tile.wid);
   if(a.at!==home.wid&&at&&!owned(at)&&a.state==='vardı')row.append(button(t('Araziyi al','Claim field'),()=>act('occupy',a.id)));
   if(a.at!==home.wid&&Object.keys(v.troops).length){
    const source=list(row,t('Yedek birlik','Reserve unit'),Object.entries(v.troops).map(([id,n])=>[id,tables.troop[id].name+' × '+n]));
    const size=number(row,t('Takviye sayısı','Reinforcements'),1);
    row.append(button(t('Takviye gönder','Reinforce'),()=>act('supply',a.id,+source.value,size.valueAsNumber)));
   }
   const dest=point()??[home.x,home.y];
   const x=number(row,'X',dest[0],2143),y=number(row,'Y',dest[1],2143);
   const occupied=el('input');occupied.type='checkbox';label(row,t('Savunulan hedef','Defended target'),occupied);
   const estimate=el('p');
   const preview=()=>{try{const wid=targetId(x.valueAsNumber,y.valueAsNumber),op=realm.marchOption(a.id,wid),tile=fieldTile(tables,wid);
    estimate.textContent=op.ok?t('Tahmini süre ','Estimated time ')+op.seconds+' s · '+(tile?describe(tile)+(owned(tile)?t(' · sahip',' · owned'):''):t('Üretim arazisi yok','No resource field')):op.reason}catch(e){estimate.textContent=e.message}};
   x.oninput=y.oninput=preview;preview();
   row.append(button(t('Haritadan seçili hedefi al','Use map target'),()=>{const pos=point();if(!pos)throw Error(t('Önce haritaya dokunun','Tap the map first'));[x.value,y.value]=pos;preview()}),estimate,
    button(t('Yürüyüş başlat','March'),()=>act('march',a.id,targetId(x.valueAsNumber,y.valueAsNumber),{occupied:occupied.checked})),
    button(t('Eve dön','Return home'),()=>act('march',a.id,home.wid),a.at===home.wid),
    button(t('Orduyu dağıt','Disband'),()=>act('dissolve',a.id),a.at!==home.wid));
   if(a.state==='savaş bekliyor'){
    const flow=group(t('Tur sırası · hasarsız deneme','Turn order · no damage'));
    const enemyHero=list(flow,t('Rakip komutan','Enemy commander'),Object.values(tables.hero).filter(h=>h.is_release&&h.require_influence_level).map(h=>[h.heroid,h.name]));
    const enemyTroop=list(flow,t('Rakip birlik','Enemy unit'),Object.values(tables.troop).filter(r=>r.command_cost>0&&Array.isArray(r.troop_skill)).map(r=>[r.troop_id,r.name]));
    enemyTroop.value=Object.keys(a.troops)[0];
    const size=number(flow,t('Savunan asker','Defender count'),1),detail=el('div');
    flow.append(el('p',t('Rakip aynı seviyede ve ekipmansız. Kayıplar ve kazanan hesaplanmaz.','Same level defender without equipment. No losses or winner calculated.')));
    const replay=button(t('Tur sırasını göster','Show turn order'),async()=>{
     replay.disabled=true;detail.replaceChildren();
     try{
      const {traceEncounter}=await import('./map-campaign-battle.mjs');
      const data=await loadDetails(),saved=JSON.parse(localStorage.getItem('rtw-commander-desk-v1-'+heroid));
      const r=traceEncounter({tables:data,army:a,level:commander.level,saved,defender:+enemyHero.value,troop:+enemyTroop.value,count:size.valueAsNumber});
      detail.append(el('p',r.rounds+t(' tur · ',' rounds · ')+r.events+t(' olay · R',' events · R')+r.rank+' · '+r.equipment+t(' eşya · ',' items · ')+r.skills+t(' yetenek',' skills')));
      const skipped=Object.keys(r.unsupported);
      if(skipped.length||r.skipped)detail.append(el('p',t('Uygulanmayan bonus sayısı ve desteklenmeyen etkiler ','Skipped bonuses and unsupported effects ')+r.skipped+' · '+skipped.join(', ')));
      let group,round;
      for(const entry of r.actions){
       if(round!==entry.round||!group){
        group=el('details');round=entry.round;
        group.append(el('summary',round?t('Tur ','Round ')+round:t('Ön tur','Pre-round')));detail.append(group);
       }
       group.append(el('div','#'+entry.unit+' · '+entry.events.join(' · ')));
      }
     }catch(e){detail.textContent=e.message}finally{replay.disabled=false}
    });
    for(const input of [enemyHero,enemyTroop,size])input.oninput=()=>detail.replaceChildren();
    flow.append(replay,detail);
    if(at&&!owned(at)){
     const replayBox=el('details'),text=el('textarea'),review=el('p');
     text.maxLength=262144;text.rows=4;text.style.width='100%';
     text.setAttribute('aria-label',t('Yerel savaş kaydı','Local battle log'));
     const apply=button(t('Rapordaki kayıpları ve fethi uygula','Apply recorded casualties and conquest'),()=>act('replay',a.id,text.value.trim()),true);
     text.oninput=()=>{apply.disabled=true;review.textContent=''};
     replayBox.append(el('summary',t('Kayıtlı savaşı içe aktar','Import recorded battle')),
      el('p',t('Yerel kopya. Sunucu kaynağı doğrulanmaz. Hedef, ordu ve kayıp sayıları eşleşmeli. Ham metin saklanmaz.','Local copy. Origin unverified. Target, army and counts must match. Raw text is not saved.')),
      text,button(t('Raporu denetle','Check report'),()=>{
       apply.disabled=true;
       const r=inspectConquest(text.value.trim(),a,commander.level);
       review.textContent=r.events+t(' hasar olayı · ',' damage events · ')+r.damage+t(' hasar · kayıp ',' damage · losses ')+r.lost;
       apply.disabled=false;
      }),review,apply);
     flow.append(replayBox);
    }
    const sim=group(t('Deneysel karşılaşma · önizleme','Experimental encounter · preview'));
    const classes=[['infantry',t('Piyade','Infantry')],['ranged',t('Okçu','Ranged')],['cavalry',t('Süvari','Cavalry')]];
    const side=list(sim,t('Ordu varsayımı','Assumed army class'),classes),enemy=list(sim,t('Savunma','Defense'),classes),amount=number(sim,t('Rakip asker','Opponents'),1),result=el('p');
    const claim=button(t('Deneysel zaferi ve kaybı uygula','Apply experimental win and loss'),()=>act('winScenario',a.id,side.value,enemy.value,amount.valueAsNumber));
    claim.hidden=true;
    for(const input of [side,enemy,amount])input.oninput=()=>{result.textContent='';claim.hidden=true};
    sim.append(el('p',t('Sınıf simülasyonu ekipman etkisini hesaplamaz. Yalnız tek birlikli orduda zaferi uygulamak asker sayısını ve sahipliği değiştirir.','Class simulation excludes equipment. Applying a single-unit victory changes troops and ownership.')));
    sim.append(button(t('Deneysel savaş raporu','Experimental battle report'),()=>{
     const r=encounter(a,side.value,enemy.value,amount.valueAsNumber);
     result.textContent=t('Deneysel sonuç ','Experimental outcome ')+r.winner+' · '+t('Kayıplar','Losses')+' '+r.attackerLosses[side.value]+' / '+r.defenderLosses[enemy.value];
     claim.hidden=!(at&&!owned(at)&&Object.keys(a.troops).length===1&&r.winner==='attacker'&&r.attackerRemaining[side.value]>0);
    }),result,claim);
   }
  }
  const journal=group(t('Olay raporu','Event report'));
  for(const line of session.history().reverse())journal.append(el('div',line));
  onChange(v.armies);
 }
}
