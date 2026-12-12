import test from 'node:test';
import assert from 'node:assert/strict';
import {visiblePmdoNpcs} from '../src/mondria-explorers-of-destiny/contexts/expeditions/town/pmdo-ground-npc-policy.ts';
import {PMDO_NPC_STORY_FLAGS,validPmdoStoryFlag} from '../src/shared/pmdo-story-flags.ts';

test('initially hidden NPCs remain hidden without trusted story flags',()=>{
  assert.deepEqual(visiblePmdoNpcs('base_camp',new Set()),[]);
  assert.deepEqual(visiblePmdoNpcs('guild_hut',new Set()),[]);
});
test('only server-defined flags are eligible for persistent progression',()=>{
  assert.equal(validPmdoStoryFlag('base.exposition'),true);
  assert.equal(validPmdoStoryFlag('hut.sister'),true);
  assert.equal(validPmdoStoryFlag('base.admin'),false);
  assert.equal(validPmdoStoryFlag('../flags'),false);
});
test('trusted flags expose only permitted source NPCs on correct maps',()=>{
  const flags=new Set(['base.exposition','base.ferry','hut.sister']);
  assert.deepEqual(visiblePmdoNpcs('base_camp',flags).map(n=>n.id),
    ['Noctowl','NPC_Entrance','NPC_Coast','Lapras']);
  assert.deepEqual(visiblePmdoNpcs('guild_hut',flags).map(n=>n.id),['Family_Sister']);
  assert.deepEqual(visiblePmdoNpcs('guild_path',flags),[]);
});

test('shared persisted NPC flags remain connected to Explorer visibility rules',()=>{
  for(const flag of PMDO_NPC_STORY_FLAGS){
    assert.equal(validPmdoStoryFlag(flag),true);
    const flags=new Set([flag]);
    assert.ok(visiblePmdoNpcs('base_camp',flags).length+
      visiblePmdoNpcs('guild_hut',flags).length>0,flag);
  }
});

test('nine originally enabled town NPCs retain their actual map and walkable coordinates',()=>{
  const towns=[
    ['base_camp_2',[
      ['Shop_Owner',30,62],['Tutor_Owner',44,64],['Swap_Owner',58,64],
      ['Appraisal_Owner',72,62],['Music_Owner',30,16],['Juice_Owner',72,15],
      ['NPC_Interactive',55,41],
    ]],
    ['post_office',[['Connect_Owner',21,19],['Rescue_Owner',28,19]]],
  ] as const;
  for(const [id,expected] of towns){
    const actual=visiblePmdoNpcs(id,new Set());
    assert.deepEqual(actual.map(n=>[n.id,n.x,n.y]),expected);
    assert.equal(actual.every(n=>n.mapId===id),true);
    assert.equal(new Set(actual.map(n=>n.id)).size,actual.length);
  }
});

test('NPC sprites retain original sub-tile pixel coordinates without changing interaction cells',()=>{
  const examples=[
    {map:'base_camp',id:'Noctowl',flag:'base.exposition',cell:[1,31],pixels:[8,252]},
    {map:'base_camp',id:'Lapras',flag:'base.ferry',cell:[33,61],pixels:[264,488]},
    {map:'guild_hut',id:'Family_Sister',flag:'hut.sister',cell:[21,24],pixels:[168,192]},
    {map:'post_office',id:'Connect_Owner',flag:'',cell:[21,19],pixels:[168,158]},
    {map:'post_office',id:'Rescue_Owner',flag:'',cell:[28,19],pixels:[224,158]},
  ];
  for(const {map,id,flag,cell,pixels} of examples){
    const npc=visiblePmdoNpcs(map,flag?new Set([flag]):new Set()).find(n=>n.id===id);
    assert.ok(npc,map+'/'+id);
    assert.deepEqual([npc.x,npc.y],cell);
    assert.deepEqual([npc.pixelX,npc.pixelY],pixels);
  }
  // For Base Town, avoid inventing source pixel anchors without original entity data.
  assert.ok(visiblePmdoNpcs('base_camp_2',new Set()).every(npc=>npc.pixelX===undefined));
});
