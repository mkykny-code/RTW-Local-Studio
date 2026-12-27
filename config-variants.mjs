// Tablo adlarındaki _11 ve _9001 ekleri sezon numarası değil, SUNUCU yapılandırma kimliğidir (cfg_db_id).
// Kaynak: login_cmd.Response.cfg_db_id → LoginData._recordLoginSuccessData → CfgData.changeCfgIndex → getRealCfgName(name, cfg_index).
// İstemci kimliği kendi seçmez; sunucu girişte (ve komutan yaratılırken) gönderir. Giriş öncesi değer 1'dir.
export const VARIANTS=Object.freeze({1:'standart',11:'on fraksiyon',9001:'yalnız Özgür Halklar (Kötüler yapay)'});
// getRealCfgName: tablonun o kimliğe özel kopyası varsa "ad_kimlik", yoksa ortak taban tablo.
export function tableName(name,index,available){if(!Object.hasOwn(VARIANTS,index))throw Error('Bilinmeyen yapılandırma '+index);const own=name+'_'+index;return Number(index)!==1&&available.has(own)?own:name}
// Kimliği tablo içeriğinden bağımsız doğrular: açık fraksiyonlar ve tarafları (0 iyi, 1 kötü).
export function classifyFactions(rows){const open=Object.values(rows).filter(r=>r.open_status===1),evil=open.filter(r=>r.side===1).length,good=open.length-evil;return {good,evil,kind:good&&!evil?9001:good+evil===10?11:1}}
export function diffTables(base,other){const a=Object.keys(base),b=Object.keys(other),fields={};let changed=0;for(const k of a){if(!(k in other))continue;const x=base[k],y=other[k],keys=x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).filter(f=>JSON.stringify(x[f])!==JSON.stringify(y[f])):JSON.stringify(x)===JSON.stringify(y)?[]:['değer'];if(keys.length)changed++;for(const f of keys)fields[f]=(fields[f]||0)+1}return {added:b.filter(k=>!(k in base)).length,removed:a.filter(k=>!(k in other)).length,changed,fields}}
