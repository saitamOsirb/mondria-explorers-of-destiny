import test from "node:test";
import assert from "node:assert/strict";
import {magnemiteReactions,MAGNEMITE_REWARD_PAGES} from "../game/src/lobby/account-magnemite-scene.mjs";
test("GS180 rescue message slots and smile sequence",()=>{
 assert.deepEqual([0,1,2,3,4].map(p=>magnemiteReactions(p).speakerSlot),[4,5,4,3,2]);
 assert.deepEqual([0,1,2,3,4].map(p=>magnemiteReactions(p).actors.filter(a=>a.effect).map(a=>a.slot)),[[4],[5],[4],[3],[]]);
 assert.equal(magnemiteReactions(0).actors[2].turns.length,17);
 assert.equal(magnemiteReactions(1).actors[3].turns.length,9);
 assert.deepEqual(MAGNEMITE_REWARD_PAGES.map(r=>r.nativeId),[3,58,63]);
 assert.throws(()=>magnemiteReactions(5));
});
