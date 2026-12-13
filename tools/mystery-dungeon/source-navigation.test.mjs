import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const imported=join(dirname(fileURLToPath(import.meta.url)),'imported');
const read=name=>JSON.parse(readFileSync(join(imported,name),'utf8'));
const source=read('source-navigation.json');
const installed=new Set(['base_camp','base_camp_2','guild_path','guild_hut','post_office','luminous_spring']);

test('PMDO original guildmaster_island IDs are unique, complete and ordered',()=>{
  assert.deepEqual(source.maps.map(map=>map.zoneId),Array.from({length:13},(_,i)=>i));
  assert.equal(new Set(source.maps.map(map=>map.id)).size,13);
  assert.deepEqual(source.maps.filter(map=>map.status==='installed').map(map=>map.id).sort(),
    [...installed].sort());
});

test('every active PMDO link matches an original Lua direct exit and arrival marker',()=>{
  const links=read('ground-links.json').links;
  const byId=new Map(source.maps.map(map=>[map.id,map]));
  const byZone=new Map(source.maps.map(map=>[map.zoneId,map]));
  assert.equal(links.length,10);
  for(const link of links){
    const map=byId.get(link.from);
    assert.ok(map,'Source map missing: '+link.from);
    const exit=map.directExits.find(e=>byZone.get(e.to)?.id===link.to&&e.entry===link.entry);
    assert.ok(exit,'Not a source-verified direct transition: '+link.from+' → '+link.to);
    assert.ok(installed.has(link.from)&&installed.has(link.to),'Active link targets missing map');
    const markers=read(link.to+'.markers.json').entryMarkers;
    const marker=markers.find(m=>m.id===link.entry);
    assert.deepEqual(link.arrival,{x:marker?.x,y:marker?.y});
  }
});

test('northern Base Town connection follows source-backed Luminous Spring markers',()=>{
  const town=source.maps.find(map=>map.id==='base_camp_2');
  const spring=source.maps.find(map=>map.id==='luminous_spring');
  assert.ok(town?.directExits.some(e=>e.side==='north'&&e.to===11&&e.entry==='entrance_south'));
  assert.ok(spring?.directExits.some(e=>e.side==='south'&&e.to===2&&e.entry==='entrance_north'));
  assert.equal(spring?.status,'installed');
  assert.ok(read('ground-links.json').links.some(l=>l.from==='base_camp_2'&&l.to==='luminous_spring'));
  assert.ok(read('ground-links.json').links.some(l=>l.from==='luminous_spring'&&l.to==='base_camp_2'));
});

test('source destination menus remain distinct from direct ground-map transitions',()=>{
  const camp=source.maps.find(map=>map.id==='base_camp');
  const north=camp?.menus.find(menu=>menu.side==='north');
  assert.deepEqual(north?.dungeons,['tropical_path','faultline_ridge','guildmaster_trail']);
  assert.deepEqual(north?.conditionalMaps,[3,4,5,6,7,8]);
  assert.ok(!camp?.directExits.some(exit=>exit.side==='north'));
});
