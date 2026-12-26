export function createMapLoading(section,label,bar){
 const reset=()=>{section.hidden=true;bar.hidden=false;bar.value=0;bar.removeAttribute('aria-valuetext');label.textContent=''};
 const update=(stage,message)=>{
  if(!Number.isInteger(stage)||stage<0||stage>5)throw Error('3D yükleme aşaması');
  section.hidden=false;bar.hidden=false;bar.value=stage*20;
  bar.setAttribute('aria-valuetext',bar.value+'% '+message);
  label.textContent='3D harita '+(stage===5?'hazır':'yükleniyor')+' • %'+bar.value+' • '+message;
 };
 const fail=error=>{section.hidden=false;label.textContent='3D harita yüklenemedi: '+(error?.message||String(error));bar.removeAttribute('value');bar.removeAttribute('aria-valuetext');bar.hidden=true};
 return {reset,update,fail};
}
