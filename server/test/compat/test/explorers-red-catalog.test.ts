import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRedCatalog,redProgressAt,redActorFields,redAwardCompanion} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-catalog.js";
const path=process.env.MONDRIA_PMD_SPECIES_JSON;
test("rejects incomplete catalogs",()=>assert.throws(()=>parseRedCatalog(Buffer.from("{}"))));
test("original European catalog: IDs, initial stats, independent growth", {skip:!path},()=>{
 const c=parseRedCatalog(readFileSync(path!));
 assert.equal(c.byDex(265).pmdId,290);
 assert.equal(c.byDex(201).pmdId,201);
 const hero=c.byDex(1),partner=c.byDex(25);
 assert.equal(redProgressAt(hero,5).maxHp,30);
 assert.equal(redActorFields(hero,redProgressAt(hero,5)).expNextLevel,120);
 assert.equal(redAwardCompanion(partner,5,55,35).dungeonLevel,6);
 assert.equal(redAwardCompanion(hero,5,60,35).dungeonLevel,5);
});
