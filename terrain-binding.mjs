// Only explicit evidence may establish a terrain binding.
export function resolveTerrainBinding(id, records) {
  if (!Number.isSafeInteger(id) || id < 0 || !Array.isArray(records)) return null;
  const matches = records.filter(r => r && r.id === id && r.status === 'verified-runtime');
  if (matches.length !== 1) return null;
  const r = matches[0];
  if (!['resland','resland_xuedi','resland_huoshan'].includes(r.category) ||
      !/^[a-f0-9]{8}$/.test(r.hash || '') ||
      !/^[a-f0-9]{64}$/.test(r.sha256 || '') ||
      r.path !== 'catalog/resland-rgba/'+r.category+'-'+r.hash+'.png' ||
      r.width !== 512 || r.height !== 256) return null;
  return r;
}
