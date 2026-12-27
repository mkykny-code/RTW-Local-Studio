// Kullanım: node tools/audit-battle-flow.mjs <vault>   (yalnız okur)
// Tablodaki her yeteneği en az bir savaşta çalıştırır; çıkan raporu özgün rapor okuyucusuyla denetler. Kayıplar SINAMA SAYISIDIR, oyunun hasarı değildir.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runBattle,seeded} from '../battle-flow.mjs';
import {parseReport,auditReport} from '../battle-report.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),list=json('catalog/tables/summary.json').tables,T=n=>json(list.find(t=>t.module.endsWith('db_data/cfg/tb_cfg_'+n+'.py')).path).rows;
const tables={skill:T('skill'),skill_detail:T('skill_detail')},troops=Object.values(T('troop')),skills=Object.values(tables.skill).filter(s=>Object.values(tables.skill_detail).some(d=>Math.floor(d.detail_id/100)===s.skill_id)),bad=[],open=new Map(),seen=new Map();let battles=0,events=0,checks=0,tied=0;
const melee=troops.filter(t=>t.attack_type===1),ranged=troops.filter(t=>t.attack_type===2),side=(k,extra)=>({commander:{id:100001+k,level:50,attackType:1+k%2,attributes:{3:200,4:180,7:150+k%7}},troops:[melee[k%melee.length],melee[(k*7+3)%melee.length],ranged[k%ranged.length]].map(troop=>({troop,soldiers:1000})),skills:[...[1,2,3].flatMap(owner=>{const t=[melee[k%melee.length],melee[(k*7+3)%melee.length],ranged[k%ranged.length]][owner-1];return t.troop_skill.filter(s=>tables.skill[s]).map(skill=>({owner,skill,level:Math.min(5,tables.skill[skill].max_level)}))}),...extra]});
const resolve=({kind,target})=>({amount:100,lost:kind==='iyileşme'?5:Math.min(60,target.soldiers)});
skills.forEach((s,k)=>{const owner=s.skill_type===6?1:0,run=()=>runBattle({attacker:side(k,s.skill_type===0?[]:[{owner,skill:s.skill_id,level:s.max_level}]),defender:side(k+11,[]),tables,random:seeded(k+1),resolve,land:1});
 let r;try{r=run()}catch(e){bad.push(s.skill_id+' '+e.message);return}battles++;events+=r.events.length;tied+=r.ties.length?1:0;for(const [n,c] of Object.entries(r.unsupported))open.set(n,(open.get(n)||0)+c);for(const e of r.events)seen.set(e.id,(seen.get(e.id)||0)+1);
 const p=parseReport(r.text),a=auditReport(p);checks+=a.checked;if(p.issues.length||p.unknown.length)bad.push(s.skill_id+' rapor '+JSON.stringify((p.issues[0]??p.unknown[0])));if(a.errors.length)bad.push(s.skill_id+' sayı');if(run().text!==r.text)bad.push(s.skill_id+' belirlenimci değil');if(r.rounds>10||!r.outcome)bad.push(s.skill_id+' sonuç');
 // Ölü birlik eyleme başlayamaz; sersemleyen saldıramaz.
 const dead=new Set();let actor=null,stunned=false;for(const e of r.events){if(e.id===114)dead.add(e.data[0]);if(e.id===10){actor=e.data[0];stunned=false;if(dead.has(actor))bad.push(s.skill_id+' ölü eylem')}if(e.id===95)stunned=true;if(stunned&&(e.id===110||e.id===21)&&e.data[0]===actor)bad.push(s.skill_id+' sersem eylem')}});
console.log(battles+'/'+skills.length+' yetenek, '+events+' olay, '+checks+' sayı denetimi, '+seen.size+' olay türü; hız eşitliği görülen savaş '+tied);
if(open.size)console.log('desteklenmeyen:',[...open].map(([k,n])=>k+' ×'+n).join('; '));
console.log(bad.length?'KALDI '+bad.length+': '+[...new Set(bad)].slice(0,8).join(' | '):'GEÇTİ');process.exit(bad.length?1:0);
