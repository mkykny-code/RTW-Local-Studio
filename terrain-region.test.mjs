import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTerrainRegion as build} from './terrain-region.mjs';
const raw=new Uint8Array([22,0,31,0,12,0,127,17,11,0,127,16,44,0,127,1,127,0]);
const land=new Uint8Array([1,3,2,1,4,5,2,3,0]);
test('regional coordinates and families',()=>{const r=build(raw,land,2,2,3,1);assert.equal(r.cells.length,9);assert.equal(r.cells[0].base,2012200);assert.equal(r.cells[1].base,2033100);assert.equal(r.status,'static-candidate')});
test('special and invalid cells remain unresolved',()=>{const r=build(raw,land,2,2,3,1);for(const i of [2,3,4,5,8])assert.equal(r.cells[i].base,null)});
test('redirect retains destination landscape family',()=>{const r=build(raw,land,2,2,3,1);assert.equal(r.cells[7].rid,44);assert.equal(r.cells[7].base,2034400)});
test('bounds and malformed landscape rejected',()=>{assert.equal(build(raw,land,1,1,3,1),null);assert.equal(build(raw,new Uint8Array(2),2,2,3,1),null)});

test('malformed resource raster cannot produce a plausible region',()=>{assert.equal(build(raw.subarray(0,17),land,2,2,3,1),null);assert.equal(build(null,land,2,2,3,1),null);assert.equal(build(raw,land,2,2,3.5,1),null)});
