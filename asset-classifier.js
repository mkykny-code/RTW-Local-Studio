// Candidate categories are not verified decoded models.
export function classifyDiscovery(r){
  if(!r.source?.startsWith('GitHub: ')||!r.hash||(!r.header&&!r.error))return r;
  if(r.geometry==='positions-indices-only'&&r.glbSha256||r.audioFormat&&r.classification==='container-header-validated')return r;
  const h=String(r.header||'').toLowerCase(),src=r.source.toLowerCase(),hints=Array.isArray(r.mapHints)?r.mapHints:[];
  let category='Bilinmeyenler',kind='Bilinmeyen',classification='unresolved-signature',evidence=h.slice(0,8);
  if(r.error){kind='Çözümleme hatası';classification='decode-error';evidence=String(r.error)}
  else if(['PNG','KTX','DDS','ASTC'].includes(r.type)){category='Kaplamalar';kind=r.type;classification='payload-signature'}
  else if(h.startsWith('3480c8bb')){category=/model_hero_/.test(src)?'Komutanlar':/model_unit_/.test(src)?'Askerler':'Modeller';kind='3B geometri adayı';classification='signature-candidate';evidence+='; '+src+' (rol adayı)'}
  else if(h.startsWith('52474953')||h.startsWith('4e54524b')||h.startsWith('c159410d')&&h.includes('416e696d506172616d'.toLowerCase())){category='Animasyonlar';kind=h.startsWith('52474953')?'İskelet adayı':h.startsWith('4e54524b')?'Hareket izi adayı':'AnimParam adayı';classification='signature-candidate'}
  else if(h.startsWith('0b000000')&&hints.some(x=>/terrain_fancy/i.test(x))&&hints.some(x=>/world3d[\\/]+landscape/i.test(x))){category='Harita';kind='Arazi malzeme kaydı adayı';classification='reference-candidate';evidence=hints.slice(0,3).join(' | ')}
  else if(h.startsWith('74657272')&&src.includes('world3d')){category='Harita';kind='terr başlıklı arazi adayı';classification='signature-candidate'}
  else if(h.startsWith('c159410d')){kind='NeoX tanım adayı';classification='signature-candidate'}
  else if(src.endsWith('script.npk')){category='Oyun verileri';kind='Script arşivi kaydı (iç tür bilinmiyor)';classification='archive-candidate';evidence='script.npk; '+evidence}
  else if(r.type==='XML'){kind='XML';classification='payload-signature'}
  return {...r,category,kind,classification,evidence};
}
