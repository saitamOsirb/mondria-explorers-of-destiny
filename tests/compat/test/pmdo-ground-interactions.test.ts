import test from 'node:test';
import assert from 'node:assert/strict';
import {nearestPmdoGroundObject,groundObjectResponse} from '../src/mondria-explorers-of-destiny/contexts/expeditions/town/pmdo-ground-interactions.ts';

test('ground objects require same map and short server-verified distance',()=>{
  const atSign={id:1,mapId:'base_camp',x:39,y:26};
  assert.equal(nearestPmdoGroundObject(atSign,'Sign')?.interaction,'sign');
  assert.equal(groundObjectResponse(nearestPmdoGroundObject(atSign,'Sign')!).status,'info');
  assert.equal(nearestPmdoGroundObject({...atSign,x:1,y:1},'Sign'),null);
  assert.equal(nearestPmdoGroundObject({...atSign,mapId:'guild_hut'},'Sign'),null);
  assert.equal(nearestPmdoGroundObject(atSign,'../../Sign'),null);
});
test('unimplemented storage does not pretend to mutate inventory',()=>{
  const object=nearestPmdoGroundObject({id:1,mapId:'base_camp',x:18,y:27},'Storage');
  assert.equal(object?.interaction,'storage');
  assert.equal(groundObjectResponse(object!).status,'unavailable');
});
test('assembly opens an existing expedition service without changing server inventory',()=>{
  const object=nearestPmdoGroundObject({id:1,mapId:'base_camp',x:21,y:25},'Assembly');
  assert.equal(object?.interaction,'assembly');
  assert.deepEqual(groundObjectResponse(object!),{
    action:'interaction',objectId:'Assembly',interaction:'assembly',status:'available',
  });
});

test('Guild Hut journal reads player-specific story progress without granting flags',()=>{
  const object=nearestPmdoGroundObject({id:1,mapId:'guild_hut',x:16,y:24},'Journal');
  assert.equal(object?.interaction,'journal');
  const first=groundObjectResponse(object!,new Set());
  const progressed=groundObjectResponse(object!,new Set(['base.exposition']));
  assert.equal(first.status,'info');
  assert.match(first.lines!.join(' '),/Todavía no/);
  assert.match(progressed.lines!.join(' '),/tablón del campamento/);
  assert.notDeepEqual(first.lines,progressed.lines);
  assert.equal(nearestPmdoGroundObject({id:1,mapId:'base_camp',x:16,y:24},'Journal'),null);
});

test('Guild Hut novel is readable, while storage remains unavailable',()=>{
  const novel=nearestPmdoGroundObject({id:1,mapId:'guild_hut',x:13,y:23},'Novel');
  assert.equal(novel?.interaction,'novel');
  const result=groundObjectResponse(novel!);
  assert.equal(result.status,'info');
  assert.equal(result.lines?.length,3);
  assert.equal(groundObjectResponse(PMDO_STORAGE()).status,'unavailable');
});

function PMDO_STORAGE(){
  return nearestPmdoGroundObject({id:1,mapId:'guild_hut',x:35,y:24},'Storage')!;
}
