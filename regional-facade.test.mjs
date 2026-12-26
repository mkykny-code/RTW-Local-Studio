import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRegionalFacade} from './regional-facade.mjs';
test('one-based city coordinates match zero-based raster origin and nearest city wins',()=>{const model={facade:55004,meshHash:'abc'},index={models:[model],placements:[{x:110,y:110,wid:1,facade:55004,meshHash:'abc'},{x:101,y:101,wid:2,facade:55004,meshHash:'abc'},{x:113,y:101,wid:3,facade:55004,meshHash:'abc'}]};const r=selectRegionalFacade(index,[100,100]);assert.equal(r.placement.wid,2);assert.equal(r.count,2);assert.equal(r.model,model);assert.equal(selectRegionalFacade(index,[500,500]),null)});
