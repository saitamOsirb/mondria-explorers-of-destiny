import test from "node:test";
import assert from "node:assert/strict";
import {matchIntroCommands,summarizeWigglytuffIntro} from "./inspect-wigglytuff-intro.mjs";
const marker=(n,i)=>({opcode:0x3b,argByte:n,argShort:n===0x19?4:0,arg1:0,arg2:0,offset:i*24});
test("intro signature requires the exact ordered grant/name/join commands and terminal",()=>{
 const commands=[marker(0x17,1),{opcode:0xdb},marker(0x18,3),marker(0x19,4),{opcode:0xef}];
 assert.deepEqual(matchIntroCommands(commands)?.map(m=>m.operation),[0x17,0x18,0x19]);
 assert.equal(matchIntroCommands(commands.slice(0,-1)),null);
 assert.equal(matchIntroCommands([commands[2],commands[0],commands[3],commands[4]]),null);
 assert.equal(matchIntroCommands([commands[0],commands[2],{...commands[3],argShort:0},commands[4]]),null);
 assert.equal(matchIntroCommands([commands[0],commands[0],...commands.slice(1)]),null);
});

test("compact report retains unresolved text and scenario writes without dumping commands",()=>{
 const commands=[{opcode:52,offset:24,message:{status:"validated-five-language-block",languages:[{language:"es",unknownTokenCount:2},{language:"en",unknownTokenCount:0}]}},{opcode:239,offset:48}];
 const result=summarizeWigglytuffIntro({scene:"wigglytuff-intro",status:"unique-script-signature-candidate",candidates:[{nativeMapId:1,group:5,sector:0,commands,actors:[],stations:[{status:"bounded",commands:[{opcode:169,arg1:5,arg2:4}]}]}]});
 const c=result.candidates[0];
 assert.equal(c.commandCount,2);
 assert.equal(c.messageCount,1);
 assert.deepEqual(c.unresolvedMessages[0].languages,[{language:"es",unknownTokenCount:2}]);
 assert.equal(c.scenarioWrites[0].arg2,4);
 assert.equal(c.commands,undefined);
 assert.equal(result.active,false);
});
