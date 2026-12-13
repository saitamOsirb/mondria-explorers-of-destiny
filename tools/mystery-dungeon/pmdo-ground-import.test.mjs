import test from 'node:test';
import assert from 'node:assert/strict';
import {convertGround} from './pmdo-ground-import.mjs';

const sample = {Object:{$type:'RogueEssence.Ground.GroundMap, RogueEssence',TexSize:3,
  obstacles:[
    [{Bounds:{X:0,Y:0,Width:8,Height:8},Tags:1},{Bounds:{X:0,Y:8,Width:8,Height:8},Tags:0}],
    [{Bounds:{X:8,Y:0,Width:8,Height:8},Tags:0},{Bounds:{X:8,Y:8,Width:8,Height:8},Tags:1}]],
  Layers:[{Name:'Ground',Layer:0,Visible:true,Tiles:[[{AutoTileset:'',Layers:[{Frames:[{Sheet:'BaseCamp',TexLoc:{X:0,Y:0}}],FrameLength:60}]}]]}],
  Entities:[{MapChars:[{EntName:'NPC_Entrance',EntEnabled:false,serializationLoc:{X:8,Y:8},Data:{BaseForm:{Species:'luxio'}}}],
    Markers:[{EntName:'entrance_center',EntEnabled:true,Collider:{X:0,Y:0,Width:8,Height:8}}],
    GroundObjects:[{EntName:'East_Exit',EntEnabled:true,Collider:{X:8,Y:8,Width:4,Height:8}}]}]}};

test('imports real PMDO column-major collision geometry and source entity coordinates',()=>{
  const result=convertGround(sample,'test');
  assert.deepEqual(result.tiled.layers[0].objects.map(x=>[x.x,x.y,x.width,x.height]),[[0,0,8,8],[8,8,8,8]]);
  assert.deepEqual(result.events.entryMarkers.map(x=>x.name),['entrance_center']);
  assert.equal(result.events.entities[0].species,'luxio');
  assert.equal(result.renderPlan.sheets[0],'BaseCamp');
  assert.deepEqual(result.events.entryMarkers,[{name:'entrance_center',x:0,y:0}]);
  assert.ok(result.events.entities.some(entity=>entity.name==='East_Exit' && entity.kind==='object'));
  assert.equal(result.events.luaExecuted,false);
});

test('rejects invalid collision coordinates instead of silently corrupting terrain',()=>{
  const corrupt=structuredClone(sample);
  corrupt.Object.obstacles[0][1].Bounds.Y=16;
  assert.throws(()=>convertGround(corrupt),/Invalid collision/);
});

test('rejects unexpected file types',()=>{
  assert.throws(()=>convertGround({Object:{$type:'Other'}}),/GroundMap/);
});
