import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRedMoveCatalog,redInitialMoveSlots} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import {redMoveEffect} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-planner.js";
// Original internal PMD IDs, not National Dex IDs, for the sixteen hero
// species in red-intro-model.mjs. Source learnset_data.json at pinned commit.
const starters=[[1,"Bulbasaur"],[4,"Charmander"],[7,"Squirtle"],[25,"Pikachu"],[52,"Meowth"],[54,"Psyduck"],[66,"Machop"],[104,"Cubone"],[133,"Eevee"],[152,"Chikorita"],[155,"Cyndaquil"],[158,"Totodile"],[277,"Treecko"],[280,"Torchic"],[283,"Mudkip"],[325,"Skitty"]] as const;
const source=process.env.MONDRIA_PMD_MOVES_JSON;
test("original level-five starter coverage supports all sixteen protagonists",{skip:!source},()=>{
 const catalog=parseRedMoveCatalog(readFileSync(source!));
 const blocked:Record<string,string[]>={};
 for(const [id,name] of starters){
  assert.equal(catalog.learnset(id).speciesKey,name);
  const slots=redInitialMoveSlots(catalog,id);
  assert.ok(slots.length>0);
  const missing=slots.map(s=>catalog.move(s.moveId)).filter(m=>!redMoveEffect(m)).map(m=>m.symbol??String(m.id));
  if(missing.length)blocked[name]=missing;
 }
 assert.deepEqual(blocked,{});
 assert.equal(starters.length-Object.keys(blocked).length,16);
});
