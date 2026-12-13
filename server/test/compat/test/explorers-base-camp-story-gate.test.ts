import assert from "node:assert/strict";
import test from "node:test";
import { isDirectBaseCampJoin } from
  "../src/shared/dungeon-town-wire.js";
import { PmdoGroundPresence } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/town/pmdo-ground-presence.js";
import { PMDO_GROUND_DEFINITIONS } from "../src/shared/pmdo-ground-map-snapshot.js";

const join = JSON.stringify({version:1,kind:"pmdo-ground",action:"join"});
const command = (action:string) => JSON.stringify({version:1,kind:"pmdo-ground",action});

test("only exact identity-free join requests may enter Base Camp directly",()=>{
  assert.equal(isDirectBaseCampJoin(join),true);
  for(const invalid of [
    command("move"), command("ping"),command("leave"),
    JSON.stringify({version:1,kind:"pmdo-ground",action:"join",x:3,y:2}),
    JSON.stringify({version:1,kind:"pmdo-ground",action:"join",mapId:"guild_hut"}),
    JSON.stringify({version:1,kind:"pmdo-ground",action:"join",playerId:42}),
    JSON.stringify({version:2,kind:"pmdo-ground",action:"join"}),
    JSON.stringify({version:1,kind:"town-presence",action:"join"}),
    "not-json","[]","null",
  ]) assert.equal(isDirectBaseCampJoin(invalid),false,invalid);
});

test("Caterpie rescue and persisted reunion must both precede the first shared join",async()=>{
  const world = new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS,()=>10_000);
  const received:Record<string,unknown>[]=[];
  const flags=new Set<string>();
  let progress=0;
  const socket={
    owner:{},playerId:91001,live:()=>true,
    loadAvatar:async()=>({name:"Hero",species:25}),
    loadNpcFlags:async()=>new Set(flags),
    loadStoryProgress:async()=>progress,
    send:(event:Record<string,unknown>)=>received.push(event),
  };
  const settle=()=>new Promise<void>(resolve=>setImmediate(resolve));
  world.accept(join,socket);
  await settle();
  assert.equal(received.at(-1)?.action,"story-prerequisite");
  assert.equal(world.world.occupants("base_camp").length,0);
  progress=1;
  world.accept(join,socket);
  await settle();
  assert.equal(received.at(-1)?.action,"story-prerequisite");
  assert.equal(world.world.occupants("base_camp").length,0);
  flags.add("rescue.caterpie.reunion");
  world.accept(join,socket);
  await settle();
  assert.equal(received.at(-1)?.action,"welcome");
  assert.equal(received.at(-1)?.mapId,"base_camp");
  assert.equal(received.at(-1)?.x,31);
  assert.equal(received.at(-1)?.y,32);
  world.accept(command("leave"),socket);
  assert.equal(world.world.occupants("base_camp").length,0);
});

test("failed progress reads cannot leak a player into a shared zone",async()=>{
  const world=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const received:Record<string,unknown>[]=[];
  world.accept(join,{
    owner:{},playerId:91002,live:()=>true,
    loadAvatar:async()=>({name:"Hero",species:25}),
    loadNpcFlags:async()=>new Set(["rescue.caterpie.reunion"]),
    loadStoryProgress:async()=>{throw new Error("database-unavailable");},
    send:(event:Record<string,unknown>)=>received.push(event),
  });
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(received.at(-1)?.action,"unavailable");
  assert.equal(world.world.occupants("base_camp").length,0);
});

test("first Base Camp admission requires persisted flags, while later checkpoints retain compatibility",async()=>{
  const world=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const events:Record<string,unknown>[]=[];
  let checkpoint=1;
  const socket={
    owner:{},playerId:91003,live:()=>true,
    loadAvatar:async()=>({name:"Hero",species:25}),
    loadStoryProgress:async()=>checkpoint,
    send:(event:Record<string,unknown>)=>events.push(event),
  };
  const settle=()=>new Promise<void>(resolve=>setImmediate(resolve));
  try{
    world.accept(join,socket);
    await settle();
    assert.equal(events.at(-1)?.action,"story-prerequisite");
    assert.equal(world.world.occupants("base_camp").length,0);
    checkpoint=2;
    world.accept(join,socket);
    await settle();
    assert.equal(events.at(-1)?.action,"welcome");
    assert.equal(world.world.occupants("base_camp").length,1);
  }finally{world.accept(command("leave"),socket);}
});

function deferred<T>() {
  let resolve!: (value:T)=>void;
  const promise=new Promise<T>(done=>{resolve=done;});
  return {promise,resolve};
}
const settleJoin=()=>new Promise<void>(resolve=>setImmediate(resolve));

test("disconnected admission cannot block or authorize a replacement socket",async()=>{
  const world=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const oldEvents:Record<string,unknown>[]=[];
  const newEvents:Record<string,unknown>[]=[];
  const oldProgress=deferred<number>(),newProgress=deferred<number>();
  let live=true;
  const oldSocket={
    owner:{},playerId:91004,live:()=>live,
    loadAvatar:async()=>({name:"Old",species:25}),
    loadNpcFlags:async()=>new Set(["rescue.caterpie.reunion"]),
    loadStoryProgress:()=>oldProgress.promise,
    send:(event:Record<string,unknown>)=>oldEvents.push(event),
  };
  const newSocket={
    ...oldSocket,owner:{},live:()=>true,
    loadAvatar:async()=>({name:"New",species:4}),
    loadNpcFlags:async()=>new Set<string>(),
    loadStoryProgress:()=>newProgress.promise,
    send:(event:Record<string,unknown>)=>newEvents.push(event),
  };
  try{
    world.accept(join,oldSocket);
    await settleJoin();
    live=false;
    world.accept(join,newSocket);
    await settleJoin();
    oldProgress.resolve(1);
    await settleJoin();
    assert.deepEqual(oldEvents,[]);
    assert.deepEqual(newEvents,[]);
    assert.equal(world.world.occupants("base_camp").length,0);
    newProgress.resolve(1);
    await settleJoin();
    assert.equal(newEvents.at(-1)?.action,"story-prerequisite");
    assert.equal(world.world.occupants("base_camp").length,0);
    newSocket.loadNpcFlags=async()=>new Set(["rescue.caterpie.reunion"]);
    world.accept(join,newSocket);
    await settleJoin();
    assert.equal(newEvents.at(-1)?.action,"welcome");
    assert.equal(world.hasSession(newSocket.owner,91004),true);
  }finally{world.accept(command("leave"),newSocket);}
});

test("leaving and retrying on the same socket fences old database completions",async()=>{
  const world=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const events:Record<string,unknown>[]=[];
  const first=deferred<number>(),second=deferred<number>();
  let reads=0;
  const socket={
    owner:{},playerId:91005,live:()=>true,
    loadAvatar:async()=>({name:"Hero",species:25}),
    loadNpcFlags:async()=>new Set(["rescue.caterpie.reunion"]),
    loadStoryProgress:()=>++reads===1?first.promise:second.promise,
    send:(event:Record<string,unknown>)=>events.push(event),
  };
  try{
    world.accept(join,socket);
    await settleJoin();
    assert.equal(reads,1);
    world.accept(command("leave"),socket);
    world.accept(join,socket);
    await settleJoin();
    assert.equal(reads,2);
    first.resolve(1);
    await settleJoin();
    assert.deepEqual(events,[]);
    assert.equal(world.world.occupants("base_camp").length,0);
    second.resolve(0);
    await settleJoin();
    assert.equal(events.at(-1)?.action,"story-prerequisite");
    assert.equal(world.world.occupants("base_camp").length,0);
  }finally{world.accept(command("leave"),socket);}
});

test("first reunion flags are private per authenticated player, not shared world state",async()=>{
  const world=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS,Date.now,
    ()=>new Set(["rescue.caterpie.reunion"]));
  const actor=(playerId:number,seen:boolean)=>{
    const events:Record<string,unknown>[]=[];
    const socket={
      owner:{},playerId,live:()=>true,
      loadAvatar:async()=>({name:"Hero",species:25}),
      loadNpcFlags:async()=>new Set(seen?["rescue.caterpie.reunion"]:[]),
      loadStoryProgress:async()=>1,
      send:(event:Record<string,unknown>)=>events.push(event),
    };
    return {socket,events};
  };
  const first=actor(91006,true),second=actor(91007,false);
  try{
    world.accept(join,first.socket);
    await settleJoin();
    world.accept(join,second.socket);
    await settleJoin();
    assert.equal(first.events.at(-1)?.action,"welcome");
    assert.equal(second.events.at(-1)?.action,"story-prerequisite");
    assert.equal(world.world.occupants("base_camp").length,1);
    assert.equal(world.hasSession(second.socket.owner,91007),false);
  }finally{
    world.accept(command("leave"),first.socket);
    world.accept(command("leave"),second.socket);
  }
});

test("ordered reunion requires the final persisted base briefing before public entry",async()=>{
  const world=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS,()=>10_000);
  const events:Record<string,unknown>[]=[];
  const flags=new Set(["rescue.caterpie.reunion.step1","rescue.caterpie.reunion.step2","rescue.caterpie.reunion"]);
  const socket={
    owner:{},playerId:91021,live:()=>true,
    loadAvatar:async()=>({name:"Hero",species:25}),
    loadNpcFlags:async()=>new Set(flags),
    loadStoryProgress:async()=>1,
    send:(event:Record<string,unknown>)=>events.push(event),
  };
  const settle=()=>new Promise<void>(resolve=>setImmediate(resolve));
  for(const flag of ["rescue.base.arrival.step1","rescue.base.arrival.step2","rescue.base.arrival"]){
    world.accept(join,socket);
    await settle();
    assert.deepEqual(events.at(-1),{action:"story-prerequisite",sceneId:"base-camp-arrival"});
    assert.equal(world.world.occupants("base_camp").length,0);
    flags.add(flag);
  }
  world.accept(join,socket);
  await settle();
  assert.equal(events.at(-1)?.action,"welcome");
  assert.equal(world.world.occupants("base_camp").length,1);
});

test("Base Camp evicts an existing fugitive and denies fresh joins until innocence checkpoint",async()=>{
  const {FUGITIVE_DEPARTURE_FLAGS}=await import("../src/shared/pmdo-story-flags.js");
  const world=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const events:Record<string,unknown>[]=[];
  let checkpoint=8, flags=new Set<string>();
  const socket={owner:{},playerId:91999,live:()=>true,loadAvatar:async()=>({name:"Hero",species:25}),
    loadStoryProgress:async()=>checkpoint,loadNpcFlags:async()=>new Set(flags),
    send:(event:Record<string,unknown>)=>events.push(event)};
  world.accept(join,socket);await settleJoin();
  assert.equal(events.at(-1)?.action,"welcome");
  flags=new Set(FUGITIVE_DEPARTURE_FLAGS);
  world.revokePlayer(socket.playerId);
  assert.equal(world.world.occupants("base_camp").length,0);
  world.accept(join,socket);await settleJoin();
  assert.equal(events.at(-1)?.action,"unavailable");
  assert.equal(world.world.occupants("base_camp").length,0);
  checkpoint=15;
  world.accept(join,socket);await settleJoin();
  assert.equal(events.at(-1)?.action,"welcome");
  world.accept(command("leave"),socket);
});
