import test from "node:test";
import assert from "node:assert/strict";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {buildPreviewModule} from "./red-intro-pixi-bundle.mjs";
const here=dirname(fileURLToPath(import.meta.url));
test("browser bundle reuses actual solo engine and three-floor rescue stage",async()=>{
 const bytes=await buildPreviewModule(resolve(here,"../../client"),join(here,"red-tiny-woods-engine.ts"));
 const m=await import("data:text/javascript;base64,"+Buffer.from(bytes).toString("base64"));
 const run=m.startTinyWoods(25,1234,4),view=m.projectTinyWoods(run);
 assert.equal(view.dungeonId,"tiny-woods");assert.equal(view.floorNumber,1);assert.equal(view.totalFloors,3);assert.equal(view.hero.speciesId,25);assert.deepEqual(view.teamProgress,[{role:"companion",speciesId:4,dungeonLevel:0,dungeonExperience:0}]);
 const result=m.stepTinyWoods(run,{type:"wait",expectedRevision:0});assert.equal(result.accepted,true);assert.equal(result.run.revision,1);
 assert.equal(m.stepTinyWoods(result.run,{type:"wait",expectedRevision:0}).accepted,false);
});
