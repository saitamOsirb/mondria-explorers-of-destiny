import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyGroundLinks} from './verify-ground-links.mjs';

const terrains={camp:{width:2,height:2,tags:[1,0,1,1]},path:{width:2,height:2,tags:[0,1,1,1]}};
const markers={path:{entryMarkers:[{id:'east',x:0,y:0}]}};
const manifest={version:1,links:[{from:'camp',portal:'west',to:'path',entry:'east',arrival:{x:0,y:0}}]};

test('accepts only sourced markers on walkable target tiles',()=>{
  assert.equal(verifyGroundLinks(manifest,terrains,markers).length,1);
});
test('rejects invented or blocked arrivals',()=>{
  assert.throws(()=>verifyGroundLinks({...manifest,links:[{...manifest.links[0],arrival:{x:1,y:0}}]},terrains,markers),/Invalid PMDO arrival/);
  assert.throws(()=>verifyGroundLinks(manifest,{...terrains,path:{width:2,height:2,tags:[1,1,1,1]}},markers),/Invalid PMDO arrival/);
});
