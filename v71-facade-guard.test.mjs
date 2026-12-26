import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRegionalFacade} from './regional-facade.mjs';
const placement={x:10,y:10,wid:1,facade:55004,meshHash:'35156c01'};
const model={facade:55004,meshHash:'35156c01'};
test('unique matching model is selected',()=>assert.equal(selectRegionalFacade({placements:[placement],models:[model]},[9,9]).model,model));
test('duplicate matching models rejected',()=>assert.throws(()=>selectRegionalFacade({placements:[placement],models:[model,{...model}]},[9,9]),/belirsiz/));
test('missing model rejected',()=>assert.throws(()=>selectRegionalFacade({placements:[placement],models:[]},[9,9]),/eksik/));
test('outside region returns null',()=>assert.equal(selectRegionalFacade({placements:[placement],models:[model]},[100,100]),null));
