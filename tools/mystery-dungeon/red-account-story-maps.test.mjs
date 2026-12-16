import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {basename} from "node:path";
import {accountStoryMapEntries,ACCOUNT_DESTINATION_MAPS,readGroundAnimationSlots,exportAccountDestinationMaps} from "./red-account-story-maps.mjs";
test("all 16 independent heroes have original exterior and interior map references",async()=>{
 const catalog=JSON.parse(await readFile(new URL("./red-ground-map-catalog.json",import.meta.url),"utf8"));
 const entries=accountStoryMapEntries(catalog);
 assert.equal(entries.length,32);
 assert.equal(new Set(entries.map(x=>x.map.id)).size,32);
 assert.equal(entries.find(x=>x.species===158&&x.kind==="outside").map.id,"TEAM_BASE_TOTODILE_BASIC");
 assert.equal(entries.find(x=>x.species===158&&x.kind==="inside").map.id,"TEAM_BASE_INSIDE_TOTODILE_BASIC");
});

test("BPA source slots are retained instead of stripping animated map graphics",async()=>{
 const catalog=JSON.parse(await readFile(new URL("./red-ground-map-catalog.json",import.meta.url),"utf8"));
 const square=catalog.maps.find(map=>map.id==="POKEMON_SQUARE");
 assert.deepEqual(square.bpa,["T01P011"]);
 const calls=[],bpa=Buffer.alloc(4+6*4+16*32*6);
 bpa.writeUInt16LE(16,0);bpa.writeUInt16LE(6,2);
 const animations=await readGroundAnimationSlots(square,"reference",async path=>{calls.push(basename(path));return bpa;});
 assert.deepEqual(calls,["T01P011.bpa"]);
 assert.equal(animations[0],bpa);
 const sparse=await readGroundAnimationSlots({bpa:["MAP4","MAP2"]},"reference",async path=>basename(path));
 assert.equal(sparse[0],undefined);assert.equal(sparse[1],"MAP2.bpa");assert.equal(sparse[3],"MAP4.bpa");
 await assert.rejects(readGroundAnimationSlots({bpa:["MAP1","ALT1"]},"reference",async()=>bpa),/duplicate BPA slot/);
 await assert.rejects(readGroundAnimationSlots(square,"reference",async()=>{throw Error("ENOENT")}),/T01P011.*slot 1/);
 const source=await readFile(new URL("./red-account-story-maps.mjs",import.meta.url),"utf8");
 assert.equal([...source.matchAll(/decodeRedGroundBma\(bma\),animations/g)].length,2);
});

// If the original reference is installed, execute the actual destination
// exporter against its original map files, not just a mocked slot loader.
test("Wigglytuff destination renders the full animated Pokémon Square",async t=>{
 const reference=new URL("./reference/pmd-red/data/map_bg/T01P011.bpa",import.meta.url);
 try{await readFile(reference)}catch(error){if(error.code==="ENOENT"){t.skip("Requires the local pinned pmd-red reference");return;}throw error;}
 const {fileURLToPath}=await import("node:url");
 const root=fileURLToPath(new URL("./reference/pmd-red",import.meta.url)),written=[];
 const missing=await exportAccountDestinationMaps(root,async(name,png)=>{
  written.push(name);
  assert.equal(png.readUInt32BE(16),960);
  assert.equal(png.readUInt32BE(20),720);
 },[["POKEMON_SQUARE","wigglytuff-square"]]);
 assert.deepEqual(missing,[]);
 assert.deepEqual(written,["story-maps/wigglytuff-square.webp"]);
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
