import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const source=await readFile(new URL("../../client/game/src/lobby/account-campaigns.ts",import.meta.url),"utf8");

test("selecting an existing save requests its expedition before resolving the dungeon",()=>{
 const body=source.split("function showSave(save:Save,enterImmediately:boolean){")[1]?.split("\n function requestExpeditionState(){")[0];
 assert.ok(body,"showSave implementation not found");
 const calls=[];
 const execute=new Function("save","enterImmediately","clear","root","note","tr","requestExpeditionState",
  "let draftId='draft',pendingIdentity={},selected=null,lastView={},autoEnter=false;\n"+body.slice(0,body.lastIndexOf("}"))+"\nreturn {draftId,pendingIdentity,selected,lastView,autoEnter};");
 for(const enterImmediately of [false,true]){
  calls.length=0;
  const save={id:"saved-campaign",hero:158,partner:25};
  const state=execute(save,enterImmediately,()=>calls.push("clear"),{append:message=>calls.push(message)},message=>message,(es,en)=>es,()=>calls.push("request"));
  assert.deepEqual(calls,["clear","Recuperando partida…","request"]);
  assert.equal(state.selected,save);assert.equal(state.lastView,null);assert.equal(state.autoEnter,enterImmediately);
 }
});

test("the stage-specific loading message is resolved only after receiving the expedition",()=>{
 const body=source.split("function renderExpedition(view:DungeonView){")[1]?.split("function postExpedition")[0];
 assert.ok(body);
 assert.match(body,/const thunderwave=view\.dungeonId==="thunderwave-cave";/);
 assert.match(body,/note\(thunderwave\?/);
 assert.match(source,/try\{showSave\(d\.save,requested==="create"\);\}catch\(error\)/);
});
