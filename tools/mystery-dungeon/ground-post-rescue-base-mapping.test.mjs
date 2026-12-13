import test from "node:test";
import assert from "node:assert/strict";
import {discoverBaseStoryGroups} from "./ground-post-rescue-base-mapping.mjs";
const actor=(kind,directionRaw,xTiles,yTiles,xFlags=2,yFlags=2)=>({kind,directionRaw,position:{xTiles,yTiles,xFlags,yFlags}});
const sector=(lives)=>({sector:0,lives,stations:[{scriptOffset:128}]});
test("base group mapping discovers formation and conversation without fixed numeric delta",()=>{
 const groups=[{group:16,sectors:[sector([actor(0,4,34,46),actor(34,4,37,46)])]},
 {group:18,sectors:[sector([actor(34,4,34,32)])]}];
 const result=discoverBaseStoryGroups({groups});
 assert.equal(result[0].candidates[0].group,16);
 assert.equal(result[2].candidates[0].group,18);
 assert.equal(result[1].status,"no-placement-match");
 groups.push({...groups[0],group:30});
 assert.equal(discoverBaseStoryGroups({groups})[0].status,"ambiguous-placement-candidates");
});

test("reference request scene preserves partner south-facing placement",()=>{
 const header={groups:[{group:19,sectors:[sector([actor(0,4,31,36),actor(34,0,34,38,0,2)])]}]};
 assert.equal(discoverBaseStoryGroups(header)[3].candidates[0].group,19);
});
