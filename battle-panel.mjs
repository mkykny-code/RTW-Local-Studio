import {resolveBattle,CLASSES} from './battle-prototype.mjs?v=1';
export function openBattlePanel(host){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n},section=el('section'),result=el('pre'),inputs={};
 section.append(el('h3','Deneysel savaş simülatörü'),el('p','Orijinal RTW savaş kuralları değildir. Bu hesaplama mevcut şehir ve orduların kayıtlarını değiştirmez.'));
 const names={infantry:'Piyade',ranged:'Okçu',cavalry:'Süvari'};
 for(const side of ['attacker','defender']){const group=el('fieldset');group.append(el('legend',side==='attacker'?'Saldıran':'Savunan'));inputs[side]={};for(const k of CLASSES){const label=el('label',names[k]+' '),input=el('input');input.type='number';input.min='0';input.max='100000';input.step='1';input.value='100';label.append(input);group.append(label);inputs[side][k]=input}section.append(group)}
 const label=el('label','Savunma seviyesi '),fort=el('input');fort.type='number';fort.min='0';fort.max='10';fort.step='1';fort.value='0';label.append(fort);
 const run=el('button','Savaşı hesapla');section.append(label,run,result);result.style.whiteSpace='pre-wrap';
 const read=side=>Object.fromEntries(CLASSES.map(k=>[k,inputs[side][k].value===''?NaN:Number(inputs[side][k].value)]));
 run.onclick=()=>{try{const r=resolveBattle(read('attacker'),read('defender'),fort.value===''?NaN:Number(fort.value));const winner={attacker:'Saldıran',defender:'Savunan',draw:'Berabere'}[r.winner];result.textContent='Sonuç: '+winner+'\nGüç: '+r.attackerPower.toFixed(2)+' / '+r.defenderPower.toFixed(2)+'\n'+CLASSES.map(k=>names[k]+': saldıran kayıp '+r.attackerLosses[k]+', kalan '+r.attackerRemaining[k]+' | savunan kayıp '+r.defenderLosses[k]+', kalan '+r.defenderRemaining[k]).join('\n')}catch(e){result.textContent=e.message}};
 host.replaceChildren(section);run.click();return {dispose(){section.remove()}};
}
