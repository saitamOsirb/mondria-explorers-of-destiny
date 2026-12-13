import test from 'node:test';
import assert from 'node:assert/strict';
import {pmdoMove, pmdoWalkable, verifyPmdoGroundSpawn, verifyPmdoGroundTerrain,
  type PmdoGroundTerrain} from '../src/mondria-explorers-of-destiny/contexts/expeditions/town/pmdo-ground-runtime.ts';

const terrain:PmdoGroundTerrain={id:'base_camp',width:3,height:3,tileSize:8,
  tags:[1,1,1,1,0,0,1,1,1]};

test('PMDO movement is authoritative and respects source collision tags',()=>{
  verifyPmdoGroundSpawn(terrain,{x:1,y:1});
  assert.deepEqual(pmdoMove(terrain,{x:1,y:1},'e'),{x:2,y:1});
  assert.deepEqual(pmdoMove(terrain,{x:1,y:1},'n'),{x:1,y:1});
  assert.equal(pmdoWalkable(terrain,3,1),false);
});
test('invalid maps and blocked spawn positions fail validation',()=>{
  assert.throws(()=>verifyPmdoGroundSpawn(terrain,{x:0,y:0}),/not walkable/);
  assert.throws(()=>verifyPmdoGroundTerrain({...terrain,tags:[0]}),/Invalid PMDO server terrain/);
});
