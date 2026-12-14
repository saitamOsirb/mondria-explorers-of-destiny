import assert from "node:assert/strict";
import test from "node:test";
import {parseStarterFriendAreas,friendAreaStatus} from "../../../../client/game/src/lobby/town-friend-areas.js";

const fixture=()=>({shopOpen:false,recruitmentEnabled:false,areas:[{id:12,name:"Wild Plains",capacity:13,occupied:2,method:"story-shop",price:100}],
 members:[{slot:70,pmdId:1,speciesId:1,areaId:12,role:"hero"},{slot:71,pmdId:4,speciesId:4,areaId:12,role:"companion"}]});
test("account town projects only validated starter ownership and the story lock",()=>{
 const view=parseStarterFriendAreas(fixture());
 assert.equal(view?.areas[0]?.occupied,2);
 assert.match(friendAreaStatus("es",fixture()),/Wild Plains · 2\/13/);
 assert.match(friendAreaStatus("en",fixture()),/unlock later/);
 assert.match(friendAreaStatus("pt-BR",fixture()),/desbloqueados/);
 for(const invalid of [
  {...fixture(),shopOpen:true},
  {...fixture(),recruitmentEnabled:true},
  {...fixture(),members:[fixture().members[0],fixture().members[0]]},
  {...fixture(),areas:[{...fixture().areas[0],occupied:1}]},
  {...fixture(),areas:[{...fixture().areas[0],id:58}]},
 ]){
  assert.equal(parseStarterFriendAreas(invalid),null);
  assert.doesNotMatch(friendAreaStatus("es",invalid),/Wild Plains/);
 }
});
