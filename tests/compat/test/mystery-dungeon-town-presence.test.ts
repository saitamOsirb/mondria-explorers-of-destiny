import assert from "node:assert/strict";
import test from "node:test";
import { DungeonTownPresence, TOWN_TERRAIN, type TownSocket } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/town-presence.js";

function actor(playerId: number) {
  const events: Record<string, unknown>[] = [];
  let active = true;
  const socket: TownSocket = {
    owner: {}, playerId,
    live: () => active,
    send: event => { events.push(structuredClone(event)); },
    loadAvatar: async () => ({ name: "Rescatista " + playerId, species: 25 }),
  };
  return { socket, events, disconnect: () => { active = false; } };
}

const command = (action: string, extra?: Record<string, unknown>) =>
  JSON.stringify({ version: 1, kind: "town-presence", action, ...extra });

test("server Square collision grid matches the 120x90 sheet and preserves exits", () => {
  assert.equal(TOWN_TERRAIN.length, 90);
  assert.ok(TOWN_TERRAIN.every(row => /^[.#]{120}$/.test(row)));
  for (const [x, y] of [[64, 40], [3, 41], [37, 36], [115, 41], [65, 86], [63, 64]])
    assert.equal(TOWN_TERRAIN[y]?.[x], ".", `Blocked entrance at ${x},${y}`);
});

test("shared town validates movement and delivers chat only within range", async () => {
  let now = 100;
  const town = new DungeonTownPresence(() => now);
  const first = actor(1), second = actor(2);
  const send = (socket: TownSocket, action: string, extra?: Record<string, unknown>) =>
    town.accept(command(action, extra), socket);
  try {
    send(first.socket, "join", { playerId: 999 });
    await Promise.resolve();
    assert.deepEqual(first.events, []);
    send(first.socket, "join");
    await Promise.resolve();
    assert.equal(first.events[0]?.self, 1);
    send(second.socket, "join");
    await Promise.resolve();
    const visible = second.events[0]?.avatars as Array<{ id: number; npc?: boolean }>;
    assert.equal(visible.filter(avatar => !avatar.npc).length, 2);
    assert.equal(visible.filter(avatar => avatar.npc).length, 6);
    assert.equal(first.events.at(-1)?.action, "avatar");

    send(first.socket, "move", { direction: "n" });
    send(first.socket, "move", { direction: "n" }); // Same tick, only one tile.
    assert.equal((second.events.at(-1)?.avatar as { y: number }).y, 39);
    for (let i = 0; i < 5; i++) {
      now += 150;
      send(first.socket, "move", { direction: "n" });
    }
    assert.equal((second.events.at(-1)?.avatar as { y: number }).y, 34); // Plaza central.
    send(first.socket, "chat", { message: "Hola\u0000 equipo" });
    assert.equal(second.events.at(-1)?.message, "Hola equipo");
    const received = second.events.length;
    send(first.socket, "chat", { message: "spam" });
    assert.equal(second.events.length, received);

    for (let i = 0; i < 5; i++) {
      now += 150;
      send(first.socket, "move", { direction: "s" });
    }
    for (let i = 0; i < 15; i++) {
      now += 150;
      send(first.socket, "move", { direction: "w" });
    }
    assert.equal((second.events.at(-1)?.avatar as { x: number }).x, 49);
    send(first.socket, "chat", { message: "A distancia" });
    assert.equal(first.events.at(-1)?.message, "A distancia");
    assert.equal(second.events.at(-1)?.action, "avatar");
    first.disconnect();
    send(second.socket, "ping");
    assert.deepEqual(second.events.at(-2), { action: "leave", id: 1 });
  } finally {
    send(first.socket, "leave");
    send(second.socket, "leave");
  }
});

test("leaving during avatar lookup does not create a ghost player", async () => {
  let now = 100;
  const town = new DungeonTownPresence(() => now);
  const player = actor(1);
  let loaded!: (value: { name: string; species: number }) => void;
  player.socket.loadAvatar = () => new Promise(resolve => { loaded = resolve; });
  town.accept(command("join"), player.socket);
  town.accept(command("leave"), player.socket);
  loaded({ name: "Rescatista", species: 25 });
  await Promise.resolve();
  assert.deepEqual(player.events, []);
  now += 5_000;
  town.accept(command("ping"), player.socket);
  assert.deepEqual(player.events, [{ action: "reset" }]);
});

test("Square-to-PMDO entry requires server-authoritative rescue-base proximity", async () => {
  let now = 1000;
  const town = new DungeonTownPresence(() => now);
  const player = actor(110);
  const commandFor = (action: string, extra: Record<string, unknown> = {}) =>
    town.accept(command(action, extra), player.socket);
  try {
    commandFor("join");
    await Promise.resolve();
    assert.equal(player.events.at(-1)?.action, "welcome");
    commandFor("enter-ground"); // Cannot enter remotely from the plaza spawn.
    assert.equal(player.events.some(event => event.action === "ground-entry"), false);
    assert.equal(town.hasGroundEntry(player.socket.owner, 110), false);
    // A client cannot supply a fake position to bypass the distance check.
    commandFor("enter-ground", { x: 3, y: 41 });
    assert.equal(player.events.some(event => event.action === "ground-entry"), false);
  } finally {
    commandFor("leave");
  }

  const base = actor(111);
  const map = new DungeonTownPresence(() => now);
  map.accept(command("join"), base.socket);
  await Promise.resolve();
  const send = (direction: "n" | "e" | "s" | "w") => {
    now += 150;
    map.accept(command("move", { direction }), base.socket);
  };
  try {
    // The entrance is at the west edge of the same horizontal plaza route.
    for (let i = 0; i < 61; i++) send("w");
    const current = [...base.events].reverse().find(event => event.action === "avatar");
    const position = current?.avatar as { x: number; y: number } | undefined;
    assert.ok(position && position.x <= 5 && position.y === 40);
    now += 500;
    map.accept(command("enter-ground"), base.socket);
    assert.deepEqual(base.events.at(-1), { action: "ground-entry", mapId: "base_camp" });
    assert.equal(map.hasGroundEntry(base.socket.owner, 111), true);
    assert.equal(map.hasGroundEntry(base.socket.owner, 110), false);
    now += 20_001;
    assert.equal(map.hasGroundEntry(base.socket.owner, 111), false);
  } finally {
    map.accept(command("leave"), base.socket);
  }
});

test("Square reports only persistent server story unlocks, including refresh on rejoin",async()=>{
  const town=new DungeonTownPresence();
  const events:Record<string,unknown>[]=[];
  let stage=2;
  const socket:TownSocket={
    owner:{},playerId:2501,live:()=>true,
    send:e=>events.push(e),
    loadAvatar:async()=>({name:"Rescatista",species:25}),
    loadStoryProgress:async()=>stage,
  };
  const send=(action:string)=>town.accept(command(action),socket);
  try{
    send("join");
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(events.find(e=>e.action==="story-progress"),{
      action:"story-progress",unlockedStageIndex:2,stageId:"mt-steel",completed:false,
    });
    stage=3;
    send("join");
    await new Promise(resolve=>setImmediate(resolve));
    const latest=events.filter(e=>e.action==="story-progress").at(-1);
    assert.deepEqual(latest,{
      action:"story-progress",unlockedStageIndex:3,stageId:"sinister-woods",completed:false,
    });
  }finally{send("leave");}
});
test("Square never fabricates progress when persistence is unavailable or invalid",async()=>{
  const town=new DungeonTownPresence();
  const events:Record<string,unknown>[]=[];
  const socket:TownSocket={owner:{},playerId:2502,live:()=>true,
    send:event=>events.push(event),
    loadAvatar:async()=>({name:"Rescatista",species:25}),
    loadStoryProgress:async()=>99,
  };
  town.accept(command("join"),socket);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.some(e=>e.action==="story-progress"),false);
  town.accept(command("leave"),socket);
});

test("last story chapter remains distinct from the server-confirmed epilogue",async()=>{
  const town=new DungeonTownPresence();
  const events:Record<string,unknown>[]=[];
  let stage=18;
  const socket:TownSocket={owner:{},playerId:2510,live:()=>true,
    send:event=>events.push(event),
    loadAvatar:async()=>({name:"Rescatista",species:25}),
    loadStoryProgress:async()=>stage,
  };
  try{
    town.accept(command("join"),socket);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(events.filter(e=>e.action==="story-progress").at(-1),{
      action:"story-progress",unlockedStageIndex:18,stageId:"sky-tower-summit",
      completed:false,
    });
    stage=19;
    town.accept(command("join"),socket);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(events.filter(e=>e.action==="story-progress").at(-1),{
      action:"story-progress",unlockedStageIndex:19,stageId:"sky-tower-summit",
      completed:true,
    });
  }finally{town.accept(command("leave"),socket);}
});

test("an uncompleted Caterpie rescue cannot join the shared Pokémon Square", async () => {
  let now = 1000;
  let checkpoint = 0;
  const town = new DungeonTownPresence(() => now);
  const events: Record<string, unknown>[] = [];
  const socket: TownSocket = {
    owner: {}, playerId: 6039,
    live: () => true,
    send: event => events.push(event),
    loadAvatar: async () => ({name:"Chispita", species:25}),
    loadStoryProgress: async () => checkpoint,
  };
  const send = (action:string) => town.accept(command(action),socket);
  try {
    send("join");
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(events.at(-1),
      {action:"story-prerequisite",stageId:"tiny-woods"});
    assert.equal(events.some(event => event.action === "welcome"), false);
    checkpoint = 1;
    now += 5000;
    send("join");
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(events.at(-1),{action:"story-prerequisite",sceneId:"caterpie-reunion"});
    assert.equal(events.some(event => event.action === "welcome"), false);
    // Without a persisted flag loader, first-time visitors must fail closed.
    socket.loadStoryFlags=async()=>new Set(["rescue.caterpie.reunion"]);
    now += 5000;
    send("join");
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(events.some(event => event.action === "welcome"), true);
    assert.equal(events.some(event => event.action === "story-progress" &&
      event.unlockedStageIndex === 1), true);
  } finally { send("leave"); }
});

test("Square rejects an unseen first reunion and permits only server-confirmed participants", async () => {
  let now=1000;
  const town=new DungeonTownPresence(()=>now);
  const events:Record<string,unknown>[]=[];
  let checkpoint=1;
  let seen=false;
  const socket:TownSocket={
    owner:{},playerId:6040,live:()=>true,
    send:event=>events.push(event),
    loadAvatar:async()=>({name:"Chispita",species:25}),
    loadStoryProgress:async()=>checkpoint,
    loadStoryFlags:async()=>new Set(seen?["rescue.caterpie.reunion"]:[]),
  };
  const cmd=(action:string)=>town.accept(command(action),socket);
  try {
    cmd("join");
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(events.at(-1),
      {action:"story-prerequisite",sceneId:"caterpie-reunion"});
    assert.equal(events.some(event=>event.action==="welcome"),false);
    seen=true;
    now+=5_000; // Respect the server's join cooldown after a denied attempt.
    cmd("join");
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(events.some(event=>event.action==="welcome"),true);
  } finally {cmd("leave");}

  const veteran=new DungeonTownPresence(()=>1000);
  const laterEvents:Record<string,unknown>[]=[];
  checkpoint=3;
  const later:TownSocket={
    ...socket,owner:{},playerId:6041,
    send:event=>laterEvents.push(event),
    loadStoryProgress:async()=>checkpoint,
  };
  try {
    veteran.accept(command("join"),later);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(laterEvents.some(event=>event.action==="welcome"),true);
  } finally {veteran.accept(command("leave"),later);}
});

test("Square revokes current visitor and rejects persisted fugitives on new sessions",async()=>{
  const {FUGITIVE_DEPARTURE_FLAGS}=await import("../src/shared/pmdo-story-flags.js");
  let now=1000, checkpoint=8;
  let flags=new Set<string>();
  const town=new DungeonTownPresence(()=>now), player=actor(999);
  player.socket.loadStoryProgress=async()=>checkpoint;
  player.socket.loadStoryFlags=async()=>new Set(flags);
  const settle=()=>new Promise<void>(resolve=>setImmediate(resolve));
  try{
    town.accept(command("join"),player.socket);await settle();
    assert.ok(player.events.some(event=>event.action==="welcome"));
    flags=new Set(FUGITIVE_DEPARTURE_FLAGS);
    town.revokePlayer(player.socket.playerId,player.socket.owner);
    town.accept(command("ping"),player.socket);
    assert.equal(player.events.at(-1)?.action,"reset");
    now+=5000;
    town.accept(command("join"),player.socket);await settle();
    assert.equal(player.events.at(-1)?.action,"unavailable");
    checkpoint=15;now+=5000;
    town.accept(command("join"),player.socket);await settle();
    assert.ok(player.events.slice(-2).some(event=>event.action==="welcome"));
  }finally{town.accept(command("leave"),player.socket);}
});
