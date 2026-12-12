import assert from "node:assert/strict";
import test from "node:test";
import { DungeonTownPresence } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/town-presence.js";
import { PmdoGroundPresence } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/pmdo-ground-presence.js";
import { PMDO_GROUND_DEFINITIONS } from "../src/shared/pmdo-ground-map-snapshot.js";

test("Pokémon Square broadcasts the chosen nickname and real level without assigning NPC levels", async () => {
  const town = new DungeonTownPresence();
  const events: Record<string,unknown>[] = [];
  const socket = {owner:{}, playerId:3012, live:()=>true,
    loadAvatar:async()=>({name:"Mi compañero",species:25,level:43}),
    send:(event:Record<string,unknown>)=>events.push(event)};
  town.accept(JSON.stringify({kind:"town-presence",version:1,action:"join"}),socket);
  await Promise.resolve();
  const welcome=events.find(event=>event.action==="welcome");
  assert.ok(welcome);
  const avatars=welcome.avatars as Array<{id:number;name:string;level?:number;npc?:true}>;
  assert.deepEqual(avatars.find(avatar=>avatar.id===3012)?.level,43);
  assert.equal(avatars.find(avatar=>avatar.id===3012)?.name,"Mi compañero");
  assert.ok(avatars.filter(avatar=>avatar.npc).every(avatar=>avatar.level===undefined));
  town.accept(JSON.stringify({kind:"town-presence",version:1,action:"leave"}),socket);
});

test("PMDO surfaces retain authenticated nickname and level across map transitions", async () => {
  const maps=PMDO_GROUND_DEFINITIONS.map(map=>map.terrain.id==="base_camp"
    ? {...map,spawn:{x:61,y:32}}:map);
  const presence=new PmdoGroundPresence(maps);
  const events:Record<string,unknown>[]=[];
  const socket={owner:{},playerId:3013,live:()=>true,
    loadAvatar:async()=>({name:"Chispa",species:25,level:61}),
    send:(event:Record<string,unknown>)=>events.push(event)};
  presence.accept(JSON.stringify({kind:"pmdo-ground",version:1,action:"join"}),socket);
  await new Promise(resolve=>setImmediate(resolve));
  let welcome=events.find(event=>event.action==="welcome");
  assert.ok(welcome);
  let avatars=welcome.avatars as Array<{name:string;level:number}>;
  assert.equal(avatars[0]?.name,"Chispa");
  assert.equal(avatars[0]?.level,61);
  presence.accept(JSON.stringify({kind:"pmdo-ground",version:1,action:"interact",
    portalId:"East_Exit"}),socket);
  welcome=events.filter(event=>event.action==="welcome").at(-1);
  assert.equal(welcome?.mapId,"base_camp_2");
  avatars=welcome?.avatars as Array<{name:string;level:number}>;
  assert.equal(avatars[0]?.name,"Chispa");
  assert.equal(avatars[0]?.level,61);
  presence.accept(JSON.stringify({kind:"pmdo-ground",version:1,action:"leave"}),socket);
});

test("PMDO omits unavailable levels instead of displaying a fabricated value", async () => {
  const presence=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const events:Record<string,unknown>[]=[];
  const socket={owner:{},playerId:3014,live:()=>true,
    loadAvatar:async()=>({name:"Visitante",species:1}),
    send:(event:Record<string,unknown>)=>events.push(event)};
  presence.accept(JSON.stringify({kind:"pmdo-ground",version:1,action:"join"}),socket);
  await new Promise(resolve=>setImmediate(resolve));
  const avatars=events[0]?.avatars as Array<{level?:number}>;
  assert.equal(avatars[0]?.level,undefined);
  presence.accept(JSON.stringify({kind:"pmdo-ground",version:1,action:"leave"}),socket);
});
