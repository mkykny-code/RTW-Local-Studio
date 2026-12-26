// Orijinal savaş raporu okuyucusu. Hasarı sunucu hesaplar; istemci yalnız bu kaydı oynatır, bu yüzden burada hasar formülü YOKTUR.
// Kaynak: report/report_parser.py (ReportParser.report_detail_split ve registerAction kayıtları), report/report_detail_ui.py.
// Biçim: olaylar '#', alanlar ',' ile ayrılır. İlk alanın ilk iki karakteri 36 tabanında olay numarası, kalanı 1. alandır.
// Cümle metinleri oyun içeriğidir; depoda değil, Vault'taki tb_cfg_client_report_* tablolarındadır.
export const PHASES=Object.freeze({1:'savaş başlar',2:'hazırlık başlar',3:'hazırlık biter',4:'ön tur başlar',5:'ön tur: birlik başlar',6:'ön tur: birlik biter',7:'ön tur biter',8:'asıl savaş başlar',9:'tur başlar',10:'birlik eylemi başlar',11:'birlik eylemi biter',12:'tur biter',13:'savaş biter'});
// Raporun adlandırdığı etki tetikleme anları (tb_cfg_client_report_condition_effect_keyword).
export const TRIGGERS=Object.freeze({7:'her tur başında',9:'her eylemden önce',13:'yetenekten önce',14:'yetenekten sonra',17:'saldırı yaparken',18:'saldırıya uğrarken',19:'etki vermeden önce',20:'etki almadan önce',21:'etki verdikten sonra',22:'etki aldıktan sonra'});
export const OUTCOMES=Object.freeze({117:'saldıran kazandı',118:'berabere, savaş sürer',120:'berabere, saldıran döner',122:'savunan kazandı',123:'iki taraf da yok oldu',124:'karşı tarafta komutan yok'});
// Her olayın alan sırası: harf = tür, yer = sıra. tb_cfg_client_report_normal_keyword şablonlarından; tools/audit-battle-report.mjs Vault ile karşılaştırır.
// H birlik konumu, h birlik simgesi, S yetenek, E etki (≥100000 ise kimlik+parametre), X koşul, A nitelik, D sayı, J yetenek türü, G saldırı türü, C karakter türü (1 yerleşik savunucu), P özel birlik, R ırk, T birlik sınıfı (atlı, okçu…), Q rakip kademesi, K arazi türü, b/L/B/U yer ve oyuncu.
const SIGNATURES={H:[5,6,10,11,74,78,94,95,96,97,98,99,100,103,104,105,106,107,108,110,111,114,119,141,153,205,303],D:[9,12,135],DH:[14],HS:[18,20,21,22,23,28,116,183],hS:[182],HHS:[24,73,77,91,93],HEX:[25,26],HSE:[27],HSHDA:[29],HE:[30,31,32,33,34,35,36,186,187],HSHADD:[37,41],HSHADDD:[38,42],HSHDDDD:[39,40,43,44],HSHDEDD:[45],HSHDDD:[46],HSH_D:[47,48,161,162,163,164,184,185],HSHED:[49,50,51,52,61,62],HSHJD:[53,54,55,56],HSHGD:[57,58,59,60],HSHTD:[63,64],HSHCD:[65,175,176,177],HSHPD:[171,172,173,174],HSHRD:[178,179,180,181],HSHQD:[188,189,190,191],HSHKD:[192,193,194,195],HSH:[66,70,79,80,81,82,83,87,223],HSHE:[67,71,75,84],HSHS:[72,76],HH:[68,69,101,102,115],HSEH:[85,86],HHSE:[88,89,90,92],HEE:[109],HDEDD:[112,113],L:[137,138,139],B:[140],U:[157],b:[158],HD:[302,415]};
export const signatureOf=Object.freeze(Object.fromEntries(Object.entries(SIGNATURES).flatMap(([s,ids])=>ids.map(i=>[i,s]))));
// Yüzde değiştiriciler: [ne, yön, kapsam alanı]. Raporun saydığı bütün çarpan türleri bunlardır; nasıl birleştikleri raporda YAZMAZ.
const MOD=(what,scope,pairs)=>pairs.flatMap(([up,down])=>[[up,{what,sign:1,scope}],[down,{what,sign:-1,scope}]]).filter(([i])=>i);
export const MODIFIERS=Object.freeze(Object.fromEntries([
 ...MOD('verilen hasar',null,[[161,162]]),...MOD('alınan hasar',null,[[163,164]]),...MOD('verilen iyileşme',null,[[47,48]]),...MOD('alınan iyileşme',null,[[184,185]]),
 ...MOD('verilen etki','effect',[[51,52]]),...MOD('alınan etki','effect',[[49,50]]),...MOD('etki altındayken alınan hasar','effect',[[61,62]]),
 ...MOD('verilen hasar','skillType',[[55,56]]),...MOD('alınan hasar','skillType',[[53,54]]),...MOD('verilen hasar','attackType',[[59,60]]),...MOD('alınan hasar','attackType',[[57,58]]),
 ...MOD('verilen hasar','troopType',[[63,0]]),...MOD('alınan hasar','troopType',[[0,64]]),...MOD('verilen hasar','character',[[65,175]]),...MOD('alınan hasar','character',[[176,177]]),
 ...MOD('verilen hasar','specialArmy',[[171,172]]),...MOD('alınan hasar','specialArmy',[[173,174]]),...MOD('verilen hasar','race',[[178,179]]),...MOD('alınan hasar','race',[[180,181]]),
 ...MOD('verilen hasar','opponent',[[188,189]]),...MOD('alınan hasar','opponent',[[190,191]]),...MOD('verilen hasar','land',[[192,193]]),...MOD('alınan hasar','land',[[194,195]])]));
const SCOPE={E:'effect',J:'skillType',G:'attackType',T:'troopType',C:'character',P:'specialArmy',R:'race',Q:'opponent',K:'land'};
// Etki numarası: 100000 ve üstü "kimlik·100000 + parametre"dir (replaceEffect). Koşullarda sınır >100000'dir (replaceConditionEffect).
export const effectRef=v=>v===null||v===0?null:v>=100000?{id:Math.floor(v/100000),param:v%100000}:{id:v,param:null};
export const conditionRef=v=>v===null?null:v>100000?{id:Math.floor(v/100000),param:v%100000,text:TRIGGERS[Math.floor(v/100000)]??null}:{id:v,param:null,text:TRIGGERS[v]??null};
const num=v=>{if(v===undefined||v==='')return null;const n=Number(v);return Number.isFinite(n)?n:null};
export function splitReport(text){
 if(typeof text!=='string'||text.length>4*1024*1024)throw Error('Savaş raporu boyutu');
 return text.split('#').filter(Boolean).map((part,i)=>{const fields=part.split(',').filter(x=>x!==''),head=fields[0]||'';if(!/^[0-9a-z]{2}/i.test(head))throw Error('Olay '+i+' numarası okunamadı');const id=parseInt(head.slice(0,2),36),rest=head.slice(2);return {id,data:[...(rest===''?[]:[rest]),...fields.slice(1)]}});
}
const army=(state,pos)=>state.armies[pos]??={position:pos,kind:pos===0||pos===7?'komutan':'birlik',side:pos<=3?'saldıran':'savunan',attributes:{},damageRange:null,modifiers:[],effects:{},type:null,level:null,soldiers:null,singleHp:null,skills:{},remaining:null,wounded:null,allWounded:null,normalKill:null,skillKill:null,skillCount:null,recovered:null,damage:null,experience:null,levelUpTo:null};
const SILENT=new Set([1,2,3,4,7,8,13,16,17,117,118,120,122,123,124,126,127,128,129,130,131,132,133,134,136,144,145,146,147,148,149,150,151,152,154,155,156,301,304,305,306,309]);
// Nitelik, yüzde değiştirici ve durum etkilerini birlik üzerinde izler. Bir etkinin sönmesi yalnız kaynak ve yetenekle bildirildiğinden, aynı
// yeteneğin birden çok değiştiricisi varsa hangisinin söndüğü bilinmez; o zaman hepsi "certain:false" olur, silinmez.
const snap=a=>a&&{soldiers:a.now??a.soldiers,attributes:{...a.attributes},damageRange:a.damageRange,modifiers:a.modifiers.map(m=>({...m}))},context=(state,s,t)=>({attacker:snap(state.armies[s]),target:snap(state.armies[t])});
function track(state,e,n){
 const id=e.id,of=p=>army(state,p),m=MODIFIERS[id];
 if(m){const sig=signatureOf[id],letter=sig[3],entry={what:m.what,scope:SCOPE[letter]??null,scopeId:letter==='E'?effectRef(n[3]):SCOPE[letter]?n[3]:null,percent:m.sign*n[4],source:n[0],skill:n[1],round:e.round,certain:true};const list=of(n[2]).modifiers,old=list.findIndex(x=>x.source===entry.source&&x.skill===entry.skill&&x.what===entry.what&&x.scope===entry.scope&&JSON.stringify(x.scopeId)===JSON.stringify(entry.scopeId));if(old>=0)list.splice(old,1);list.push(entry);Object.assign(e,{kind:'değiştirici',target:n[2],...entry});return}
 if(id===37||id===38||id===41||id===42){const percent=id===38||id===42,sign=id<40?1:-1;of(n[2]).attributes[n[3]]=n[5];Object.assign(e,{kind:'nitelik',source:n[0],skill:n[1],target:n[2],attribute:n[3],change:sign*n[4],percent,value:n[5]});return}
 if([39,40,43,44].includes(id)){of(n[2]).damageRange=[n[5],n[6]];Object.assign(e,{kind:'hasar aralığı',source:n[0],skill:n[1],target:n[2],before:[n[3],n[4]],after:[n[5],n[6]]});return}
 if(id===29){Object.assign(e,{kind:'nitelik yok sayma',source:n[0],skill:n[1],target:n[2],percent:n[3],attribute:n[4]});return}
 const status=(p,ref,state)=>{if(!ref)return;const a=of(p).effects;a[ref.id]={state,param:ref.param,round:e.round};Object.assign(e,{kind:'durum',target:p,effect:ref,state})};
 if(id===67||id===84)return status(n[2],effectRef(n[3]),'etkin');if(id===71||id===75)return status(n[2],effectRef(n[3]),'kaldırıldı');
 if([32,33,186].includes(id))return status(n[0],effectRef(n[1]),'yenilendi');if(id===34||id===187)return status(n[0],effectRef(n[1]),'üst sınırda');if(id===35)return status(n[0],effectRef(n[1]),'azaldı');if(id===36)return status(n[0],effectRef(n[1]),'bitti');
 if(id===90||id===91){const own=of(n[0]).modifiers,hit=own.filter(x=>x.source===n[1]&&x.skill===n[2]);if(hit.length===1||id===91)of(n[0]).modifiers=own.filter(x=>!hit.includes(x));else for(const x of hit)x.certain=false;Object.assign(e,{kind:'söndü',target:n[0],source:n[1],skill:n[2],removed:hit.length===1||id===91?hit.length:0});if(id===90&&effectRef(n[3]))of(n[0]).effects[effectRef(n[3]).id]={state:'bitti',param:effectRef(n[3]).param,round:e.round}}
}
// 500 ve üstü olaylar istemcide de atlanır.
export function parseReport(text){
 const state={armies:{},rewards:{},events:[],rounds:0,outcome:null,boss:{before:null,after:null},cityDamage:null,territory:null,unknown:[]};let round=0,actor=null,phase='hazırlık';
 for(const {id,data:d} of splitReport(text)){
  if(id>=500)continue;const n=d.map(num),a=()=>{const p=n[0];if(!Number.isInteger(p)||p<0||p>7)throw Error('Olay '+id+': birlik konumu');return army(state,p)};
  switch(id){
   case 14:a().type=n[1];continue;
   case 206:{const x=a();for(let i=1;i+2<d.length;i+=3)x.skills[n[i]]={level:n[i+1],cooldown:n[i+2]};continue}
   case 205:a().level=n[1];continue;
   case 415:a().soldiers=n[1];continue;
   case 416:a().singleHp=n[1];continue;
   case 224:Object.assign(a(),{remaining:n[1],wounded:n[2]});continue;
   case 241:a().allWounded=n[1];continue;
   case 245:Object.assign(a(),{normalKill:n[1],skillKill:n[2],skillCount:n[3],recovered:n[4],damage:n[5]});continue;
   case 284:a().experience=n[1];continue;
   case 225:a().levelUpTo=n[1];continue;
   case 285:for(let i=0;i+1<d.length;i+=2)state.rewards[n[i]]=n[i+1];continue;
   case 307:state.boss.before=n[0];continue;
   case 308:state.boss.after=n[0];continue;
   case 135:state.cityDamage=n[0];break;
   case 4:phase='ön tur';break;
   case 8:phase='asıl savaş';break;
   case 9:round=n[0];state.rounds=Math.max(state.rounds,round);break;
   case 5:case 10:actor=n[0];break;
   case 13:phase='sonuç';break;
   case 137:case 138:case 139:state.territory='arazi alındı';break;
   case 140:state.territory='kale yıkıldı';break;
   case 157:state.territory='şehir yıkıldı';break;
  }
  if(OUTCOMES[id])state.outcome={id,text:OUTCOMES[id]};
  const e={id,round,phase,actor,data:d};
  // Alan sıraları istemcinin {H1}{S2}{H3}{D4}… şablonlarından.
  if(id===45)Object.assign(e,{kind:'hasar',source:n[0],skill:n[1],target:n[2],amount:n[3],effect:n[4],lost:n[5],remaining:n[6],context:context(state,n[0],n[2])});
  else if(id===112||id===113)Object.assign(e,{kind:'hasar',source:null,skill:null,target:n[0],amount:n[1],effect:n[2],lost:n[3],remaining:n[4],context:context(state,actor,n[0])});
  else if(id===46)Object.assign(e,{kind:'iyileşme',source:n[0],skill:n[1],target:n[2],amount:n[3],gained:n[4],remaining:n[5]});
  else if(id===21||id===22||id===23)Object.assign(e,{kind:'yetenek',source:n[0],skill:n[1]});
  else if(id===110||id===111)Object.assign(e,{kind:id===110?'normal saldırı':'karşı saldırı',source:n[0]});
  else if(id===114)Object.assign(e,{kind:'saf dışı',target:n[0]});
  else if(id===24)Object.assign(e,{kind:'tetikleme',owner:n[0],source:n[1],skill:n[2]});
  else if(id===25||id===26)Object.assign(e,{kind:'koşullu etki',target:n[0],effect:effectRef(n[1]),when:conditionRef(n[2])});
  else track(state,e,n);
  if((e.kind==='hasar'||e.kind==='iyileşme')&&e.remaining!==null&&state.armies[e.target])state.armies[e.target].now=e.remaining;
  if(signatureOf[id]===undefined&&!SILENT.has(id))state.unknown.push({id,data:d});
  state.events.push(e);if(id===6||id===11)actor=null;
 }
 return state;
}
// Raporun kendi içindeki sayıları denetler; formül ölçümünden önce geçmelidir.
export function auditReport(report){
 const now=Object.fromEntries(Object.values(report.armies).filter(a=>a.soldiers!==null).map(a=>[a.position,a.soldiers])),errors=[];let checked=0;
 report.events.forEach((e,i)=>{if(e.kind!=='hasar'&&e.kind!=='iyileşme'||now[e.target]===undefined||e.remaining===null)return;const expected=now[e.target]+(e.kind==='hasar'?-e.lost:e.gained);checked++;if(expected!==e.remaining)errors.push({event:i,target:e.target,expected,reported:e.remaining});now[e.target]=e.remaining});
 for(const a of Object.values(report.armies))if(a.remaining!==null&&now[a.position]!==undefined&&now[a.position]!==a.remaining)errors.push({target:a.position,expected:now[a.position],reported:a.remaining,final:true});
 return {checked,errors};
}
// Ölçüm satırları: her hasar olayı için bilinen girdiler. "kayıp = hasar / tek asker canı" yalnız SINANACAK varsayımdır; oran raporlanır, uygulanmaz.
export function damageSamples(report){return report.events.filter(e=>e.kind==='hasar').map(e=>{const a=e.source===null?report.armies[e.actor]:report.armies[e.source],t=report.armies[e.target];return {round:e.round,skill:e.skill,effect:e.effect,amount:e.amount,lost:e.lost,remainingAfter:e.remaining,attackerType:a?.type??null,attackerLevel:a?.level??null,targetType:t?.type??null,targetLevel:t?.level??null,targetSingleHp:t?.singleHp??null,context:e.context,lossPerDamage:t?.singleHp&&e.amount?e.lost*t.singleHp/e.amount:null}})}
// Olay akışından gözlenen tetiklenme sırası: tur → birlik → olaylar.
export function actionOrder(report){const out=[];for(const e of report.events){if(e.id===10||e.id===5)out.push({phase:e.phase,round:e.round,unit:e.actor,events:[]});else if(e.actor!==null&&out.length&&e.kind)out.at(-1).events.push(e.kind+(e.skill?':'+e.skill:''))}return out}
// Oyundaki cümleyi kurar. tables: {normal:{id:[saldıran, savunan]}, continuous:{id:[cümle]}, name:(harf,değer)=>ad} — metinler Vault'tan gelir.
// Kaynak: ReportParser.normalAction / continuousAction: 45, 46, 112 ve 113 kayıpsızsa ve oynatma "sürekli" kipteyse kısa cümle kullanılır.
export function renderReport(text,tables,{attacking=true}={}){
 const out=[];let continuous=false,detail=false;const LOSS={45:5,46:4,112:3,113:3};
 const fill=(word,data)=>{let ok=true;const line=word.replace(/<[^>]*>/g,'').replace(/\{([A-Za-z])(\d?)\}/g,(_,k,i)=>{if(!ok)return '';const v=i?data[i-1]:null;if(i&&v===undefined){ok=false;return ''}if(k==='D')return Number(v).toLocaleString('tr-TR');
   if(k==='E'||k==='e'||k==='X'){const r=k==='X'?conditionRef(num(v)):effectRef(num(v));if(!r){if(k==='e')return 'tüm hasar';ok=false;return ''}const name=tables.name(k,r.id);if(name==null){ok=false;return ''}return r.param===null?name:name.replace(/\{([A-Za-z])\d?\}/,(_,q)=>q==='D'?r.param:q==='e'&&r.param===0?'tüm hasar':tables.name(q,r.param)??'?')}
   const name=tables.name(k,num(v));if(name==null){ok=false;return ''}return name});return ok?line:null};
 for(const {id,data} of splitReport(text)){
  if(id>=500)continue;if(id===144||id===145)continuous=true;else if(id===146||id===147)continuous=false;else if(id===150)detail=true;else if(id===151)detail=false;
  const row=tables.normal[id];if(!row||tables.hidden?.has(id))continue;const short=tables.continuous[id]&&(id in LOSS?!num(data[LOSS[id]]):continuous&&!detail),word=short?tables.continuous[id][0]:!attacking&&row[1]?row[1]:row[0];if(!word)continue;const line=fill(word,data);if(line!==null)out.push({id,text:(continuous&&!(short?detail:false)?'    ':'')+line});
 }
 return out;
}
