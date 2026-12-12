import { localDungeonCompute } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/local-compute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PoolClient } from "pg";
import { PostgresMysteryDungeonStore } from
  "../src/mondria-chronicles/modes/mystery-dungeon/postgres-dungeon-store.js";

const PLAYER = 64;
const POKEMON = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";

function fakeClient(options: { owned?: boolean; active?: boolean; cleared?: string[]; flags?: string[]; failFlags?: boolean; coopStarters?: Record<number,string>; flagsByPlayer?: Record<number,string[]> } = {}) {
  const queries: string[] = [];
  const flagReads: number[] = [];
  const client = {
    async query(sql: string, params: unknown[] = []) {
      queries.push(sql.trim());
      if (["BEGIN","COMMIT","ROLLBACK"].includes(sql.trim())) return {rows:[],rowCount:0};
      if (sql.includes("SELECT id FROM players")) return {rows:[{id:params[0]}],rowCount:1};
      if (sql.includes("WITH locations AS"))
        return { rows: [{ copies: 1, owned: options.owned === false ? 0 : 1,
          species_id: 25 }], rowCount: 1 };
      if (sql.includes("FROM dungeon_runs WHERE player_id") &&
          sql.includes("status = 'active'"))
        return { rows: options.active ? [{ run_id: "occupied" }] : [],
          rowCount: options.active ? 1 : 0 };
      if (sql.includes("FROM dungeon_coop_members"))
        return { rows: [], rowCount: 0 };
      if (sql.includes("status = 'cleared'") && sql.includes("dungeon_runs"))
        return { rows: (options.cleared ?? []).map(dungeon_id=>({dungeon_id})), rowCount: options.cleared?.length ?? 0 };
      if (sql.includes("SELECT flag FROM dungeon_ground_story_flags")) {
        if(options.failFlags) throw new Error("flags unavailable");
        const playerId=Number(params[0]);
        flagReads.push(playerId);
        const flags=options.flagsByPlayer?.[playerId] ?? options.flags ?? [];
        return { rows: flags.map(flag=>({flag})), rowCount: flags.length };
      }
      if (sql.includes("SELECT pokemon_individual_id FROM dungeon_starters")) {
        const starter=options.coopStarters?.[Number(params[0])];
        return {rows:starter?[{pokemon_individual_id:starter}]:[],rowCount:starter?1:0};
      }
      if (sql.includes("SELECT owner_player_id FROM dungeon_pokemon_progress"))
        return {rows:[],rowCount:0};
      if (sql.includes("INSERT INTO dungeon_pokemon_progress"))
        return { rows: [], rowCount: 1 };
      if (sql.includes("FROM dungeon_pokemon_progress"))
        return { rows: [{ owner_player_id: PLAYER, dungeon_level: 1,
          dungeon_experience: 0, stats_json: {} }], rowCount: 1 };
      if (sql.includes("INSERT INTO dungeon_starters"))
        return { rows: [], rowCount: 1 };
      throw new Error("unexpected SQL: " + sql.slice(0, 80));
    },
    release() {},
  } as unknown as PoolClient;
  return { client, queries, flagReads };
}

test("trusted initial run builds from authoritative party/progress without persisting duplicate run", async () => {
  const db = fakeClient();
  const store = new PostgresMysteryDungeonStore({ connect: async () => db.client } as never, localDungeonCompute);
  const run = await store.buildInitialRunForDistributedAdmission(
    db.client, PLAYER, POKEMON, () => true,
  );
  assert.equal(run.hero.individualId, POKEMON);
  assert.equal(run.hero.speciesId, 25);
  assert.equal(run.revision, 0);
  assert.equal(run.status, "active");
  assert.ok(db.queries.some(sql => sql.includes("WITH locations AS")));
  assert.equal(db.queries.some(sql => /INSERT INTO dungeon_runs/.test(sql)), false);
  assert.equal(db.queries.some(sql => sql === "COMMIT"), false,
    "caller controls the surrounding journal transaction");
});

test("trusted builder rejects foreign ownership and overlapping world Dungeon run", async () => {
  for (const options of [{ owned: false }, { active: true }]) {
    const db = fakeClient(options);
    const store = new PostgresMysteryDungeonStore({ connect: async () => db.client } as never, localDungeonCompute);
    await assert.rejects(store.buildInitialRunForDistributedAdmission(
      db.client, PLAYER, POKEMON, () => true,
    ), /not-owned-or-ambiguous|already-active/);
    assert.equal(db.queries.some(sql => /INSERT INTO dungeon_runs/.test(sql)), false);
  }
});

const orderedBase=["rescue.caterpie.reunion.step1","rescue.caterpie.reunion.step2","rescue.caterpie.reunion",
  "rescue.base.arrival.step1","rescue.base.arrival.step2","rescue.base.arrival"];

test("distributed and solo snapshot builder rejects incomplete briefing before any progression writes",async()=>{
  const db=fakeClient({cleared:["tiny-woods"],flags:orderedBase});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  await assert.rejects(store.buildInitialRunForDistributedAdmission(db.client,PLAYER,POKEMON,()=>true,"thunderwave-cave"),/dungeon-stage-locked/);
  assert.ok(db.queries.some(sql=>sql.includes("dungeon_ground_story_flags")));
  assert.ok(!db.queries.some(sql=>sql.startsWith("INSERT")));
});
test("snapshot builder accepts fully acknowledged briefing and fails closed on unavailable flags",async()=>{
  const flags=[...orderedBase,"rescue.magnemite.briefing.step1","rescue.magnemite.briefing.step2","rescue.magnemite.briefing"];
  const db=fakeClient({cleared:["tiny-woods"],flags});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  const run=await store.buildInitialRunForDistributedAdmission(db.client,PLAYER,POKEMON,()=>true,"thunderwave-cave");
  assert.equal(run.dungeonId,"thunderwave-cave");
  const failed=fakeClient({cleared:["tiny-woods"],flags,failFlags:true});
  await assert.rejects(store.buildInitialRunForDistributedAdmission(failed.client,PLAYER,POKEMON,()=>true,"thunderwave-cave"),/flags unavailable/);
  assert.ok(!failed.queries.some(sql=>sql.startsWith("INSERT")));
});

test("lobby preflight and solo begin share the same transactional story policy",async()=>{
  const db=fakeClient({cleared:["tiny-woods"],flags:orderedBase});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  assert.equal(await store.isStageUnlocked(PLAYER,"thunderwave-cave"),false);
  await assert.rejects(store.begin(PLAYER,POKEMON,()=>true,"thunderwave-cave"),/dungeon-stage-locked/);
  assert.ok(db.queries.includes("ROLLBACK"));
  assert.ok(!db.queries.some(sql=>sql.startsWith("INSERT")));
});

test("cooperative preflight rejects the entire group if any member lacks the ordered briefing",async()=>{
  const starters={64:POKEMON,65:"550e8400-e29b-41d4-a716-446655440001",66:"550e8400-e29b-41d4-a716-446655440002"};
  const flags=[...orderedBase,"rescue.magnemite.briefing.step1","rescue.magnemite.briefing.step2","rescue.magnemite.briefing"];
  const ticket={instanceId:"550e8400-e29b-41d4-a716-446655440003",seed:123,stageId:"thunderwave-cave" as const,
    members:[{playerId:66,individualId:starters[66]},{playerId:64,individualId:starters[64]},{playerId:65,individualId:starters[65]}]};
  const db=fakeClient({cleared:["tiny-woods"],coopStarters:starters,flagsByPlayer:{64:flags,65:orderedBase,66:flags}});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  await assert.rejects(store.checkCoopAdmission(ticket,()=>true),/dungeon-coop-stage-locked/);
  assert.deepEqual(db.flagReads,[64,65]);
  assert.ok(db.queries.includes("ROLLBACK"));
  assert.ok(!db.queries.some(sql=>sql.startsWith("INSERT")));
  const ready=fakeClient({cleared:["tiny-woods"],coopStarters:starters,flags});
  const readyStore=new PostgresMysteryDungeonStore({connect:async()=>ready.client} as never, localDungeonCompute);
  const verified=await readyStore.checkCoopAdmission(ticket,()=>true);
  assert.deepEqual(verified.map(member=>member.playerId),[66,64,65]);
  assert.deepEqual(ready.flagReads,[64,65,66]);
  assert.ok(ready.queries.includes("COMMIT"));
});

test("Mt Thunder admission shares the Jumpluff return gate in solo, distributed and cooperative paths",async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const cleared=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm"];
  const pending=[...orderedBase,...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS,
    ...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS,...story.METAPOD_RETURN_FLAGS,
    ...story.JUMPLUFF_BRIEFING_FLAGS,...story.SHIFTRY_DEPARTURE_FLAGS];
  const ready=[...pending,...story.JUMPLUFF_RETURN_FLAGS];
  const db=fakeClient({cleared,flags:pending});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  assert.equal(await store.isStageUnlocked(PLAYER,"mt-thunder"),false);
  await assert.rejects(store.buildInitialRunForDistributedAdmission(db.client,PLAYER,POKEMON,()=>true,"mt-thunder"),/dungeon-stage-locked/);
  await assert.rejects(store.begin(PLAYER,POKEMON,()=>true,"mt-thunder"),/dungeon-stage-locked/);
  assert.ok(!db.queries.some(sql=>sql.startsWith("INSERT")));
  const starters={64:POKEMON,65:"550e8400-e29b-41d4-a716-446655440001",66:"550e8400-e29b-41d4-a716-446655440002"};
  const ticket={instanceId:"550e8400-e29b-41d4-a716-446655440003",seed:123,stageId:"mt-thunder" as const,
    members:[{playerId:66,individualId:starters[66]},{playerId:64,individualId:starters[64]},{playerId:65,individualId:starters[65]}]};
  const denied=fakeClient({cleared,coopStarters:starters,flagsByPlayer:{64:ready,65:pending,66:ready}});
  const deniedStore=new PostgresMysteryDungeonStore({connect:async()=>denied.client} as never, localDungeonCompute);
  await assert.rejects(deniedStore.checkCoopAdmission(ticket,()=>true),/dungeon-coop-stage-locked/);
  assert.deepEqual(denied.flagReads,[64,65]);
  assert.ok(denied.queries.includes("ROLLBACK"));
  const accepted=fakeClient({cleared,coopStarters:starters,flags:ready});
  const acceptedStore=new PostgresMysteryDungeonStore({connect:async()=>accepted.client} as never, localDungeonCompute);
  assert.equal(await acceptedStore.isStageUnlocked(PLAYER,"mt-thunder"),true);
  assert.deepEqual((await acceptedStore.checkCoopAdmission(ticket,()=>true)).map(m=>m.playerId),[66,64,65]);
});

test("Great Canyon admission shares the Shiftry return and Xatu briefing gate in solo, distributed and cooperative paths",async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const cleared=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm","mt-thunder","mt-thunder-peak"];
  const pending=[...orderedBase,...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS,
    ...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS,...story.METAPOD_RETURN_FLAGS,
    ...story.JUMPLUFF_BRIEFING_FLAGS,...story.SHIFTRY_DEPARTURE_FLAGS,...story.JUMPLUFF_RETURN_FLAGS,...story.SHIFTRY_RETURN_FLAGS];
  const ready=[...pending,...story.XATU_BRIEFING_FLAGS];
  const db=fakeClient({cleared,flags:pending});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  assert.equal(await store.isStageUnlocked(PLAYER,"great-canyon"),false);
  await assert.rejects(store.buildInitialRunForDistributedAdmission(db.client,PLAYER,POKEMON,()=>true,"great-canyon"),/dungeon-stage-locked/);
  await assert.rejects(store.begin(PLAYER,POKEMON,()=>true,"great-canyon"),/dungeon-stage-locked/);
  assert.ok(!db.queries.some(sql=>sql.startsWith("INSERT")));
  const starters={64:POKEMON,65:"550e8400-e29b-41d4-a716-446655440001",66:"550e8400-e29b-41d4-a716-446655440002"};
  const ticket={instanceId:"550e8400-e29b-41d4-a716-446655440003",seed:123,stageId:"great-canyon" as const,
    members:[{playerId:66,individualId:starters[66]},{playerId:64,individualId:starters[64]},{playerId:65,individualId:starters[65]}]};
  const denied=fakeClient({cleared,coopStarters:starters,flagsByPlayer:{64:ready,65:pending,66:ready}});
  const deniedStore=new PostgresMysteryDungeonStore({connect:async()=>denied.client} as never, localDungeonCompute);
  await assert.rejects(deniedStore.checkCoopAdmission(ticket,()=>true),/dungeon-coop-stage-locked/);
  assert.deepEqual(denied.flagReads,[64,65]);
  assert.ok(denied.queries.includes("ROLLBACK"));
  const accepted=fakeClient({cleared,coopStarters:starters,flags:ready});
  const acceptedStore=new PostgresMysteryDungeonStore({connect:async()=>accepted.client} as never, localDungeonCompute);
  assert.equal(await acceptedStore.isStageUnlocked(PLAYER,"great-canyon"),true);
  assert.deepEqual((await acceptedStore.checkCoopAdmission(ticket,()=>true)).map(m=>m.playerId),[66,64,65]);
});

test("Lapis Cave admission shares the ordered fugitive prologue gate in solo, distributed and cooperative paths",async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const cleared=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm","mt-thunder","mt-thunder-peak","great-canyon"];
  const pending=[...orderedBase,...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS,
    ...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS,...story.METAPOD_RETURN_FLAGS,
    ...story.JUMPLUFF_BRIEFING_FLAGS,...story.SHIFTRY_DEPARTURE_FLAGS,...story.JUMPLUFF_RETURN_FLAGS,...story.SHIFTRY_RETURN_FLAGS,...story.XATU_BRIEFING_FLAGS,...story.XATU_RETURN_FLAGS,...story.NINETALES_LEGEND_FLAGS,...story.GENGAR_ACCUSATION_FLAGS];
  const ready=[...pending,...story.FUGITIVE_DEPARTURE_FLAGS];
  const db=fakeClient({cleared,flags:pending});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  assert.equal(await store.isStageUnlocked(PLAYER,"lapis-cave"),false);
  await assert.rejects(store.buildInitialRunForDistributedAdmission(db.client,PLAYER,POKEMON,()=>true,"lapis-cave"),/dungeon-stage-locked/);
  await assert.rejects(store.begin(PLAYER,POKEMON,()=>true,"lapis-cave"),/dungeon-stage-locked/);
  assert.ok(!db.queries.some(sql=>sql.startsWith("INSERT")));
  const starters={64:POKEMON,65:"550e8400-e29b-41d4-a716-446655440001",66:"550e8400-e29b-41d4-a716-446655440002"};
  const ticket={instanceId:"550e8400-e29b-41d4-a716-446655440003",seed:123,stageId:"lapis-cave" as const,
    members:[{playerId:66,individualId:starters[66]},{playerId:64,individualId:starters[64]},{playerId:65,individualId:starters[65]}]};
  const denied=fakeClient({cleared,coopStarters:starters,flagsByPlayer:{64:ready,65:pending,66:ready}});
  const deniedStore=new PostgresMysteryDungeonStore({connect:async()=>denied.client} as never, localDungeonCompute);
  await assert.rejects(deniedStore.checkCoopAdmission(ticket,()=>true),/dungeon-coop-stage-locked/);
  assert.deepEqual(denied.flagReads,[64,65]);
  assert.ok(denied.queries.includes("ROLLBACK"));
  const accepted=fakeClient({cleared,coopStarters:starters,flags:ready});
  const acceptedStore=new PostgresMysteryDungeonStore({connect:async()=>accepted.client} as never, localDungeonCompute);
  assert.equal(await acceptedStore.isStageUnlocked(PLAYER,"lapis-cave"),true);
  assert.deepEqual((await acceptedStore.checkCoopAdmission(ticket,()=>true)).map(m=>m.playerId),[66,64,65]);
});

test("Mt Blaze admission shares the Lapis refuge gate in solo, distributed and cooperative paths",async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const cleared=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm","mt-thunder","mt-thunder-peak","great-canyon","lapis-cave"];
  const pending=[...orderedBase,...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS,
    ...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS,...story.METAPOD_RETURN_FLAGS,
    ...story.JUMPLUFF_BRIEFING_FLAGS,...story.SHIFTRY_DEPARTURE_FLAGS,...story.JUMPLUFF_RETURN_FLAGS,...story.SHIFTRY_RETURN_FLAGS,...story.XATU_BRIEFING_FLAGS,...story.XATU_RETURN_FLAGS,...story.NINETALES_LEGEND_FLAGS,...story.GENGAR_ACCUSATION_FLAGS,...story.FUGITIVE_DEPARTURE_FLAGS];
  const ready=[...pending,...story.LAPIS_REFUGE_FLAGS];
  const db=fakeClient({cleared,flags:pending});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  assert.equal(await store.isStageUnlocked(PLAYER,"mt-blaze"),false);
  await assert.rejects(store.buildInitialRunForDistributedAdmission(db.client,PLAYER,POKEMON,()=>true,"mt-blaze"),/dungeon-stage-locked/);
  await assert.rejects(store.begin(PLAYER,POKEMON,()=>true,"mt-blaze"),/dungeon-stage-locked/);
  assert.ok(!db.queries.some(sql=>sql.startsWith("INSERT")));
  const starters={64:POKEMON,65:"550e8400-e29b-41d4-a716-446655440001",66:"550e8400-e29b-41d4-a716-446655440002"};
  const ticket={instanceId:"550e8400-e29b-41d4-a716-446655440003",seed:123,stageId:"mt-blaze" as const,
    members:[{playerId:66,individualId:starters[66]},{playerId:64,individualId:starters[64]},{playerId:65,individualId:starters[65]}]};
  const denied=fakeClient({cleared,coopStarters:starters,flagsByPlayer:{64:ready,65:pending,66:ready}});
  const deniedStore=new PostgresMysteryDungeonStore({connect:async()=>denied.client} as never, localDungeonCompute);
  await assert.rejects(deniedStore.checkCoopAdmission(ticket,()=>true),/dungeon-coop-stage-locked/);
  assert.deepEqual(denied.flagReads,[64,65]);
  assert.ok(denied.queries.includes("ROLLBACK"));
  const accepted=fakeClient({cleared,coopStarters:starters,flags:ready});
  const acceptedStore=new PostgresMysteryDungeonStore({connect:async()=>accepted.client} as never, localDungeonCompute);
  assert.equal(await acceptedStore.isStageUnlocked(PLAYER,"mt-blaze"),true);
  assert.deepEqual((await acceptedStore.checkCoopAdmission(ticket,()=>true)).map(m=>m.playerId),[66,64,65]);
});

test("Frosty Forest admission shares the volcanic refuge gate in solo, distributed and cooperative paths",async()=>{
  const story=await import("../src/shared/pmdo-story-flags.js");
  const cleared=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm","mt-thunder","mt-thunder-peak","great-canyon","lapis-cave","mt-blaze","mt-blaze-peak"];
  const pending=[...orderedBase,...story.MAGNEMITE_BRIEFING_FLAGS,...story.MAGNEMITE_RETURN_FLAGS,
    ...story.DIGLETT_BRIEFING_FLAGS,...story.DIGLETT_ASSIST_FLAGS,...story.DIGLETT_RETURN_FLAGS,
    ...story.METAPOD_BRIEFING_FLAGS,...story.MEANIES_RIVALRY_FLAGS,...story.METAPOD_RETURN_FLAGS,
    ...story.JUMPLUFF_BRIEFING_FLAGS,...story.SHIFTRY_DEPARTURE_FLAGS,...story.JUMPLUFF_RETURN_FLAGS,...story.SHIFTRY_RETURN_FLAGS,...story.XATU_BRIEFING_FLAGS,...story.XATU_RETURN_FLAGS,...story.NINETALES_LEGEND_FLAGS,...story.GENGAR_ACCUSATION_FLAGS,...story.FUGITIVE_DEPARTURE_FLAGS,...story.LAPIS_REFUGE_FLAGS];
  const ready=[...pending,...story.BLAZE_REFUGE_FLAGS];
  const db=fakeClient({cleared,flags:pending});
  const store=new PostgresMysteryDungeonStore({connect:async()=>db.client} as never, localDungeonCompute);
  assert.equal(await store.isStageUnlocked(PLAYER,"frosty-forest"),false);
  await assert.rejects(store.buildInitialRunForDistributedAdmission(db.client,PLAYER,POKEMON,()=>true,"frosty-forest"),/dungeon-stage-locked/);
  await assert.rejects(store.begin(PLAYER,POKEMON,()=>true,"frosty-forest"),/dungeon-stage-locked/);
  assert.ok(!db.queries.some(sql=>sql.startsWith("INSERT")));
  const starters={64:POKEMON,65:"550e8400-e29b-41d4-a716-446655440001",66:"550e8400-e29b-41d4-a716-446655440002"};
  const ticket={instanceId:"550e8400-e29b-41d4-a716-446655440003",seed:123,stageId:"frosty-forest" as const,
    members:[{playerId:66,individualId:starters[66]},{playerId:64,individualId:starters[64]},{playerId:65,individualId:starters[65]}]};
  const denied=fakeClient({cleared,coopStarters:starters,flagsByPlayer:{64:ready,65:pending,66:ready}});
  const deniedStore=new PostgresMysteryDungeonStore({connect:async()=>denied.client} as never, localDungeonCompute);
  await assert.rejects(deniedStore.checkCoopAdmission(ticket,()=>true),/dungeon-coop-stage-locked/);
  assert.deepEqual(denied.flagReads,[64,65]);
  assert.ok(denied.queries.includes("ROLLBACK"));
  const accepted=fakeClient({cleared,coopStarters:starters,flags:ready});
  const acceptedStore=new PostgresMysteryDungeonStore({connect:async()=>accepted.client} as never, localDungeonCompute);
  assert.equal(await acceptedStore.isStageUnlocked(PLAYER,"frosty-forest"),true);
  assert.deepEqual((await acceptedStore.checkCoopAdmission(ticket,()=>true)).map(m=>m.playerId),[66,64,65]);
});
