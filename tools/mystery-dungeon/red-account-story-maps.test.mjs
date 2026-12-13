import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {accountStoryMapEntries} from "./red-account-story-maps.mjs";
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
