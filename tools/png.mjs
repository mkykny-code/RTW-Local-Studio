// En küçük PNG okuyucu: 8 bit RGB/RGBA, taramasız. Yalnız denetim aracı içindir.
import {inflateSync} from 'node:zlib';
export function decodePng(b){
 let p=8,w,h,type;const idat=[];while(p<b.length){const n=b.readUInt32BE(p),t=b.toString('latin1',p+4,p+8),d=b.subarray(p+8,p+8+n);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);type=d[9];if(d[8]!==8||![2,6].includes(type)||d[12])throw Error('PNG biçimi')}else if(t==='IDAT')idat.push(d);p+=12+n}
 const c=type===6?4:3,s=w*c,raw=inflateSync(Buffer.concat(idat)),o=Buffer.alloc(s*h),data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++){const f=raw[y*(s+1)];for(let x=0;x<s;x++){const v=raw[y*(s+1)+1+x],a=x>=c?o[y*s+x-c]:0,u=y?o[(y-1)*s+x]:0,q=x>=c&&y?o[(y-1)*s+x-c]:0;let r=0;if(f===1)r=a;else if(f===2)r=u;else if(f===3)r=(a+u)>>1;else if(f===4){const e=a+u-q,A=Math.abs(e-a),B=Math.abs(e-u),C=Math.abs(e-q);r=A<=B&&A<=C?a:B<=C?u:q}o[y*s+x]=v+r}}
 for(let i=0;i<w*h;i++)for(let k=0;k<4;k++)data[i*4+k]=k<c?o[i*c+k]:255;return {width:w,height:h,data};
}
