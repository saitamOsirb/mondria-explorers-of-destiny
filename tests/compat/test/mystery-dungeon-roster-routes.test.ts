import assert from "node:assert/strict";
import test from "node:test";
import {
  ClientOpcode, ServerOpcode, LegacyPacketWriter, LegacyPacketReader, OpcodeRouter,
} from "../src/mondria-chronicles/protocol/index.js";
import { ServerSession } from "../src/mondria-chronicles/session/server-session.js";
import { registerMysteryDungeonRosterRoutes, decodeDungeonReadRequest } from "../src/mondria-chronicles/modes/mystery-dungeon/roster-routes.js";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";

import { createDungeonPresence as makeTestDungeonPresence } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/create-dungeon-presence.js";
import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const POKEMON = {
  individualId: "113daf46-93cb-44b1-885f-ff87d16cd2a0",
  species: "Pikachu", pokedexNumber: 25, formKey: null,
  worldLevel: 72, shiny: false, location: "party", position: 0,
};

function authenticated(playerId = 64) {
  const session = new ServerSession(1, "test");
  session.beginAuthentication();
  session.authenticate(playerId);
  return session;
}
function request(router, session, value) {
  const writer = new LegacyPacketWriter(ClientOpcode.MysteryDungeonCommandV1)
    .writeString(JSON.stringify(value));
  router.dispatch(ClientOpcode.MysteryDungeonCommandV1, session, writer.finishBody().subarray(1));
}
function response(frame) {
  assert.equal(frame[4], ServerOpcode.MysteryDungeonEventV1);
  return JSON.parse(new LegacyPacketReader(frame.subarray(5)).readString());
}
const command = requestId => ({ version: 1, kind: "roster", requestId });
const nextTick = () => new Promise(resolve => setImmediate(resolve));

test("Dungeon socket roster is read-only, authenticated, and waits for a fresh world save", async () => {
  const calls = [], packets = [], router = new OpcodeRouter();
  const session = authenticated();
  const anonymous = new ServerSession(2, "test");
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: { async listOwned(playerId) {
      calls.push(["roster", playerId]);
      return [POKEMON];
    }, async resume(playerId) { calls.push(["resume", playerId]); return null; } },
    async syncWorldPlayer(playerId) { calls.push(["save", playerId]); },
    isActive: s => s === session,
    send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, anonymous, command("anonymous"));
  request(router, session, { ...command("invalid"), playerId: 999 });
  request(router, session, command("valid1"));
  await nextTick();
  assert.deepEqual(calls, [["save", 64], ["roster", 64], ["resume", 64]]);
  assert.deepEqual(response(packets[0]), {
    version: 1, kind: "roster", requestId: "valid1", ok: true, roster: [POKEMON], savedRun: null,
  });
  request(router, session, { version: 1, kind: "begin", requestId: "write1" });
  request(router, session, { version: 1, kind: "action", requestId: "write2" });
  await nextTick();
  assert.equal(packets.length, 1);
});

test("Dungeon roster throttles repeat calls and rejects missing persistence", async () => {
  const packets = [], router = new OpcodeRouter(), session = authenticated();
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: null,
    async syncWorldPlayer() { throw new Error("must-not-run"); },
    isActive: s => s === session, send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, command("no-db"));
  request(router, session, command("spam"));
  assert.deepEqual(response(packets[0]), {
    version: 1, kind: "roster", requestId: "no-db", ok: false, error: "UNAVAILABLE",
  });
  assert.equal(response(packets[1]).error, "RATE_LIMITED");
});

test("Dungeon ignores a disconnected socket after the save barrier", async () => {
  let release;
  const barrier = new Promise(resolve => { release = resolve; });
  const calls = [], packets = [], router = new OpcodeRouter();
  const session = authenticated();
  let active = true;
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: { async listOwned() { calls.push("roster"); return []; },
      async resume() { calls.push("resume"); return null; } },
    async syncWorldPlayer() { calls.push("save"); await barrier; },
    isActive: s => s === session && active,
    send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, command("before-logout"));
  active = false;
  release();
  await nextTick();
  assert.deepEqual(calls, ["save"]);
  assert.equal(packets.length, 0);
});

test("Dungeon fails closed if world writes cannot be synchronized", async () => {
  const packets = [], router = new OpcodeRouter(), session = authenticated();
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: { async listOwned() { throw new Error("must-not-run"); },
      async resume() { throw new Error("must-not-run"); } },
    async syncWorldPlayer() { throw new Error("save unavailable"); },
    isActive: s => s === session, send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, command("sync1"));
  await nextTick();
  assert.equal(response(packets[0]).error, "UNAVAILABLE");
});

test("Dungeon roster can resume only a fog-filtered, read-only view", async () => {
  const packets = [], router = new OpcodeRouter(), session = authenticated();
  const run = beginSkyDungeon({ runId: "85a84b74-7223-4053-844d-8c320cd16d3e",
    seed: 9812, floors: 3, pokemon: { individualId: POKEMON.individualId, speciesId: 25 } });
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: { async listOwned() { return [POKEMON]; }, async resume() { return run; } },
    async syncWorldPlayer() {},
    isActive: s => s === session, send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, command("resume1"));
  await nextTick();
  const reply = response(packets[0]);
  assert.equal(reply.ok, true);
  assert.equal(reply.savedRun.runId, run.runId);
  assert.equal(reply.savedRun.floor.rows.length, run.floor.height);
  assert.ok(reply.savedRun.floor.rows.some(row => row.includes("?")));
  for (const forbidden of ["seed", "rooms", "traps", "groundItems"]) {
    assert.equal(JSON.stringify(reply).includes(forbidden), false);
  }
});

test("Dungeon still lists owned Pokémon when historical run resumption fails", async () => {
  const packets = [], router = new OpcodeRouter(), session = authenticated();
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: { async listOwned() { return [POKEMON]; },
      async resume() { throw new Error("invalid-snapshot"); } },
    async syncWorldPlayer() {},
    isActive: s => s === session, send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, command("broken1"));
  await nextTick();
  const reply = response(packets[0]);
  assert.equal(reply.ok, true);
  assert.deepEqual(reply.roster, [POKEMON]);
  assert.equal(reply.savedRun, null);
  assert.equal(reply.resumeError, true);
});

test("Dungeon preflight verifies the authenticated owner's selected UUID without starting runs", async () => {
  const router = new OpcodeRouter(), session = authenticated();
  const packets = [], calls = [], fence = new DungeonWorldActionFence();
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: {
      async listOwned() { throw new Error("roster must not load"); },
      async resume() { throw new Error("resume must not load"); },
      async checkAdmission(playerId, individualId) {
        calls.push(["check", playerId, individualId]);
        return { eligible: true };
      },
    },
    admissionFence: fence,
    async syncWorldPlayer(playerId) { calls.push(["save", playerId]); },
    isActive: s => s === session, send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, { version: 1, kind: "admission-check",
    requestId: "spoof", individualId: POKEMON.individualId, playerId: 1000 });
  request(router, session, { version: 1, kind: "admission-check",
    requestId: "bad", individualId: "party-slot-0" });
  assert.equal(packets.length, 0);
  request(router, session, { version: 1, kind: "admission-check",
    requestId: "valid", individualId: POKEMON.individualId });
  assert.equal(fence.isLocked(64), true, "temporary fence begins before the async save");
  await nextTick();
  assert.deepEqual(calls, [["save", 64], ["check", 64, POKEMON.individualId]]);
  assert.deepEqual(response(packets[0]), { version: 1, kind: "admission-check",
    requestId: "valid", ok: true, eligible: true });
  assert.equal(fence.isLocked(64), false, "preflight must not retain a durable lease");
});

test("Dungeon preflight denies an active run and maps revoked ownership safely", async () => {
  const replyFor = async checkAdmission => {
    const router = new OpcodeRouter(), session = authenticated();
    const packets = [], fence = new DungeonWorldActionFence();
    registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
      repository: { async listOwned() { return []; }, async resume() { return null; },
        checkAdmission },
      admissionFence: fence, async syncWorldPlayer() {},
      isActive: s => s === session, send: packet => packets.push(packet),
    }, makeTestDungeonPresence(), testProjectDungeonView);
    request(router, session, { version: 1, kind: "admission-check",
      requestId: "check", individualId: POKEMON.individualId });
    await nextTick();
    assert.equal(fence.isLocked(64), false);
    return response(packets[0]);
  };
  assert.deepEqual(await replyFor(async () => ({ eligible: false, reason: "RUN_ACTIVE" })),
    { version: 1, kind: "admission-check", requestId: "check",
      ok: true, eligible: false, reason: "RUN_ACTIVE" });
  assert.deepEqual(await replyFor(async () => {
    throw new Error("dungeon-pokemon-not-owned-or-ambiguous");
  }), { version: 1, kind: "admission-check", requestId: "check",
    ok: false, error: "NOT_OWNED" });
});

test("Preflight releases only its session lease after disconnect while saving", async () => {
  const router = new OpcodeRouter(), session = authenticated();
  const fence = new DungeonWorldActionFence(), packets = [];
  let unblock;
  const waiting = new Promise(resolve => { unblock = resolve; });
  let active = true, dbCalls = 0;
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: {
      async listOwned() { return []; }, async resume() { return null; },
      async checkAdmission() { dbCalls++; return { eligible: true }; },
    },
    admissionFence: fence,
    async syncWorldPlayer() { await waiting; },
    isActive: s => s === session && active,
    send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, { version: 1, kind: "admission-check",
    requestId: "pending", individualId: POKEMON.individualId });
  assert.equal(fence.isOwner(64, session), true);
  active = false;
  assert.equal(fence.release(64, session), true);
  const replacement = authenticated();
  assert.equal(fence.reserve(64, replacement), true);
  unblock();
  await nextTick();
  assert.equal(dbCalls, 0);
  assert.equal(packets.length, 0);
  assert.equal(fence.isOwner(64, replacement), true,
    "old session's finally must not clear the replacement");
});

test("Dungeon rejects preflight before reservation when main-world story is busy", async () => {
  const router = new OpcodeRouter(), session = authenticated();
  const fence = new DungeonWorldActionFence(), packets = [];
  let synced = 0;
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => false, onReserved: () => { throw new Error("must-not-reserve"); },
    admissionFence: fence,
    repository: { async listOwned() { return []; }, async resume() { return null; },
      async checkAdmission() { throw new Error("must-not-query"); } },
    async syncWorldPlayer() { synced++; },
    isActive: s => s === session, send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, { version: 1, kind: "admission-check",
    requestId: "busy-world", individualId: POKEMON.individualId });
  assert.deepEqual(response(packets[0]), { version: 1, kind: "admission-check",
    requestId: "busy-world", ok: false, error: "WORLD_BUSY" });
  assert.equal(synced, 0);
  assert.equal(fence.isLocked(64), false);
});

test("Dungeon discards already queued movement and rechecks world idle after save", async () => {
  const router = new OpcodeRouter(), session = authenticated();
  const fence = new DungeonWorldActionFence(), packets = [], steps = [];
  let idle = true;
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => idle,
    onReserved: playerId => {
      assert.equal(fence.isLocked(playerId), true);
      steps.push("discard-queued-movement");
    },
    admissionFence: fence,
    repository: { async listOwned() { return []; }, async resume() { return null; },
      async checkAdmission() { steps.push("db"); return { eligible: true }; } },
    async syncWorldPlayer() {
      steps.push("save");
      idle = false;
    },
    isActive: s => s === session, send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, { version: 1, kind: "admission-check",
    requestId: "world-became-busy", individualId: POKEMON.individualId });
  await nextTick();
  assert.deepEqual(steps, ["discard-queued-movement", "save"]);
  assert.deepEqual(response(packets[0]), { version: 1, kind: "admission-check",
    requestId: "world-became-busy", ok: false, error: "WORLD_BUSY" });
  assert.equal(fence.isLocked(64), false);
});

test("Optional experimental gameplay dispatcher only sees authenticated socket commands", async () => {
  const router = new OpcodeRouter(), session = authenticated();
  const stranger = authenticated(999), calls = [], packets = [];
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: null,
    async syncWorldPlayer() { throw new Error("must-not-run"); },
    isActive: current => current === session,
    send: packet => packets.push(packet),
    onActiveCommand(current, raw) {
      calls.push([current, JSON.parse(raw).kind]);
      return JSON.parse(raw).kind === "start";
    },
  }, makeTestDungeonPresence(), testProjectDungeonView);
  const start = { version: 1, kind: "start", requestId: "s1",
    individualId: POKEMON.individualId };
  request(router, stranger, start);
  request(router, session, start);
  assert.deepEqual(calls, [[session, "start"]]);
  assert.equal(packets.length, 0, "Live dispatcher owns the response");
  request(router, session, command("roster_1"));
  await nextTick();
  assert.equal(calls.length, 2, "Read-only commands still enter the roster router");
  assert.equal(response(packets[0]).error, "UNAVAILABLE");
});

test("Roster reads cannot save world state while Dungeon owns the player lease", () => {
  const router = new OpcodeRouter(), session = authenticated();
  const fence = new DungeonWorldActionFence(), packets = [];
  let saved = 0;
  registerMysteryDungeonRosterRoutes(router, {
    admissionFence: fence,
    isWorldIdle: () => true, onReserved: () => {},
    repository: { async listOwned() { throw new Error("must-not-read"); },
      async resume() { throw new Error("must-not-resume"); } },
    async syncWorldPlayer() { saved++; },
    isActive: current => current === session,
    send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  assert.equal(fence.reserve(64, session), true);
  assert.equal(fence.activate(64, session), true);
  request(router, session, command("r1"));
  assert.equal(response(packets[0]).error, "BUSY");
  assert.equal(saved, 0);
  assert.equal(fence.isOwner(64, session), true);
  fence.release(64, session);
});

test("authenticated roster includes the server-cleared story prefix for the opening", async () => {
  const packets = [], router = new OpcodeRouter(), session = authenticated(84);
  const requested = [];
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    repository: {
      async listOwned(playerId) { requested.push(["roster", playerId]); return [POKEMON]; },
      async resume() { return null; },
      async getStarter() { return { individualId: POKEMON.individualId, nickname: "Chispita" }; },
      async getStoryUnlockedIndex(playerId) { requested.push(["checkpoint", playerId]); return 0; },
    },
    async syncWorldPlayer() {},
    isActive: active => active === session,
    send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, command("first-rescue"));
  await nextTick();
  const event = response(packets[0]);
  assert.equal(event.ok, true);
  assert.equal(event.unlockedStageIndex, 0);
  assert.equal(event.starter.nickname, "Chispita");
  assert.deepEqual(requested, [["roster", 84], ["checkpoint", 84]]);
});

test("legacy reunion command is read-only even after the player's real Tiny Woods clear", async () => {
  const packets = [], router = new OpcodeRouter(), session = authenticated(84);
  const fence = new DungeonWorldActionFence();
  const flags = new Set();
  let checkpoint = 0;
  const writes = [];
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, onReserved: () => {},
    admissionFence: fence,
    repository: {
      async listOwned() { return [POKEMON]; },
      async resume() { return null; },
      async getStoryUnlockedIndex() { return checkpoint; },
      async getGroundStoryFlags() { return new Set(flags); },
      async grantGroundStoryFlag(playerId, flag) {
        writes.push([playerId, flag]);
        flags.add(flag);
        return true;
      },
    },
    async syncWorldPlayer() {},
    isActive: active => active === session,
    send: frame => packets.push(frame),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  const acknowledge = requestId => request(router, session, {
    version:1,kind:"rescue-story",requestId,sceneId:"caterpie-reunion",
  });
  acknowledge("reunion_locked");
  await nextTick();
  assert.deepEqual(response(packets.at(-1)), {
    version:1,kind:"rescue-story",requestId:"reunion_locked",
    ok:false,error:"STORY_LOCKED",
  });
  assert.deepEqual(writes, []);

  checkpoint = 1;
  // The read route limits each player's read requests to 500 ms.
  await new Promise(resolve => setTimeout(resolve, 550));
  acknowledge("reunion_cleared");
  await nextTick();
  assert.deepEqual(response(packets.at(-1)), {
    version:1,kind:"rescue-story",requestId:"reunion_cleared",
    ok:false,error:"STORY_LOCKED",
  });
  assert.deepEqual(writes, []);
  flags.add("rescue.caterpie.reunion");
  await new Promise(resolve => setTimeout(resolve,550));
  acknowledge("reunion_existing");
  await nextTick();
  assert.deepEqual(response(packets.at(-1)),{
    version:1,kind:"rescue-story",requestId:"reunion_existing",ok:true,seen:true,
  });
  assert.deepEqual(writes, []);
  assert.equal(fence.isLocked(84),false);
});

test("story flags cannot be forged through a generic authenticated socket command", () => {
  const base = {version:1,kind:"rescue-story",requestId:"reunion_valid",
    sceneId:"caterpie-reunion"};
  assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(base)), base);
  for(const spoofed of [
    {...base,playerId:999},{...base,sceneId:"sky-tower"},
    {...base,flag:"expedition.all"},{...base,action:"grant"},
    {...base,requestId:""},{...base,version:2},
  ]) assert.equal(decodeDungeonReadRequest(JSON.stringify(spoofed)),null);
});

test("authenticated direct Base Camp entry uses verified story state and real server spawn", async () => {
  const packets=[],router=new OpcodeRouter(),session=authenticated(91011);
  const flags=new Set(["rescue.caterpie.reunion"]);
  const checkpoint=1;
  registerMysteryDungeonRosterRoutes(router,{
    isWorldIdle:()=>true,onReserved:()=>{},
    repository:{
      async listOwned(){return [POKEMON];},
      async resume(){return null;},
      async getStarter(){return {individualId:POKEMON.individualId,nickname:"Chispita"};},
      async getStoryUnlockedIndex(){return checkpoint;},
      async getGroundStoryFlags(){return flags;},
    },
    async syncWorldPlayer(){},
    isActive:current=>current===session,
    send:packet=>packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router,session,{version:1,kind:"pmdo-ground",action:"join"});
  await nextTick();
  const welcomed=packets.map(response).find(event=>event.kind==="pmdo-ground"&&event.action==="welcome");
  assert.ok(welcomed);
  assert.equal(welcomed.mapId,"base_camp");
  assert.equal(welcomed.x,31);
  assert.equal(welcomed.y,32);
  request(router,session,{version:1,kind:"pmdo-ground",action:"leave"});
});

test("a forged Base Camp spawn cannot be accepted through direct join", async () => {
  const packets=[],router=new OpcodeRouter(),session=authenticated(91012);
  registerMysteryDungeonRosterRoutes(router,{
    isWorldIdle:()=>true,onReserved:()=>{},
    repository:{
      async listOwned(){return [POKEMON];},
      async resume(){return null;},
      async getStarter(){return {individualId:POKEMON.individualId,nickname:"Chispita"};},
      async getStoryUnlockedIndex(){return 1;},
      async getGroundStoryFlags(){return new Set(["rescue.caterpie.reunion"]);},
    },
    async syncWorldPlayer(){},isActive:current=>current===session,
    send:packet=>packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router,session,{version:1,kind:"pmdo-ground",action:"join",mapId:"guild_hut"});
  await nextTick();
  assert.equal(packets.some(packet=>response(packet).action==="welcome"),false);
});

test("disabled real Dungeon admission returns a correlated error instead of ignoring the start", () => {
  const packets = [], router = new OpcodeRouter(), session = authenticated(6400);
  registerMysteryDungeonRosterRoutes(router, {
    repository: null,
    isWorldIdle: () => true, onReserved: () => {},
    async syncWorldPlayer() {},
    isActive: s => s === session,
    send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, { version: 1, kind: "start",
    requestId: "solo_disabled", individualId: POKEMON.individualId,
    stageId: "tiny-woods" });
  assert.deepEqual(response(packets[0]), {
    version: 1, kind: "error", requestId: "solo_disabled",
    code: "FEATURE_DISABLED",
  });
  // Invalid stage IDs, identity spoofing and unsupported writes are not
  // interpreted as start commands, even while the opt-in controller is off.
  request(router, session, { version: 1, kind: "start",
    requestId: "invalid_stage", individualId: POKEMON.individualId,
    stageId: "fake-cave" });
  request(router, session, { version: 1, kind: "start",
    requestId: "spoofed_owner", individualId: POKEMON.individualId,
    stageId: "tiny-woods", playerId: 9999 });
  assert.equal(packets.length, 1);
});

test("enabled live controller retains ownership of valid start commands", () => {
  const packets = [], commands = [], router = new OpcodeRouter();
  const session = authenticated(6401);
  registerMysteryDungeonRosterRoutes(router, {
    repository: null,
    isWorldIdle: () => true, onReserved: () => {},
    async syncWorldPlayer() {},
    isActive: current => current === session,
    send: packet => packets.push(packet),
    onActiveCommand(current, raw) {
      const command = JSON.parse(raw);
      commands.push([current, command.kind, command.stageId]);
      return command.kind === "start";
    },
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, { version: 1, kind: "start",
    requestId: "solo_enabled", individualId: POKEMON.individualId,
    stageId: "tiny-woods" });
  assert.deepEqual(commands, [[session, "start", "tiny-woods"]]);
  assert.deepEqual(packets, []);
});

test("the real Dungeon capability is reported by the authenticated roster (not client flags)", async () => {
  for (const enabled of [false, true]) {
    const packets = [], router = new OpcodeRouter(), session = authenticated(7300 + Number(enabled));
    registerMysteryDungeonRosterRoutes(router, {
      repository: { async listOwned() { return [POKEMON]; },
        async resume() { return null; },
        async getStarter() { return { individualId: POKEMON.individualId, nickname: "Pika" }; },
        async getStoryUnlockedIndex() { return 0; } },
      isWorldIdle: () => true, onReserved: () => {},
      liveGameplayAvailable: enabled,
      async syncWorldPlayer() {},
      isActive: current => current === session,
      send: frame => packets.push(frame),
    }, makeTestDungeonPresence(), testProjectDungeonView);
    request(router, session, command("capability_" + String(enabled)));
    await nextTick();
    assert.equal(response(packets[0]).liveGameplayAvailable, enabled);
    assert.equal(response(packets[0]).roster[0].individualId, POKEMON.individualId);
  }
});

test("private cinematic WebSocket commands accept only known scene and valid ordered step", () => {
  const base = {version:1,kind:"rescue-cinematic",requestId:"scene_valid",
    sceneId:"caterpie-reunion"};
  const resume = {...base,action:"resume"};
  const advance = {...base,action:"advance",expectedStep:1};
  assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(resume)),resume);
  assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(advance)),advance);
  const arrival = {...advance,sceneId:"base-camp-arrival"};
  assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(arrival)),arrival);
  for(const invalid of [
    {...resume,expectedStep:0},{...resume,playerId:999},
    {...advance,flag:"rescue.caterpie.reunion"},{...advance,expectedStep:3},
    {...advance,expectedStep:-1},{...advance,expectedStep:1.5},
    {...advance,expectedStep:"1"},{...resume,sceneId:"sky-tower"},
    {...resume,action:"complete"},{...advance,actorId:"butterfree"},
  ]) assert.equal(decodeDungeonReadRequest(JSON.stringify(invalid)),null);
});

test("authenticated base arrival route uses the requested scene, not the reunion default", async()=>{
  const router=new OpcodeRouter(),session=authenticated(91022),packets=[],writes=[];
  const flags=new Set(["rescue.caterpie.reunion.step1","rescue.caterpie.reunion.step2","rescue.caterpie.reunion"]);
  registerMysteryDungeonRosterRoutes(router,{
    isWorldIdle:()=>true,onReserved:()=>{},admissionFence:new DungeonWorldActionFence(),
    repository:{
      async listOwned(){return [POKEMON];},
      async resume(){return null;},
      async getStoryUnlockedIndex(){return 1;},
      async getGroundStoryFlags(){return new Set(flags);},
      async grantGroundStoryFlag(id,flag){writes.push([id,flag]);flags.add(flag);return true;},
    },
    async syncWorldPlayer(){},isActive:active=>active===session,send:frame=>packets.push(frame),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router,session,{version:1,kind:"roster",requestId:"base_roster"});
  await nextTick();
  assert.equal(response(packets.at(-1)).baseArrivalPending,true);
  await new Promise(resolve=>setTimeout(resolve,550));
  const base={version:1,kind:"rescue-cinematic",sceneId:"base-camp-arrival"};
  request(router,session,{...base,requestId:"base_resume",action:"resume"});
  await nextTick();
  assert.deepEqual(response(packets.at(-1)).state,{sceneId:"base-camp-arrival",step:0,totalSteps:3,
    completed:false,shot:{place:"camp",speaker:"guide",take:0}});
  await new Promise(resolve=>setTimeout(resolve,550));
  request(router,session,{...base,requestId:"base_advance",action:"advance",expectedStep:0});
  await nextTick();
  assert.equal(response(packets.at(-1)).state.step,1);
  assert.deepEqual(writes,[[91022,"rescue.base.arrival.step1"]]);
});

test("Metapod roster projects only current chapter and defers scenes for saved runs", async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const previous=[...story.RESCUE_REUNION_STEP_FLAGS,...story.RESCUE_BASE_ARRIVAL_STEP_FLAGS,
    ...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS];
  const cases=[
    {checkpoint:3,flags:previous,expected:"metapod-briefing",resume:"none"},
    {checkpoint:3,flags:[...previous,...story.METAPOD_BRIEFING_FLAGS],expected:"meanies-rivalry",resume:"none"},
    {checkpoint:4,flags:[...previous,...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS],expected:"metapod-return",resume:"none"},
    {checkpoint:4,flags:previous,expected:null,resume:"none"},
    {checkpoint:3,flags:previous,expected:null,resume:"saved"},
    {checkpoint:3,flags:previous,expected:null,resume:"error"},
  ];
  for(const [i,scenario] of cases.entries()){
    const router=new OpcodeRouter(),session=authenticated(92000+i),packets=[];
    registerMysteryDungeonRosterRoutes(router,{
      isWorldIdle:()=>true,onReserved:()=>{},
      repository:{
        async listOwned(){return [POKEMON];},
        async resume(){
          if(scenario.resume==="error")throw Error("invalid-save");
          return scenario.resume==="saved"?beginSkyDungeon({
            runId:"550e8400-e29b-41d4-a716-446655440099",seed:401,stageId:"sinister-woods",
            pokemon:{individualId:POKEMON.individualId,speciesId:25}}):null;
        },
        async getStarter(){return {individualId:POKEMON.individualId,nickname:"Chispita"};},
        async getStoryUnlockedIndex(){return scenario.checkpoint;},
        async getGroundStoryFlags(){return new Set(scenario.flags);},
      },
      async syncWorldPlayer(){},isActive:current=>current===session,send:frame=>packets.push(frame),
    }, makeTestDungeonPresence(), testProjectDungeonView);
    request(router,session,command("metapod_"+i));
    await nextTick();
    const reply=response(packets.at(-1));
    assert.equal(reply.ok,true);
    assert.equal(reply.metapodCinematic,scenario.expected);
    assert.equal(reply.diglettCinematic,null);
    if(scenario.resume==="saved")assert.equal(reply.savedRun.dungeonId,"sinister-woods");
    if(scenario.resume==="error")assert.equal(reply.resumeError,true);
  }
  for(const sceneId of ["metapod-briefing","meanies-rivalry","metapod-return"]){
    const packet={version:1,kind:"rescue-cinematic",requestId:"metapod_valid",sceneId,action:"advance",expectedStep:1};
    assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(packet)),packet);
    assert.equal(decodeDungeonReadRequest(JSON.stringify({...packet,expectedStep:3})),null);
  }
});

test("Jumpluff roster projects only current chapter and defers scenes for saved runs", async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const previous=[...story.RESCUE_REUNION_STEP_FLAGS,...story.RESCUE_BASE_ARRIVAL_STEP_FLAGS,
    ...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS,
    ...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS,...story.METAPOD_RETURN_FLAGS];
  const cases=[
    {checkpoint:4,flags:previous,expected:"jumpluff-briefing",resume:"none"},
    {checkpoint:4,flags:[...previous,...story.JUMPLUFF_BRIEFING_FLAGS],expected:"shiftry-departure",resume:"none"},
    {checkpoint:5,flags:[...previous,...story.JUMPLUFF_BRIEFING_FLAGS,...story.SHIFTRY_DEPARTURE_FLAGS],expected:"jumpluff-return",resume:"none"},
    {checkpoint:5,flags:previous,expected:null,resume:"none"},
    {checkpoint:4,flags:previous,expected:null,resume:"saved"},
    {checkpoint:4,flags:previous,expected:null,resume:"error"},
  ];
  for(const [i,scenario] of cases.entries()){
    const router=new OpcodeRouter(),session=authenticated(93000+i),packets=[];
    registerMysteryDungeonRosterRoutes(router,{
      isWorldIdle:()=>true,onReserved:()=>{},
      repository:{
        async listOwned(){return [POKEMON];},
        async resume(){
          if(scenario.resume==="error")throw Error("invalid-save");
          return scenario.resume==="saved"?beginSkyDungeon({
            runId:"550e8400-e29b-41d4-a716-446655440099",seed:401,stageId:"silent-chasm",
            pokemon:{individualId:POKEMON.individualId,speciesId:25}}):null;
        },
        async getStarter(){return {individualId:POKEMON.individualId,nickname:"Chispita"};},
        async getStoryUnlockedIndex(){return scenario.checkpoint;},
        async getGroundStoryFlags(){return new Set(scenario.flags);},
      },
      async syncWorldPlayer(){},isActive:current=>current===session,send:frame=>packets.push(frame),
    }, makeTestDungeonPresence(), testProjectDungeonView);
    request(router,session,command("jumpluff_"+i));
    await nextTick();
    const reply=response(packets.at(-1));
    assert.equal(reply.ok,true);
    assert.equal(reply.jumpluffCinematic,scenario.expected);
    assert.equal(reply.metapodCinematic,null);
    if(scenario.resume==="saved")assert.equal(reply.savedRun.dungeonId,"silent-chasm");
    if(scenario.resume==="error")assert.equal(reply.resumeError,true);
  }
  for(const sceneId of ["jumpluff-briefing","shiftry-departure","jumpluff-return"]){
    const packet={version:1,kind:"rescue-cinematic",requestId:"jumpluff_valid",sceneId,action:"advance",expectedStep:1};
    assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(packet)),packet);
    assert.equal(decodeDungeonReadRequest(JSON.stringify({...packet,expectedStep:3})),null);
  }
});

test("Shiftry roster projects only current chapter and defers scenes for saved runs", async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const previous=[...story.RESCUE_REUNION_STEP_FLAGS,...story.RESCUE_BASE_ARRIVAL_STEP_FLAGS,
    ...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS,
    ...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS,...story.METAPOD_RETURN_FLAGS,...story.JUMPLUFF_BRIEFING_FLAGS,...story.SHIFTRY_DEPARTURE_FLAGS,...story.JUMPLUFF_RETURN_FLAGS];
  const cases=[
    {checkpoint:7,flags:previous,expected:"shiftry-return",resume:"none"},
    {checkpoint:7,flags:[...previous,...story.SHIFTRY_RETURN_FLAGS],expected:"xatu-briefing",resume:"none"},
    {checkpoint:7,flags:[...previous,...story.SHIFTRY_RETURN_FLAGS,...story.XATU_BRIEFING_FLAGS],expected:null,resume:"none"},
    {checkpoint:6,flags:previous,expected:null,resume:"none"},
    {checkpoint:8,flags:previous,expected:null,resume:"none"},
    {checkpoint:7,flags:previous,expected:null,resume:"saved"},
    {checkpoint:7,flags:previous,expected:null,resume:"error"},
  ];
  for(const [i,scenario] of cases.entries()){
    const router=new OpcodeRouter(),session=authenticated(94000+i),packets=[];
    registerMysteryDungeonRosterRoutes(router,{
      isWorldIdle:()=>true,onReserved:()=>{},
      repository:{
        async listOwned(){return [POKEMON];},
        async resume(){
          if(scenario.resume==="error")throw Error("invalid-save");
          return scenario.resume==="saved"?beginSkyDungeon({
            runId:"550e8400-e29b-41d4-a716-446655440099",seed:401,stageId:"mt-thunder-peak",
            pokemon:{individualId:POKEMON.individualId,speciesId:25}}):null;
        },
        async getStarter(){return {individualId:POKEMON.individualId,nickname:"Chispita"};},
        async getStoryUnlockedIndex(){return scenario.checkpoint;},
        async getGroundStoryFlags(){return new Set(scenario.flags);},
      },
      async syncWorldPlayer(){},isActive:current=>current===session,send:frame=>packets.push(frame),
    }, makeTestDungeonPresence(), testProjectDungeonView);
    request(router,session,command("shiftry_"+i));
    await nextTick();
    const reply=response(packets.at(-1));
    assert.equal(reply.ok,true);
    assert.equal(reply.shiftryCinematic,scenario.expected);
    assert.equal(reply.jumpluffCinematic,null);
    if(scenario.resume==="saved")assert.equal(reply.savedRun.dungeonId,"mt-thunder-peak");
    if(scenario.resume==="error")assert.equal(reply.resumeError,true);
  }
  for(const sceneId of ["shiftry-return","xatu-briefing"]){
    const packet={version:1,kind:"rescue-cinematic",requestId:"shiftry_valid",sceneId,action:"advance",expectedStep:1};
    assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(packet)),packet);
    assert.equal(decodeDungeonReadRequest(JSON.stringify({...packet,expectedStep:3})),null);
  }
});

test("Xatu roster projects only current chapter and defers scenes for saved runs", async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const previous=[...story.RESCUE_REUNION_STEP_FLAGS,...story.RESCUE_BASE_ARRIVAL_STEP_FLAGS,
    ...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS,
    ...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS,...story.METAPOD_RETURN_FLAGS,...story.JUMPLUFF_BRIEFING_FLAGS,...story.SHIFTRY_DEPARTURE_FLAGS,...story.JUMPLUFF_RETURN_FLAGS,...story.SHIFTRY_RETURN_FLAGS,...story.XATU_BRIEFING_FLAGS];
  const cases=[
    {checkpoint:8,flags:[...previous],expected:"xatu-return",resume:"none"},
    {checkpoint:8,flags:[...previous,...story.XATU_RETURN_FLAGS],expected:"ninetales-legend",resume:"none"},
    {checkpoint:8,flags:[...previous,...story.XATU_RETURN_FLAGS,...story.NINETALES_LEGEND_FLAGS],expected:"gengar-accusation",resume:"none"},
    {checkpoint:8,flags:[...previous,...story.XATU_RETURN_FLAGS,...story.NINETALES_LEGEND_FLAGS,...story.GENGAR_ACCUSATION_FLAGS],expected:"fugitive-departure",resume:"none"},
    {checkpoint:8,flags:[...previous,...story.XATU_RETURN_FLAGS,...story.NINETALES_LEGEND_FLAGS,...story.GENGAR_ACCUSATION_FLAGS,...story.FUGITIVE_DEPARTURE_FLAGS],expected:null,resume:"none"},
    {checkpoint:7,flags:previous,expected:null,resume:"none"},
    {checkpoint:9,flags:previous,expected:null,resume:"none"},
    {checkpoint:8,flags:previous,expected:null,resume:"saved"},
    {checkpoint:8,flags:previous,expected:null,resume:"error"},
  ];
  for(const [i,scenario] of cases.entries()){
    const router=new OpcodeRouter(),session=authenticated(95000+i),packets=[];
    registerMysteryDungeonRosterRoutes(router,{
      isWorldIdle:()=>true,onReserved:()=>{},
      repository:{
        async listOwned(){return [POKEMON];},
        async resume(){
          if(scenario.resume==="error")throw Error("invalid-save");
          return scenario.resume==="saved"?beginSkyDungeon({
            runId:"550e8400-e29b-41d4-a716-446655440099",seed:401,stageId:"great-canyon",
            pokemon:{individualId:POKEMON.individualId,speciesId:25}}):null;
        },
        async getStarter(){return {individualId:POKEMON.individualId,nickname:"Chispita"};},
        async getStoryUnlockedIndex(){return scenario.checkpoint;},
        async getGroundStoryFlags(){return new Set(scenario.flags);},
      },
      async syncWorldPlayer(){},isActive:current=>current===session,send:frame=>packets.push(frame),
    }, makeTestDungeonPresence(), testProjectDungeonView);
    request(router,session,command("xatu_"+i));
    await nextTick();
    const reply=response(packets.at(-1));
    assert.equal(reply.ok,true);
    assert.equal(reply.xatuCinematic,scenario.expected);
    if(scenario.checkpoint!==7)assert.equal(reply.shiftryCinematic,null);
    if(scenario.resume==="saved")assert.equal(reply.savedRun.dungeonId,"great-canyon");
    if(scenario.resume==="error")assert.equal(reply.resumeError,true);
  }
  for(const sceneId of ["xatu-return","ninetales-legend","gengar-accusation","fugitive-departure"]){
    const packet={version:1,kind:"rescue-cinematic",requestId:"xatu_valid",sceneId,action:"advance",expectedStep:1};
    assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(packet)),packet);
    assert.equal(decodeDungeonReadRequest(JSON.stringify({...packet,expectedStep:3})),null);
  }
});

test("fugitive roster restores private refuge, pending Lapis scene and active runs",async()=>{
  const {FUGITIVE_DEPARTURE_FLAGS,LAPIS_REFUGE_FLAGS}=await import("../src/shared/pmdo-story-flags.js");
  const departed=[...FUGITIVE_DEPARTURE_FLAGS];
  const cases=[
    {checkpoint:8,flags:departed,status:"active",scene:null,resume:"none"},
    {checkpoint:9,flags:departed,status:"active",scene:"lapis-refuge",resume:"none"},
    {checkpoint:9,flags:[...departed,...LAPIS_REFUGE_FLAGS],status:"active",scene:null,resume:"none"},
    {checkpoint:9,flags:departed,status:"active",scene:null,resume:"saved"},
    {checkpoint:9,flags:departed,status:"active",scene:null,resume:"error"},
    {checkpoint:9,flags:[],status:"inactive",scene:null,resume:"none"},
    {checkpoint:15,flags:departed,status:"inactive",scene:null,resume:"none"},
  ];
  for(const [i,scenario] of cases.entries()){
    const router=new OpcodeRouter(),session=authenticated(96000+i),packets=[];
    registerMysteryDungeonRosterRoutes(router,{
      isWorldIdle:()=>true,onReserved:()=>{},
      repository:{
        async listOwned(){return [POKEMON];},
        async resume(){
          if(scenario.resume==="error")throw Error("invalid-save");
          return scenario.resume==="saved"?beginSkyDungeon({
            runId:"550e8400-e29b-41d4-a716-446655440099",seed:401,stageId:"lapis-cave",
            pokemon:{individualId:POKEMON.individualId,speciesId:25}}):null;
        },
        async getStarter(){return {individualId:POKEMON.individualId,nickname:"Chispita"};},
        async getStoryUnlockedIndex(){return scenario.checkpoint;},
        async getGroundStoryFlags(){return new Set(scenario.flags);},
      },
      async syncWorldPlayer(){},isActive:current=>current===session,send:frame=>packets.push(frame),
    }, makeTestDungeonPresence(), testProjectDungeonView);
    request(router,session,command("fugitive_"+i));await nextTick();
    const reply=response(packets.at(-1));
    assert.equal(reply.ok,true);assert.equal(reply.fugitiveStatus,scenario.status);
    assert.equal(reply.lapisCinematic,scenario.scene);
    if(scenario.resume==="saved")assert.equal(reply.savedRun.dungeonId,"lapis-cave");
    if(scenario.resume==="error")assert.equal(reply.resumeError,true);
  }
});

test("authenticated direct town mail is denied during fugitive exile without writes",async()=>{
  const {FUGITIVE_DEPARTURE_FLAGS}=await import("../src/shared/pmdo-story-flags.js");
  const flags=new Set<string>(FUGITIVE_DEPARTURE_FLAGS);
  let checkpoint=8,writes=0;
  const router=new OpcodeRouter(),session=authenticated(97001),packets=[];
  registerMysteryDungeonRosterRoutes(router,{
    isWorldIdle:()=>true,onReserved:()=>{},
    repository:{
      async listOwned(){return [POKEMON];},async resume(){return null;},
      async getStoryUnlockedIndex(){return checkpoint;},
      async getGroundStoryFlags(){return new Set(flags);},
      async grantGroundStoryFlag(_id,flag){writes++;flags.add(flag);return true;},
    },
    async syncWorldPlayer(){},isActive:current=>current===session,send:frame=>packets.push(frame),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router,session,{version:1,kind:"town-mail",action:"state"});
  request(router,session,{version:1,kind:"town-mail",action:"read",id:"campaign-tiny-woods"});
  await nextTick();
  assert.equal(writes,0);assert.equal(packets.length,0);
  checkpoint=15;
  request(router,session,{version:1,kind:"town-mail",action:"read",id:"campaign-tiny-woods"});
  await nextTick();
  assert.equal(writes,1);assert.equal(response(packets.at(-1)).action,"read");
});

test("fugitive roster restores the volcanic refuge and defers the scene for active runs",async()=>{
  const {FUGITIVE_DEPARTURE_FLAGS,BLAZE_REFUGE_FLAGS}=await import("../src/shared/pmdo-story-flags.js");
  const departed=[...FUGITIVE_DEPARTURE_FLAGS];
  const cases=[
    {checkpoint:10,flags:departed,status:"active",scene:null,resume:"none"},
    {checkpoint:11,flags:departed,status:"active",scene:"blaze-refuge",resume:"none"},
    {checkpoint:11,flags:[...departed,...BLAZE_REFUGE_FLAGS],status:"active",scene:null,resume:"none"},
    {checkpoint:11,flags:departed,status:"active",scene:null,resume:"saved"},
    {checkpoint:11,flags:departed,status:"active",scene:null,resume:"error"},
    {checkpoint:11,flags:[],status:"inactive",scene:null,resume:"none"},
    {checkpoint:15,flags:departed,status:"inactive",scene:null,resume:"none"},
  ];
  for(const [i,scenario] of cases.entries()){
    const router=new OpcodeRouter(),session=authenticated(98000+i),packets=[];
    registerMysteryDungeonRosterRoutes(router,{
      isWorldIdle:()=>true,onReserved:()=>{},
      repository:{
        async listOwned(){return [POKEMON];},
        async resume(){
          if(scenario.resume==="error")throw Error("invalid-save");
          return scenario.resume==="saved"?beginSkyDungeon({
            runId:"550e8400-e29b-41d4-a716-446655440099",seed:401,stageId:"mt-blaze-peak",
            pokemon:{individualId:POKEMON.individualId,speciesId:25}}):null;
        },
        async getStarter(){return {individualId:POKEMON.individualId,nickname:"Chispita"};},
        async getStoryUnlockedIndex(){return scenario.checkpoint;},
        async getGroundStoryFlags(){return new Set(scenario.flags);},
      },
      async syncWorldPlayer(){},isActive:current=>current===session,send:frame=>packets.push(frame),
    }, makeTestDungeonPresence(), testProjectDungeonView);
    request(router,session,command("blaze_"+i));await nextTick();
    const reply=response(packets.at(-1));
    assert.equal(reply.ok,true);assert.equal(reply.fugitiveStatus,scenario.status);
    assert.equal(reply.blazeCinematic,scenario.scene);
    if(scenario.resume==="saved")assert.equal(reply.savedRun.dungeonId,"mt-blaze-peak");
    if(scenario.resume==="error")assert.equal(reply.resumeError,true);
  }
});
