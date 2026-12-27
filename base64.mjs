// GitHub'ın satır sonlu base64 metnini bayta çevirir. Tarayıcının kendi çözücüsü varsa onu kullanır; ikisi de aynı baytı verir, bozuk metinde hata atar.
export const slowBytes=text=>{const s=atob(text.replace(/\s/g,'')),b=new Uint8Array(s.length);for(let i=0;i<b.length;i++)b[i]=s.charCodeAt(i);return b};
export const fromBase64=typeof Uint8Array.fromBase64==='function'?text=>Uint8Array.fromBase64(text):slowBytes;
