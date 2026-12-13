import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {accountStoryMapEntries,ACCOUNT_DESTINATION_MAPS} from "./red-account-story-maps.mjs";
test("all 16 independent heroes have original exterior and interior map references",async()=>{
 const catalog=JSON.parse(await readFile(new URL("./red-ground-map-catalog.json",import.meta.url),"utf8"));
 const entries=accountStoryMapEntries(catalog);
 assert.equal(entries.length,32);
 assert.equal(new Set(entries.map(x=>x.map.id)).size,32);
 assert.equal(entries.find(x=>x.species===158&&x.kind==="outside").map.id,"TEAM_BASE_TOTODILE_BASIC");
 assert.equal(entries.find(x=>x.species===158&&x.kind==="inside").map.id,"TEAM_BASE_INSIDE_TOTODILE_BASIC");
});

test("BPA source slots are retained instead of stripping animated map graphics",async()=>{
 const source=await readFile(new URL("./red-account-story-maps.mjs",import.meta.url),"utf8");
 assert.match(source,/animations\[slot\]=await readFile/);
 assert.match(source,/decodeRedGroundBma\(bma\),animations/);
});

test("Mt. Steel board uses the original entrance map instead of a dungeon atlas",async()=>{
 const catalog=JSON.parse(await readFile(new URL("./red-ground-map-catalog.json",import.meta.url),"utf8"));
 for(const [id,name] of ACCOUNT_DESTINATION_MAPS)assert.ok(catalog.maps.some(map=>map.id===id),name);
 assert.deepEqual(ACCOUNT_DESTINATION_MAPS.find(([id])=>id==="MT_STEEL_ENTRY"),["MT_STEEL_ENTRY","mt-steel-entry"]);
 const entry=catalog.maps.find(map=>map.id==="MT_STEEL_ENTRY");
 assert.deepEqual([entry.bpl,entry.bpc,entry.bma],["D03P01","D03P01c","D03P01m"]);
 const lobby=await readFile(new URL("../../client/game/src/lobby/account-lobby-view.ts",import.meta.url),"utf8");
 assert.match(lobby,/"mt-steel":"\/dungeon\/awakening\/story-maps\/mt-steel-entry\.webp"/);
 assert.doesNotMatch(lobby,/"mt-steel":"[^"]*atlas/);
});
