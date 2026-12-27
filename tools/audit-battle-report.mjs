// Kullanım: node tools/audit-battle-report.mjs <vault> [rapor.txt] [dil]
// Alan sıralarını Vault'taki özgün cümle şablonlarıyla karşılaştırır; ham rapor verilirse okur, iç tutarlılığını denetler ve ölçüm satırlarını yazar.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {signatureOf,parseReport,auditReport,damageSamples,renderReport} from '../battle-report.mjs';
const [root,file,lang='tr']=process.argv.slice(2);if(!root)throw Error('Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),paths=json('catalog/tables/summary.json').tables,load=n=>json(paths.find(t=>t.module.replaceAll('\\','/').endsWith('locale/cfg/'+lang+'/'+n+'.py')).path).rows,list=t=>Object.fromEntries(Object.entries(load(t)).map(([i,r])=>[i,Array.isArray(r)?r:Object.values(r)]));
const normal=list('tb_cfg_client_report_normal_keyword'),continuous=list('tb_cfg_client_report_continuous_keyword'),keys=s=>[...s.matchAll(/\{([A-Za-z])(\d?)\}/g)].map(m=>[m[1],Number(m[2]||1)]);let fields=0;const bad=[];
for(const [set,rows] of [['normal',normal],['sürekli',continuous]])for(const [id,row] of Object.entries(rows))for(const text of row)for(const [k,i] of keys(text)){fields++;if(signatureOf[id]?.[i-1]!==k)bad.push(set+' '+id+': {'+k+i+'} ≠ '+signatureOf[id])}
for(const id of Object.keys(signatureOf))if(!normal[id])bad.push('şablonu yok: '+id);
console.log('olay şablonu',Object.keys(normal).length,'+',Object.keys(continuous).length,'| karşılaştırılan alan',fields,'| uyuşmayan',bad.length);for(const b of bad)console.log(' ',b);
// Her olay, kendi alanlarıyla kurulan yapay veriyle cümleye dönüşebilmeli.
const condition=list('tb_cfg_client_report_condition_effect_keyword'),name=(k,v)=>k==='X'?condition[v]?.[0]??null:k+v,line=Object.keys(signatureOf).map(id=>Number(id).toString(36).padStart(2,'0')+[...signatureOf[id]].map(c=>c==='X'?1900012:1).join(',')).join('#'),lines=renderReport(line,{normal,continuous,name});
console.log('cümleye dönüşen olay',lines.length,'/',Object.keys(signatureOf).length);const broken=lines.filter(l=>/[{}]/.test(l.text));if(broken.length)bad.push(...broken.map(b=>b.id));
if(file){const r=parseReport(readFileSync(file,'utf8').trim()),a=auditReport(r);console.log('rapor: tur',r.rounds,'| sonuç',r.outcome?.text,'| sayı denetimi',a.checked,'hata',a.errors.length,'| tanınmayan olay',r.unknown.length);console.table(damageSamples(r).map(({context,...x})=>x))}
console.log(bad.length?'KALDI':'GEÇTİ');process.exit(bad.length?1:0);
