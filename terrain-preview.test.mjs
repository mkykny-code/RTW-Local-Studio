import test from 'node:test';
import assert from 'node:assert/strict';
import {candidates,sourceBlob} from './terrain-candidate-index.mjs';
import {planTerrainPreview} from './terrain-preview.mjs';
const region=(base=2019100)=>({status:'static-candidate',cells:Array.from({length:529},(_,i)=>({x:1452+Math.floor(i/23),y:1077+i%23,base,type:1}))});
test('pinned original catalog includes 496 unique candidates',()=>{assert.equal(candidates.length,496);assert.equal(new Set(candidates.map(r=>r.id)).size,496);assert.match(sourceBlob,/^[a-f0-9]{40}$/);for(const r of candidates){assert.match(r.sha256,/^[a-f0-9]{64}$/);assert.equal(r.path,'catalog/resland-rgba/'+r.category+'-'+r.hash+'.png')}});
test('static preview selects smallest candidate ID consistently',()=>{const p=planTerrainPreview(region());assert.equal(p.chosen.length,1);assert.equal(p.chosen[0].id,2019101);assert.equal(p.minX,1452);assert.equal(p.minY,1077);assert.equal(planTerrainPreview(region()).chosen[0].hash,p.chosen[0].hash)});
test('unknown IDs stay unmatched; malformed region is rejected',()=>{assert.equal(planTerrainPreview(region(999)).chosen.length,0);const r=region();r.cells[1]=r.cells[0];assert.equal(planTerrainPreview(r),null)});
test('texture budget is bounded',()=>{const r=region();const bases=[...new Set(candidates.map(c=>Math.floor(c.id/100)*100))];r.cells.forEach((c,i)=>c.base=bases[i%bases.length]);assert.equal(planTerrainPreview(r).chosen.length,8);assert.equal(planTerrainPreview(r,13),null)});

import {terrainCanvasPosition} from './terrain-preview.mjs';
test('canvas corners preserve world X and Z orientation',()=>{const p=planTerrainPreview(region());assert.deepEqual(terrainCanvasPosition({x:1452,y:1077},p),[0,0]);assert.deepEqual(terrainCanvasPosition({x:1474,y:1077},p),[1408,0]);assert.deepEqual(terrainCanvasPosition({x:1452,y:1099},p),[0,1408])});
