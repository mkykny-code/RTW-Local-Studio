import test from 'node:test';
import assert from 'node:assert/strict';
import {cityPlacement,citySize} from './city-placement.mjs';
test('size comes from the facade digits',()=>{assert.deepEqual(citySize(55003),{width:5,height:5});assert.deepEqual(citySize(34054),{width:3,height:4});assert.deepEqual(citySize(99021),{width:9,height:9});assert.throws(()=>citySize(1003))});
test('odd cities are centred on their coordinate; even ones follow the client rounding',()=>{const m=cityPlacement(1463,1088,55003);assert.deepEqual([m.left,m.bottom,m.col,m.row],[1461,1086,1462,1087]);const g=cityPlacement(409,837,44052);assert.deepEqual([g.left,g.bottom,g.col,g.row],[408,836,408.5,836.5])});
test('Mount Doom covers 9x9 cells and Rivendell keeps its landscape offset',()=>{const d=cityPlacement(1535,1224,99021);assert.deepEqual(d.landscape,{left:1531,bottom:1220,width:9,height:9});assert.deepEqual([d.col,d.row],[1534,1223]);const r=cityPlacement(100,100,35008);assert.deepEqual(r.landscape,{left:98,bottom:98,width:5,height:5});assert.equal(r.col,99);assert.equal(r.scale,1/320)});
