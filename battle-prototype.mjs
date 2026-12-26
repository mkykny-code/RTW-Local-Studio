// Independent prototype, not original RTW battle rules.
export const CLASSES=Object.freeze(['infantry','ranged','cavalry']);
export function resolveBattle(attacker,defender,fortification=0){
 if(!Number.isInteger(fortification)||fortification<0||fortification>10)throw Error('Savunma seviyesi 0–10');
 const read=a=>{if(!a||!CLASSES.every(k=>Number.isSafeInteger(a[k])&&a[k]>=0&&a[k]<=100000))throw Error('Asker sayısı 0–100000');return Object.fromEntries(CLASSES.map(k=>[k,a[k]]))};
 const a=read(attacker),d=read(defender),total=o=>CLASSES.reduce((s,k)=>s+o[k],0);
 // Experimental cycle: infantry > cavalry > ranged > infantry.
 const prey={infantry:'cavalry',cavalry:'ranged',ranged:'infantry'};
 const power=(o,e)=>CLASSES.reduce((s,k)=>s+o[k]*(1+0.4*e[prey[k]]/Math.max(1,total(e))),0);
 const ap=power(a,d),dp=power(d,a)*(1+fortification*.1);
 const losses=(o,f)=>Object.fromEntries(CLASSES.map(k=>[k,Math.min(o[k],Math.round(o[k]*f))]));
 const al=losses(a,dp===0?0:Math.min(1,dp/Math.max(ap,1)*.65)),dl=losses(d,ap===0?0:Math.min(1,ap/Math.max(dp,1)*.65));
 const remain=(o,l)=>Object.fromEntries(CLASSES.map(k=>[k,o[k]-l[k]]));
 return {status:'experimental',winner:ap===dp?'draw':ap>dp?'attacker':'defender',attackerPower:ap,defenderPower:dp,attackerLosses:al,defenderLosses:dl,attackerRemaining:remain(a,al),defenderRemaining:remain(d,dl)};
}
