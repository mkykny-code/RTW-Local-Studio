// Count submitted frames only. No render loop is kept alive for measurement.
export function frameMeter() {
  let start, last, count;
  return now => {
    if (!Number.isFinite(now)) return null;
    if (last === undefined || now <= last || now - last > 250) {
      start = last = now;
      count = 0;
      return null;
    }
    last = now;
    count++;
    const elapsed = now - start;
    if (elapsed < 500) return undefined;
    const sample = {fps: count * 1000 / elapsed, ms: elapsed / count};
    start = now;
    count = 0;
    return sample;
  };
}

// Demand-rendered scenes may sit idle. Require sustained samples before reallocating.
export function resolutionPolicy(initial,ceiling,compact=globalThis.matchMedia?.("(max-width: 600px)")?.matches===true){
 let ratio=Math.min(initial,ceiling),low=0,high=0;
 return fps=>{
  if(!Number.isFinite(fps)||fps<=0){low=high=0;return ratio}
  low=fps<(compact?29:27)?low+1:0;
  high=fps>=53?high+1:0;
  if(low>=(compact?2:3)||high>=6){
   ratio=Math.min(ceiling,Math.max(compact ? .625 : .75,ratio+(low?-.25:.25)));
   low=high=0;
  }
  return ratio;
 };
}
