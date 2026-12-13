import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRedCombatWeights} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-combat-weights.js";
import {parseRedCatalog,type RedCatalog,type RedSpecies} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-catalog.js";
const red:RedCatalog={digest:"fixture",byPmd:id=>({pmdId:id,dexId:id} as RedSpecies),byDex:id=>({pmdId:id,dexId:id} as RedSpecies)};
const fixture=()=>({schemaVersion:1,reference:{repository:"pret/pmd-red",commit:"69fd3c11cb8d90fc727984344ef5f3e90226f2c8"},cartridgeSha256:"b".repeat(64),speciesDigest:red.digest,profiles:Array.from({length:419},(_,i)=>({pmdId:i+1,dexId:i+1,weightQ8:128+i}))});
const bytes=(v:unknown)=>Buffer.from(JSON.stringify(v));
test("catalog preserves raw Q8 weights by PMD ID and binds species digest",()=>{
 const c=parseRedCombatWeights(bytes(fixture()),red);
 assert.equal(c.byPmd(1),128);assert.equal(c.byPmd(419),546);assert.equal(c.speciesDigest,red.digest);
 assert.throws(()=>c.byPmd(420));
});
test("rejects wrong species digest, duplicate IDs, invalid weight and dex mapping",()=>{
 assert.throws(()=>parseRedCombatWeights(bytes({...fixture(),speciesDigest:"wrong"}),red));
 const d=fixture();d.profiles[1]!.pmdId=1;assert.throws(()=>parseRedCombatWeights(bytes(d),red));
 const w=fixture();w.profiles[0]!.weightQ8=65536;assert.throws(()=>parseRedCombatWeights(bytes(w),red));
 const m=fixture();m.profiles[0]!.dexId=2;assert.throws(()=>parseRedCombatWeights(bytes(m),red));
});
const species=process.env.MONDRIA_PMD_SPECIES_JSON,weights=process.env.MONDRIA_PMD_COMBAT_WEIGHTS_JSON;
test("real local ROM weight catalog covers all 419 profiles",{skip:!species||!weights},()=>{
 const c=parseRedCatalog(readFileSync(species!)),w=parseRedCombatWeights(readFileSync(weights!),c);
 assert.equal(w.speciesDigest,c.digest);
 for(let id=1;id<=419;id++)assert.ok(Number.isInteger(w.byPmd(id)));
});