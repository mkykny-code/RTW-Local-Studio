// 512×256 ASTC 8×8 parçalarını arka planda açar. Yalnız decode-pool.mjs kullanır.
import {decodeAstc} from './astc-decode.mjs';
self.onmessage=({data:{i,data,width,height}})=>{try{const {rgba,errors}=decodeAstc(data,width,height,8,8);self.postMessage({i,rgba,errors},[rgba.buffer])}catch{self.postMessage({i,errors:1})}};
