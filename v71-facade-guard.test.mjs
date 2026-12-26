import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRegionalFacade} from './regional-facade.mjs';
const placement={x:10,y:10,wid:1,facade:55004,meshHash:'35156c01'};
const model={facade:55004,meshHash:'35156c01'};
test('unique matching model is selected',()=>assert.equal(selectRegionalFacade({placements:[placement],models:[model]},[9,9]).model,model));
test('duplicate matching models rejected',()=>assert.throws(()=>selectRegionalFacade({placements:[placement],models:[model,{...model}]},[9,9]),/belirsiz/));
test('missing model rejected',()=>assert.throws(()=>selectRegionalFacade({placements:[placement],models:[]},[9,9]),/eksik/));
test('outside region returns null',()=>assert.equal(selectRegionalFacade({placements:[placement],models:[model]},[100,100]),null));

test('duplicate material primitive rejected',async()=>{
 const {loadRegionalFacade}=await import('./regional-facade.mjs');
 const {createHash}=await import('node:crypto');
 const bytes=Buffer.from('fixture'),sha256=createHash('sha256').update(bytes).digest('hex');
 const uv={path:'catalog/uv-preview/35156c01.glb',sha256};
 const texture={facade:55004,hash:'12345678',width:1,height:1,path:'catalog/rgba-preview/12345678.png',sha256};
 const slot={primitive:0,singleTextureCandidate:true,textureHash:texture.hash,texture};
 const index={placements:[placement],models:[{...model,uv,slots:[slot,{...slot}]}]};
 const request=async path=>({ok:true,json:async()=>path.endsWith('regional-facade-index.json')?index:{encoding:'base64',content:bytes.toString('base64')}});
 await assert.rejects(loadRegionalFacade(request,[9,9]),/Tekrarlanan kale yüzeyi/);
});
