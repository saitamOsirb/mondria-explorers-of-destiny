import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRedCombatTypes} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-combat-types.js";
import {parseRedCatalog,type RedCatalog,type RedSpecies} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-catalog.js";
const source="69fd3c11cb8d90fc727984344ef5f3e90226f2c8";
const synthetic:RedCatalog={digest:"a".repeat(64),byDex(id){return this.byPmd(id);},byPmd(id){return {pmdId:id,dexId:id} as RedSpecies;}};
function fixture(){
 return {schemaVersion:1,reference:{repository:"pret/pmd-red",commit:source},
 cartridgeSha256:"b".repeat(64),speciesDigest:synthetic.digest,
 profiles:Array.from({length:419},(_,i)=>({pmdId:i+1,dexId:i+1,types:i===0?["TYPE_GRASS","TYPE_POISON"]:i===3?["TYPE_FIRE","TYPE_NONE"]:i===6?["TYPE_WATER","TYPE_NONE"]:i===24?["TYPE_ELECTRIC","TYPE_NONE"]:["TYPE_NORMAL","TYPE_NONE"]}))};
}
const bytes=(v:unknown)=>Buffer.from(JSON.stringify(v));
test("validates and returns immutable original type pairs by internal ID",()=>{
 const c=parseRedCombatTypes(bytes(fixture()),synthetic);
 assert.deepEqual(c.byPmd(1),["TYPE_GRASS","TYPE_POISON"]);
 assert.deepEqual(c.byPmd(419),["TYPE_NORMAL","TYPE_NONE"]);
 assert.equal(Object.isFrozen(c.byPmd(1)),true);
 assert.equal(c.speciesDigest,synthetic.digest);
 assert.throws(()=>c.byPmd(420));
});
test("rejects mismatched species digest, duplicates, malformed type IDs and Dex mapping",()=>{
 const d=fixture();assert.throws(()=>parseRedCombatTypes(bytes({...d,speciesDigest:"wrong"}),synthetic));
 const duplicate=fixture();duplicate.profiles[418]!.pmdId=1;
 assert.throws(()=>parseRedCombatTypes(bytes(duplicate),synthetic));
 const invalid=fixture();invalid.profiles[3]!.types=["TYPE_FAIRY","TYPE_NONE"];
 assert.throws(()=>parseRedCombatTypes(bytes(invalid),synthetic));
 const mapping=fixture();mapping.profiles[418]!.dexId=1;
 assert.throws(()=>parseRedCombatTypes(bytes(mapping),synthetic));
});
const typesPath=process.env.MONDRIA_PMD_COMBAT_TYPES_JSON,speciesPath=process.env.MONDRIA_PMD_SPECIES_JSON;
test("local ROM catalogs share the same species digest and known original types",{skip:!typesPath||!speciesPath},()=>{
 const red=parseRedCatalog(readFileSync(speciesPath!));
 const c=parseRedCombatTypes(readFileSync(typesPath!),red);
 assert.deepEqual(c.byPmd(red.byDex(16).pmdId),["TYPE_NORMAL","TYPE_FLYING"]);
 assert.deepEqual(c.byPmd(red.byDex(265).pmdId),["TYPE_BUG","TYPE_NONE"]);
 assert.deepEqual(c.byPmd(red.byDex(102).pmdId),["TYPE_GRASS","TYPE_PSYCHIC"]);
});
