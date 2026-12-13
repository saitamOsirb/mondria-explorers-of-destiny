import test from "node:test";
import assert from "node:assert/strict";
import { RED_CHARGE_PROFILES, redChargeProfile, redChargeTerrainAllowed, redChargeImmediate, redChargeReleaseMultiplierQ8, redChargeHitPolicy } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-charge-rules.js";

test("nine original charge profiles preserve PMD internal IDs, PP and immutable secondary chances", () => {
  assert.deepEqual(RED_CHARGE_PROFILES.map(p => [p.moveId, p.basePp]), [[151,9],[100,9],[60,13],[75,10],[348,15],[153,12],[205,11],[156,12],[8,12]]);
  assert.equal(redChargeProfile(61), undefined); // Bide is a distinct mechanic.
  assert.deepEqual(redChargeProfile(100)?.secondary, {status:"flinch",chance:25});
  assert.deepEqual(redChargeProfile(205)?.secondary, {status:"paralysis",chance:30});
  assert.ok(Object.isFrozen(RED_CHARGE_PROFILES));
  assert.ok(Object.isFrozen(redChargeProfile(205)?.secondary));
});
test("Dig and Dive check original terrain predicates", () => {
  assert.equal(redChargeTerrainAllowed("digging", {isGround:true,isNormalTerrain:true}), true);
  assert.equal(redChargeTerrainAllowed("digging", {isGround:true,isNormalTerrain:false}), false);
  assert.equal(redChargeTerrainAllowed("digging", {isGround:false,isNormalTerrain:false}), false);
  assert.equal(redChargeTerrainAllowed("diving", {isGround:false,isNormalTerrain:false}), true);
  assert.equal(redChargeTerrainAllowed("diving", {isGround:true,isNormalTerrain:true}), false);
  assert.equal(redChargeTerrainAllowed("flying", {isGround:false,isNormalTerrain:false}), true);
});
test("only sunny SolarBeam skips charge and adverse weather halves its release multiplier", () => {
  for (const p of RED_CHARGE_PROFILES) {
    assert.equal(redChargeImmediate(p.kind,"sunny"),p.kind==="solar-beam");
    assert.equal(redChargeImmediate(p.kind,"clear"),false);
    assert.equal(redChargeReleaseMultiplierQ8(p.kind,"clear"),512);
    for (const weather of ["sandstorm","rain","hail"] as const) {
      assert.equal(redChargeReleaseMultiplierQ8(p.kind,weather),p.kind==="solar-beam"?256:512);
    }
  }
});
test("airborne exception matrix doubles Gust and Twister but not Thunder or Sky Uppercut", () => {
  for (const kind of ["flying","bouncing"] as const) {
    for (const id of [57,162]) assert.deepEqual(redChargeHitPolicy(kind,id),{allowed:true,multiplierQ8:512});
    for (const id of [64,136]) assert.deepEqual(redChargeHitPolicy(kind,id),{allowed:true,multiplierQ8:256});
    for (const id of [1,188,118,219]) assert.equal(redChargeHitPolicy(kind,id).allowed,false);
  }
});
test("diving permits only Surf and Whirlpool; digging includes resolved Earthquake Nature Power", () => {
  for (const id of [32,219]) assert.deepEqual(redChargeHitPolicy("diving",id),{allowed:true,multiplierQ8:512});
  assert.equal(redChargeHitPolicy("diving",118).allowed,false);
  for (const id of [118,296]) assert.deepEqual(redChargeHitPolicy("digging",id),{allowed:true,multiplierQ8:512});
  assert.deepEqual(redChargeHitPolicy("digging",119,118),{allowed:true,multiplierQ8:512});
  assert.equal(redChargeHitPolicy("digging",119).allowed,false);
  assert.equal(redChargeHitPolicy("digging",119,219).allowed,false);
  assert.equal(redChargeHitPolicy("digging",64).allowed,false);
});
test("ordinary charge states do not grant semi-invulnerability", () => {
  for (const kind of [null,"solar-beam","sky-attack","razor-wind","focus-punch","skull-bash"] as const) {
    assert.deepEqual(redChargeHitPolicy(kind,1),{allowed:true,multiplierQ8:256});
  }
});
