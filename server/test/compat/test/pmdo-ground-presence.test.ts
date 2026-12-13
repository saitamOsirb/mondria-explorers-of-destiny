import test from 'node:test';
import assert from 'node:assert/strict';
import {PmdoGroundPresence} from '../src/mondria-explorers-of-destiny/contexts/expeditions/town/pmdo-ground-presence.ts';
import {PMDO_GROUND_DEFINITIONS} from '../src/shared/pmdo-ground-map-snapshot.ts';

test('real imported map definitions accept server spawn and verified portals',()=>{
  const server=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const player=server.world.join(1,'base_camp');
  assert.deepEqual(player,{id:1,mapId:'base_camp',x:31,y:32});
  assert.equal(server.world.interact(1,'West_Exit'),null);
  assert.equal(server.world.join(1,'guild_hut')?.mapId,'base_camp');
});

test('authenticated join cannot specify position and move respects server collision',async()=>{
  let now=1000;
  const server=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS,()=>now);
  const messages:Record<string,unknown>[]=[];
  const owner={};
  const socket={owner,playerId:42,live:()=>true,loadAvatar:async()=>({name:'Hero',species:25}),
    send:(message:Record<string,unknown>)=>messages.push(message)};
  const cmd=(action:string,fields={})=>JSON.stringify({kind:'pmdo-ground',version:1,action,...fields});
  assert.equal(server.accept(cmd('join',{x:1,y:1}),socket),true);
  assert.equal(messages.length,0);
  server.accept(cmd('join'),socket);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(messages[0]?.action,'welcome');
  assert.equal(messages[0]?.mapId,'base_camp');
  assert.equal(messages[0]?.x,31);
  now+=200;
  server.accept(cmd('move',{direction:'n'}),socket);
  assert.equal(server.world.join(42,'base_camp')?.mapId,'base_camp');
  server.accept(cmd('interact',{portalId:'West_Exit'}),socket);
  assert.equal(server.world.join(42,'base_camp')?.mapId,'base_camp');
  server.accept(cmd('leave'),socket);
  assert.equal(server.world.occupants('base_camp').length,0);
});

test('only explicitly supplied trusted story flags project NPCs to welcome',async()=>{
  const server=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS,()=>1000,
    ()=>new Set(['base.exposition']));
  const messages:Record<string,unknown>[]=[];
  server.accept(JSON.stringify({kind:'pmdo-ground',version:1,action:'join'}),{
    owner:{},playerId:7,live:()=>true,
    loadAvatar:async()=>({name:'Guide',species:25}),
    send:event=>messages.push(event),
  });
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual((messages[0]?.npcs as {id:string}[]).map(n=>n.id),
    ['Noctowl','NPC_Entrance','NPC_Coast']);
});

test('authenticated asynchronous story flags select NPCs for this player',async()=>{
  const server=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const messages:Record<string,unknown>[]=[];
  let resolved:(flags:ReadonlySet<string>)=>void=()=>{};
  const pending=new Promise<ReadonlySet<string>>(resolve=>{resolved=resolve;});
  server.accept(JSON.stringify({kind:'pmdo-ground',version:1,action:'join'}),{
    owner:{},playerId:81,live:()=>true,
    loadAvatar:async()=>({name:'Explorer',species:25}),
    loadNpcFlags:()=>pending,
    send:event=>messages.push(event),
  });
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(messages.length,0);
  resolved(new Set(['base.ferry']));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual((messages[0]?.npcs as {id:string}[]).map(n=>n.id),['Lapras']);
});

test('failed flag lookup fails closed and does not reveal gated NPCs',async()=>{
  const server=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const messages:Record<string,unknown>[]=[];
  server.accept(JSON.stringify({kind:'pmdo-ground',version:1,action:'join'}),{
    owner:{},playerId:82,live:()=>true,
    loadAvatar:async()=>({name:'Explorer',species:25}),
    loadNpcFlags:async()=>{throw new Error('db-unavailable');},
    send:event=>messages.push(event),
  });
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(messages[0]?.npcs,[]);
});

test('reading the nearby Base Camp sign persists the first unlock and projects NPCs',async()=>{
  const definitions=PMDO_GROUND_DEFINITIONS.map(d=>d.terrain.id==='base_camp'
    ? {...d,spawn:{x:39,y:26}}:d);
  const server=new PmdoGroundPresence(definitions);
  const messages:Record<string,unknown>[]=[];
  const stored=new Set<string>();
  let writes=0;
  const socket={owner:{},playerId:83,live:()=>true,
    loadAvatar:async()=>({name:'Reader',species:25}),
    loadNpcFlags:async()=>new Set(stored),
    grantStoryFlag:async(flag:string)=>{writes++;if(stored.has(flag))return false;stored.add(flag);return true;},
    send:(event:Record<string,unknown>)=>messages.push(event),
  };
  const command=(action:string,fields={})=>JSON.stringify({kind:'pmdo-ground',version:1,action,...fields});
  server.accept(command('join'),socket);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(messages[0]?.npcs,[]);
  server.accept(command('inspect',{objectId:'Sign'}),socket);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual([...stored],['base.exposition']);
  assert.equal(writes,1);
  assert.deepEqual((messages.find(m=>m.action==='npcs')?.npcs as {id:string}[]).map(n=>n.id),
    ['Noctowl','NPC_Entrance','NPC_Coast']);
  server.accept(command('leave'),socket);
  server.accept(command('join'),socket);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual((messages.filter(m=>m.action==='welcome').at(-1)?.npcs as {id:string}[]).map(n=>n.id),
    ['Noctowl','NPC_Entrance','NPC_Coast']);
});

test('remote or invalid inspection never grants story progress',async()=>{
  const server=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const messages:Record<string,unknown>[]=[];
  let writes=0;
  const socket={owner:{},playerId:84,live:()=>true,
    loadAvatar:async()=>({name:'Explorer',species:25}),
    grantStoryFlag:async()=>{writes++;return true;},
    send:(event:Record<string,unknown>)=>messages.push(event)};
  server.accept(JSON.stringify({kind:'pmdo-ground',version:1,action:'join'}),socket);
  await new Promise(resolve=>setImmediate(resolve));
  server.accept(JSON.stringify({kind:'pmdo-ground',version:1,action:'inspect',objectId:'Sign'}),socket);
  server.accept(JSON.stringify({kind:'pmdo-ground',version:1,action:'inspect',objectId:'../../Sign'}),socket);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(writes,0);
  assert.equal(messages.some(m=>m.action==='npcs'),false);
});

test('talk command uses authenticated NPC proximity and trusted unlocks',async()=>{
  const definitions=PMDO_GROUND_DEFINITIONS.map(d=>d.terrain.id==='base_camp'
    ? {...d,spawn:{x:2,y:31}}:d);
  let now=1000;
  const server=new PmdoGroundPresence(definitions,()=>now);
  const events:Record<string,unknown>[]=[];
  const socket={owner:{},playerId:85,live:()=>true,
    loadAvatar:async()=>({name:'Explorer',species:25}),
    loadNpcFlags:async()=>new Set(['base.exposition']),
    send:(event:Record<string,unknown>)=>events.push(event)};
  const cmd=(npcId:string)=>JSON.stringify({kind:'pmdo-ground',version:1,action:'talk',npcId});
  server.accept(JSON.stringify({kind:'pmdo-ground',version:1,action:'join'}),socket);
  await new Promise(resolve=>setImmediate(resolve));
  server.accept(cmd('Noctowl'),socket);
  assert.equal(events.at(-1)?.action,'dialogue');
  now+=450;
  server.accept(cmd('Lapras'),socket);
  assert.notEqual(events.at(-1)?.npcId,'Lapras');
  now+=450;
  server.accept(cmd('Noctowl/../Lapras'),socket);
  assert.equal(events.filter(e=>e.action==='dialogue').length,1);
});

test('storage inspection shows authenticated inventory without changing it',async()=>{
  const definitions=PMDO_GROUND_DEFINITIONS.map(d=>d.terrain.id==='base_camp'
    ? {...d,spawn:{x:19,y:27}}:d);
  const server=new PmdoGroundPresence(definitions);
  const messages:Record<string,unknown>[]=[];
  const items=[{itemId:101,quantity:3}];
  let reads=0;
  const socket={owner:{},playerId:86,live:()=>true,
    loadAvatar:async()=>({name:'Explorer',species:25}),
    loadInventory:async()=>{reads++;return {items:[...items],truncated:false};},
    send:(event:Record<string,unknown>)=>messages.push(event)};
  const cmd=(action:string,fields={})=>JSON.stringify({kind:'pmdo-ground',version:1,action,...fields});
  server.accept(cmd('join'),socket);
  await new Promise(resolve=>setImmediate(resolve));
  server.accept(cmd('inspect',{objectId:'Storage'}),socket);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reads,1);
  assert.deepEqual(messages.find(m=>m.action==='storage'),{
    action:'storage',objectId:'Storage',mode:'read-only',items,truncated:false});
  assert.deepEqual(items,[{itemId:101,quantity:3}]);
});

test('storage cannot be queried remotely and stale sessions receive no inventory',async()=>{
  const remote=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  let reads=0;
  const events:Record<string,unknown>[]=[];
  const socket={owner:{},playerId:87,live:()=>true,
    loadAvatar:async()=>({name:'Explorer',species:25}),
    loadInventory:async()=>{reads++;return {items:[],truncated:false};},
    send:(event:Record<string,unknown>)=>events.push(event)};
  const cmd=(action:string,fields={})=>JSON.stringify({kind:'pmdo-ground',version:1,action,...fields});
  remote.accept(cmd('join'),socket);
  await new Promise(resolve=>setImmediate(resolve));
  remote.accept(cmd('inspect',{objectId:'Storage'}),socket);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reads,0);
  const definitions=PMDO_GROUND_DEFINITIONS.map(d=>d.terrain.id==='base_camp'
    ? {...d,spawn:{x:19,y:27}}:d);
  const server=new PmdoGroundPresence(definitions);
  let finish:(value:{items:{itemId:number;quantity:number}[];truncated:boolean})=>void=()=>{};
  const pending=new Promise<{items:{itemId:number;quantity:number}[];truncated:boolean}>(resolve=>{finish=resolve;});
  const leaving={...socket,loadInventory:()=>pending};
  server.accept(cmd('join'),leaving);
  await new Promise(resolve=>setImmediate(resolve));
  server.accept(cmd('inspect',{objectId:'Storage'}),leaving);
  server.accept(cmd('leave'),leaving);
  finish({items:[{itemId:101,quantity:3}],truncated:false});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.some(m=>m.action==='storage'),false);
});

test('authenticated portal transitions preserve verified arrivals and cannot be invoked remotely',async()=>{
  const definitions=PMDO_GROUND_DEFINITIONS.map(map=>
    map.terrain.id==='base_camp'?{...map,spawn:{x:1,y:32}}:map);
  let now=1000;
  const server=new PmdoGroundPresence(definitions,()=>now);
  const events:Record<string,unknown>[]=[];
  const socket={owner:{},playerId:901,live:()=>true,
    loadAvatar:async()=>({name:'Walker',species:25}),
    send:(event:Record<string,unknown>)=>events.push(event)};
  const send=(action:string,fields:Record<string,unknown>={})=>
    server.accept(JSON.stringify({kind:'pmdo-ground',version:1,action,...fields}),socket);
  send('join');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.at(-1)?.mapId,'base_camp');
  send('interact',{portalId:'West_Exit'});
  assert.deepEqual(server.world.join(901,'base_camp'),
    {id:901,mapId:'guild_path',x:49,y:64});
  assert.equal(events.at(-1)?.mapId,'guild_path');
  now+=450;
  send('interact',{portalId:'Hut_Entrance'}); // This marker is far away.
  assert.equal(server.world.join(901,'base_camp')?.mapId,'guild_path');
  now+=450;
  send('interact',{portalId:'East_Exit'});
  assert.deepEqual(server.world.join(901,'base_camp'),
    {id:901,mapId:'base_camp',x:1,y:32});
});

test('verified PMDO world includes Base Town and Pelipper Office with return routes',()=>{
  assert.deepEqual(PMDO_GROUND_DEFINITIONS.map(x=>x.terrain.id),
    ['base_camp','guild_path','guild_hut','base_camp_2','post_office','luminous_spring']);
  const east=PMDO_GROUND_DEFINITIONS.map(m=>m.terrain.id==='base_camp'
    ? {...m,spawn:{x:61,y:32}}:m);
  const worldEast=new PmdoGroundPresence(east).world;
  assert.equal(worldEast.join(901,'base_camp')?.mapId,'base_camp');
  assert.deepEqual(worldEast.interact(901,'East_Exit'),
    {id:901,mapId:'base_camp_2',x:1,y:72});
  assert.deepEqual(worldEast.interact(901,'West_Exit'),
    {id:901,mapId:'base_camp',x:61,y:32});
  const office=PMDO_GROUND_DEFINITIONS.map(m=>m.terrain.id==='base_camp_2'
    ? {...m,spawn:{x:52,y:20}}:m);
  const worldOffice=new PmdoGroundPresence(office).world;
  assert.deepEqual(worldOffice.join(902,'base_camp_2'),
    {id:902,mapId:'base_camp_2',x:52,y:20});
  assert.deepEqual(worldOffice.interact(902,'Post_Office_Entrance'),
    {id:902,mapId:'post_office',x:24,y:36});
  assert.deepEqual(worldOffice.interact(902,'South_Exit'),
    {id:902,mapId:'base_camp_2',x:52,y:22});
});

test('source north Base Town exit reaches Luminous Spring and its south return reaches Base Town',()=>{
  const definitions=PMDO_GROUND_DEFINITIONS.map(map=>map.terrain.id==='base_camp_2'
    ? {...map,spawn:{x:20,y:1}}:map);
  const server=new PmdoGroundPresence(definitions);
  assert.deepEqual(server.world.join(1951,'base_camp_2'),
    {id:1951,mapId:'base_camp_2',x:20,y:1});
  assert.deepEqual(server.world.interact(1951,'North_Exit'),
    {id:1951,mapId:'luminous_spring',x:37,y:73});
  assert.deepEqual(server.world.interact(1951,'South_Exit'),
    {id:1951,mapId:'base_camp_2',x:20,y:1});
  server.world.leave(1951);
});
