// Orijinal savaş raporu okuyucusu. Hasarı sunucu hesaplar; istemci yalnız bu kaydı oynatır, bu yüzden burada hasar formülü YOKTUR.
// Kaynak: report/report_parser.py (ReportParser.report_detail_split ve registerAction kayıtları), report/report_detail_ui.py.
// Biçim: olaylar '#', alanlar ',' ile ayrılır. İlk alanın ilk iki karakteri 36 tabanında olay numarası, kalanı 1. alandır.
// Cümle metinleri oyun içeriğidir; depoda değil, Vault'taki tb_cfg_client_report_* tablolarındadır.
export const PHASES=Object.freeze({1:'savaş başlar',2:'hazırlık başlar',3:'hazırlık biter',4:'ön tur başlar',5:'ön tur: birlik başlar',6:'ön tur: birlik biter',7:'ön tur biter',8:'asıl savaş başlar',9:'tur başlar',10:'birlik eylemi başlar',11:'birlik eylemi biter',12:'tur biter',13:'savaş biter'});
// Raporun adlandırdığı etki tetikleme anları (tb_cfg_client_report_condition_effect_keyword).
export const TRIGGERS=Object.freeze({7:'her tur başında',9:'her eylemden önce',13:'yetenekten önce',14:'yetenekten sonra',17:'saldırı yaparken',18:'saldırıya uğrarken',19:'etki vermeden önce',20:'etki almadan önce',21:'etki verdikten sonra',22:'etki aldıktan sonra'});
export const OUTCOMES=Object.freeze({117:'saldıran kazandı',118:'berabere, savaş sürer',120:'berabere, saldıran döner',122:'savunan kazandı',123:'iki taraf da yok oldu',124:'karşı tarafta komutan yok'});
const num=v=>{if(v===undefined||v==='')return null;const n=Number(v);return Number.isFinite(n)?n:null};
export function splitReport(text){
 if(typeof text!=='string'||text.length>4*1024*1024)throw Error('Savaş raporu boyutu');
 return text.split('#').filter(Boolean).map((part,i)=>{const fields=part.split(',').filter(x=>x!==''),head=fields[0]||'';if(!/^[0-9a-z]{2}/i.test(head))throw Error('Olay '+i+' numarası okunamadı');const id=parseInt(head.slice(0,2),36),rest=head.slice(2);return {id,data:[...(rest===''?[]:[rest]),...fields.slice(1)]}});
}
const army=(state,pos)=>state.armies[pos]??={position:pos,side:pos<=3?'saldıran':'savunan',type:null,level:null,soldiers:null,singleHp:null,skills:{},remaining:null,wounded:null,allWounded:null,normalKill:null,skillKill:null,skillCount:null,recovered:null,damage:null,experience:null,levelUpTo:null};
// 500 ve üstü olaylar istemcide de atlanır.
export function parseReport(text){
 const state={armies:{},rewards:{},events:[],rounds:0,outcome:null,boss:{before:null,after:null},cityDamage:null,unknown:[]};let round=0,actor=null,phase='hazırlık';
 for(const {id,data:d} of splitReport(text)){
  if(id>=500)continue;const n=d.map(num),a=()=>{const p=n[0];if(!Number.isInteger(p)||p<1||p>7)throw Error('Olay '+id+': birlik konumu');return army(state,p)};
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
  }
  if(OUTCOMES[id])state.outcome={id,text:OUTCOMES[id]};
  const e={id,round,phase,actor,data:d};
  // Alan sıraları istemcinin {H1}{S2}{H3}{D4}… şablonlarından.
  if(id===45)Object.assign(e,{kind:'hasar',source:n[0],skill:n[1],target:n[2],amount:n[3],effect:n[4],lost:n[5],remaining:n[6]});
  else if(id===112||id===113)Object.assign(e,{kind:'hasar',source:null,skill:null,target:n[0],amount:n[1],effect:n[2],lost:n[3],remaining:n[4]});
  else if(id===46)Object.assign(e,{kind:'iyileşme',source:n[0],skill:n[1],target:n[2],amount:n[3],gained:n[4],remaining:n[5]});
  else if(id===21||id===22||id===23)Object.assign(e,{kind:'yetenek',source:n[0],skill:n[1]});
  else if(id===110||id===111)Object.assign(e,{kind:id===110?'normal saldırı':'karşı saldırı',source:n[0]});
  else if(id===114)Object.assign(e,{kind:'saf dışı',target:n[0]});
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
export function damageSamples(report){return report.events.filter(e=>e.kind==='hasar').map(e=>{const a=e.source===null?report.armies[e.actor]:report.armies[e.source],t=report.armies[e.target];return {round:e.round,skill:e.skill,effect:e.effect,amount:e.amount,lost:e.lost,remainingAfter:e.remaining,attackerType:a?.type??null,attackerLevel:a?.level??null,targetType:t?.type??null,targetLevel:t?.level??null,targetSingleHp:t?.singleHp??null,lossPerDamage:t?.singleHp&&e.amount?e.lost*t.singleHp/e.amount:null}})}
// Olay akışından gözlenen tetiklenme sırası: tur → birlik → olaylar.
export function actionOrder(report){const out=[];for(const e of report.events){if(e.id===10||e.id===5)out.push({phase:e.phase,round:e.round,unit:e.actor,events:[]});else if(e.actor!==null&&out.length&&e.kind)out.at(-1).events.push(e.kind+(e.skill?':'+e.skill:''))}return out}
