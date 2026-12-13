import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {redOriginalSpawns} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-encounter-reference.js";
import {parseRedCatalog} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-catalog.js";
test("Sky Tower preserves all 25 floor mappings, 13 source tables and exact positive weights",()=>{
 const expected=[[1,5,[[205,230,23,2581],[284,309,27,1290],[292,317,5,968],[337,362,24,2580],[353,381,28,2581]]],[6,6,[[205,230,23,2857],[284,309,27,1429],[337,362,24,2857],[353,381,28,2857]]],[7,8,[[284,309,27,2000],[337,362,24,4000],[355,383,27,4000]]],[9,9,[[109,109,24,3333],[337,362,24,3334],[355,383,27,3333]]],[10,11,[[109,109,24,2581],[166,166,24,2258],[337,362,24,2580],[355,383,27,2581]]],[12,14,[[109,109,24,2051],[166,166,24,1795],[334,359,24,2051],[338,363,24,2052],[355,383,27,2051]]],[15,16,[[109,109,24,2051],[166,166,24,1795],[212,237,24,2051],[334,359,24,2052],[338,363,24,2051]]],[17,17,[[166,166,24,1795],[212,237,24,2051],[334,359,24,2051],[338,363,24,2052],[356,384,24,2051]]],[18,19,[[212,237,24,2500],[334,359,24,2500],[338,363,24,2500],[356,384,24,2500]]],[20,20,[[49,49,18,2500],[212,237,24,2500],[338,363,24,2500],[356,384,24,2500]]],[21,21,[[49,49,18,2222],[142,142,25,2222],[212,237,24,2223],[330,355,27,1111],[356,384,24,2222]]],[22,23,[[49,49,18,2500],[142,142,25,2500],[330,355,27,1250],[356,384,24,2500],[357,385,27,1250]]],[24,25,[[49,49,18,3333],[142,142,25,3334],[330,355,27,1666],[357,385,27,1667]]]] as const;
 for(const [first,last,rows] of expected)for(let floor=first;floor<=last;floor++){
  const actual=redOriginalSpawns("sky-tower",floor);
  assert.deepEqual(actual.map(s=>[s.dexId,s.pmdId,s.level,s.weight]),rows);
  assert.equal(actual.reduce((sum,s)=>sum+s.weight,0),10000);
 }
 for(const floor of [0,26,1.5,NaN])assert.deepEqual(redOriginalSpawns("sky-tower",floor),[]);
 assert.deepEqual(redOriginalSpawns("sky-tower-summit",1),[]);
});
const species=process.env.MONDRIA_PMD_SPECIES_JSON;
test("Sky Tower source PMD IDs match the real local ROM national Dex mapping",{skip:!species},()=>{
 const catalog=parseRedCatalog(readFileSync(species!));
 for(let floor=1;floor<=25;floor++)for(const row of redOriginalSpawns("sky-tower",floor))
  assert.equal(catalog.byPmd(row.pmdId).dexId,row.dexId);
});
