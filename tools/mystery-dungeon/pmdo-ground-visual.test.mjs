import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGroundVisualPlan,frameAt} from './pmdo-ground-visual.mjs';

const map={TexSize:3,Layers:[{Name:'Water',Layer:0,Visible:true,Tiles:[[
  {AutoTileset:'',Layers:[{Frames:[{Sheet:'BeachWaves',TexLoc:{X:0,Y:0}},{Sheet:'BeachWaves',TexLoc:{X:0,Y:6}}],FrameLength:10}]},
  {AutoTileset:'',Layers:[]}]]}]};

test('PMDO 24px ground cells use column-major layout and real atlas coordinates',()=>{
  const plan=buildGroundVisualPlan(map);
  assert.equal(plan.cellSize,24);
  assert.deepEqual(plan.sheets,['BeachWaves']);
  assert.equal(plan.layers[0].cells[0].y,0);
  assert.deepEqual(frameAt(plan.layers[0].cells[0],10),{sheet:'BeachWaves',tx:0,ty:6});
  assert.deepEqual(frameAt(plan.layers[0].cells[0],20),{sheet:'BeachWaves',tx:0,ty:0});
});

test('unknown autotiles fail closed instead of producing invented terrain',()=>{
  const broken=structuredClone(map);
  broken.Layers[0].Tiles[0][0].AutoTileset='MissingAutoTile';
  assert.throws(()=>buildGroundVisualPlan(broken),/Unresolved autotile/);
});
