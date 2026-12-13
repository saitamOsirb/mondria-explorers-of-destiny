import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PmdoGroundPresence } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/pmdo-ground-presence.js";
import { PMDO_GROUND_DEFINITIONS } from "../src/shared/pmdo-ground-map-snapshot.js";
import { DungeonTownPresence, TOWN_TERRAIN } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/town-presence.js";

test("walking onto a verified PMDO exit changes map once and preserves return route", async () => {
  let now = 1000;
  const definitions = PMDO_GROUND_DEFINITIONS.map(map =>
    map.terrain.id === "base_camp" ? { ...map, spawn: { x: 1, y: 32 } } : map);
  const presence = new PmdoGroundPresence(definitions, () => now);
  const events: Record<string, unknown>[] = [];
  const socket = { owner: {}, playerId: 992, live: () => true,
    loadAvatar: async () => ({ name: "Traveler", species: 25 }),
    send: (event: Record<string, unknown>) => events.push(event) };
  const send = (action: string, extra: Record<string, unknown> = {}) =>
    presence.accept(JSON.stringify({ kind: "pmdo-ground", version: 1, action, ...extra }), socket);
  send("join");
  await Promise.resolve();
  assert.equal(presence.world.join(992, "base_camp")?.mapId, "base_camp");
  send("move", { direction: "w" });
  assert.deepEqual(presence.world.join(992, "base_camp"),
    { id: 992, mapId: "guild_path", x: 49, y: 64 });
  assert.equal(events.at(-1)?.action, "welcome");
  assert.equal(events.at(-1)?.mapId, "guild_path");
  assert.equal(events.filter(event => event.action === "welcome").length, 2);
  now += 150;
  send("move", { direction: "n" });
  assert.equal(presence.world.join(992, "base_camp")?.mapId, "guild_path");
  now += 450;
  send("interact", { portalId: "East_Exit" });
  assert.deepEqual(presence.world.join(992, "base_camp"),
    { id: 992, mapId: "base_camp", x: 1, y: 32 });
  send("leave");
});

test("square authorizes the PMDO entry only upon reaching the real west doorway", async () => {
  let now = 1000;
  const town = new DungeonTownPresence(() => now);
  const events: Record<string, unknown>[] = [];
  const socket = { owner: {}, playerId: 993, live: () => true,
    loadAvatar: async () => ({ name: "Traveler", species: 25 }),
    send: (event: Record<string, unknown>) => events.push(event) };
  const send = (action: string, extra: Record<string, unknown> = {}) =>
    town.accept(JSON.stringify({ kind: "town-presence", version: 1, action, ...extra }), socket);
  send("join");
  await Promise.resolve();
  assert.equal(town.hasGroundEntry(socket.owner, 993), false);
  for (let i = 0; i < 61; i++) {
    now += 150;
    send("move", { direction: "w" });
  }
  assert.equal(town.hasGroundEntry(socket.owner, 993), false);
  now += 150;
  send("move", { direction: "s" });
  assert.equal(town.hasGroundEntry(socket.owner, 993), true);
  assert.deepEqual(events.at(-1), { action: "ground-entry", mapId: "base_camp" });
  send("leave");
});

test("all four Square paths are reachable and the northern passage opens expeditions", async () => {
  const gates = [
    { x: 0, y: 40, mapId: "base_camp" },
    { x: 119, y: 40, mapId: "base_camp_2" },
    { x: 64, y: 0, mapId: null },
    { x: 66, y: 89, mapId: "base_camp_2" },
  ] as const;
  const directions = [
    { dx: 1, dy: 0, name: "e" }, { dx: -1, dy: 0, name: "w" },
    { dx: 0, dy: 1, name: "s" }, { dx: 0, dy: -1, name: "n" },
  ] as const;
  const routeTo = (tx: number, ty: number): string[] => {
    const queue: { x: number; y: number; path: string[] }[] =
      [{ x: 64, y: 40, path: [] }];
    const seen = new Set(["64,40"]);
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i]!;
      if (current.x === tx && current.y === ty) return current.path;
      for (const step of directions) {
        const x = current.x + step.dx, y = current.y + step.dy;
        const key = x + "," + y;
        if (TOWN_TERRAIN[y]?.[x] !== "." || seen.has(key)) continue;
        seen.add(key);
        queue.push({ x, y, path: [...current.path, step.name] });
      }
    }
    throw new Error("Unreachable Square exit at " + tx + "," + ty);
  };
  for (const [index, gate] of gates.entries()) {
    let now = 1000;
    const town = new DungeonTownPresence(() => now);
    const events: Record<string, unknown>[] = [];
    const socket = { owner: {}, playerId: 1200 + index, live: () => true,
      loadAvatar: async () => ({ name: "Explorer", species: 25 }),
      send: (event: Record<string, unknown>) => events.push(event) };
    const send = (action: string, extra: Record<string, unknown> = {}) =>
      town.accept(JSON.stringify({ kind: "town-presence", version: 1, action, ...extra }), socket);
    send("join");
    await Promise.resolve();
    assert.equal(town.groundEntryMap(socket.owner, socket.playerId), null);
    for (const direction of routeTo(gate.x, gate.y)) {
      now += 150;
      send("move", { direction });
    }
    assert.equal(town.groundEntryMap(socket.owner, socket.playerId), gate.mapId);
    assert.deepEqual(events.at(-1), gate.mapId === null
      ? { action: "expedition-entry" }
      : { action: "ground-entry", mapId: gate.mapId });
    assert.equal(town.groundEntryMap({}, socket.playerId), null);
    send("leave");
  }
});

test("PMDO starts at the server-selected boundary destination, not a client-provided map", async () => {
  const server = new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS);
  const events: Record<string, unknown>[] = [];
  const socket = { owner: {}, playerId: 1900, entryMapId: "base_camp_2",
    live: () => true, loadAvatar: async () => ({ name: "Explorer", species: 25 }),
    send: (event: Record<string, unknown>) => events.push(event) };
  server.accept(JSON.stringify({ kind: "pmdo-ground", version: 1, action: "join" }), socket);
  await Promise.resolve();
  assert.deepEqual(server.world.join(1900, "base_camp"),
    { id: 1900, mapId: "base_camp_2", x: 1, y: 72 });
  assert.equal(events.at(-1)?.mapId, "base_camp_2");
  server.accept(JSON.stringify({ kind: "pmdo-ground", version: 1, action: "leave" }), socket);
});

test("original PMDO source tiles activate exits, not arrival markers", () => {
  const cases = [
    { mapId: "base_camp", marker: [1, 32], direction: "w", destination: "guild_path",
      arrival: [49, 64] },
    { mapId: "base_camp", marker: [61, 32], direction: "e", destination: "base_camp_2",
      arrival: [1, 72] },
    { mapId: "guild_path", marker: [49, 64], direction: "e", destination: "base_camp",
      arrival: [1, 32] },
    { mapId: "guild_path", marker: [31, 25], direction: "n", destination: "guild_hut",
      arrival: [24, 36] },
    { mapId: "guild_hut", marker: [24, 36], direction: "s", destination: "guild_path",
      arrival: [31, 26] },
    { mapId: "post_office", marker: [24, 36], direction: "s", destination: "base_camp_2",
      arrival: [52, 22] },
    { mapId: "luminous_spring", marker: [37, 73], direction: "s",
      destination: "base_camp_2", arrival: [20, 1] },
  ] as const;
  for (const [i, entry] of cases.entries()) {
    const definitions = PMDO_GROUND_DEFINITIONS.map(map =>
      map.terrain.id === entry.mapId
        ? { ...map, spawn: { x: entry.marker[0], y: entry.marker[1] } }
        : map);
    const presence = new PmdoGroundPresence(definitions);
    const id = 2200 + i;
    assert.equal(presence.world.join(id, entry.mapId)?.mapId, entry.mapId);
    assert.equal(presence.world.enterOnStep(id), null,
      "Arrival must not itself teleport: " + entry.mapId);
    presence.world.move(id, entry.direction);
    const transitioned = presence.world.enterOnStep(id);
    assert.deepEqual(transitioned, {
      id, mapId: entry.destination, x: entry.arrival[0], y: entry.arrival[1],
    }, "Wrong source boundary: " + entry.mapId);
    presence.world.leave(id);
  }
});

test("source PMDO pixel colliders map exactly onto registered tile trigger bounds", () => {
  type Bounds = { minX:number; maxX:number; minY:number; maxY:number };
  const source = JSON.parse(readFileSync(
    new URL("../fixtures/source-exit-colliders.json", import.meta.url),
    "utf8")) as {
      entries: {mapId:string; event:string;
        pixel:{X:number;Y:number;Width:number;Height:number};touch:Bounds}[]
    };
  assert.equal(source.entries.length, 7);
  for (const entry of source.entries) {
    const b=entry.pixel;
    const fromPixels:Bounds = {
      minX: Math.floor(b.X/8),
      maxX: Math.ceil((b.X+b.Width)/8)-1,
      minY: Math.floor(b.Y/8),
      maxY: Math.ceil((b.Y+b.Height)/8)-1,
    };
    assert.deepEqual(entry.touch,fromPixels,
      "GroundObject pixel-to-tile bounds mismatch: "+entry.mapId+"/"+entry.event);
    const map=PMDO_GROUND_DEFINITIONS.find(m=>m.terrain.id===entry.mapId);
    const portal=map?.portals.find(p=>p.id===entry.event);
    assert.deepEqual(portal?.touch,entry.touch,
      "Registered source trigger changed: "+entry.mapId+"/"+entry.event);
  }
});


test("authenticated player walks from the actual Base Camp spawn to Base Town and back", async () => {
  let now=1000;
  const presence=new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS,()=>now);
  const events:Record<string,unknown>[]=[];
  const socket={owner:{},playerId:39101,live:()=>true,
    loadAvatar:async()=>({name:"Hero",species:25}),
    loadStoryProgress:async()=>1,
    loadNpcFlags:async()=>new Set(["rescue.caterpie.reunion"]),
    send:(event:Record<string,unknown>)=>events.push(event)};
  const send=(action:string,extra:Record<string,unknown>={})=>
    presence.accept(JSON.stringify({version:1,kind:"pmdo-ground",action,...extra}),socket);
  try{
    send("join");
    await new Promise<void>(resolve=>setImmediate(resolve));
    assert.deepEqual(presence.world.join(socket.playerId,"base_camp"),
      {id:socket.playerId,mapId:"base_camp",x:31,y:32});
    for(let i=0;i<31;i++){now+=150;send("move",{direction:"e"});}
    assert.deepEqual(presence.world.join(socket.playerId,"base_camp"),
      {id:socket.playerId,mapId:"base_camp_2",x:1,y:72});
    assert.equal(events.at(-1)?.action,"welcome");
    assert.equal(events.at(-1)?.mapId,"base_camp_2");
    assert.equal(presence.world.occupants("base_camp").length,0);
    now+=150;send("move",{direction:"e"});
    assert.equal(presence.world.join(socket.playerId,"base_camp")?.mapId,"base_camp_2");
    now+=150;send("move",{direction:"w"});
    assert.deepEqual(presence.world.join(socket.playerId,"base_camp"),
      {id:socket.playerId,mapId:"base_camp",x:61,y:32});
    assert.equal(events.filter(e=>e.action==="welcome").length,3);
    assert.equal(presence.world.occupants("base_camp_2").length,0);
  }finally{send("leave");}
});
