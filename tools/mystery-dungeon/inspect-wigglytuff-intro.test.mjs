import test from "node:test";
import assert from "node:assert/strict";
import {matchIntroCommands} from "./inspect-wigglytuff-intro.mjs";
const marker=(n,i)=>({opcode:0x3b,argByte:n,argShort:n===0x19?4:0,arg1:0,arg2:0,offset:i*24});
test("intro signature requires the exact ordered grant/name/join commands and terminal",()=>{
 const commands=[marker(0x17,1),{opcode:0xdb},marker(0x18,3),marker(0x19,4),{opcode:0xef}];
 assert.deepEqual(matchIntroCommands(commands)?.map(m=>m.operation),[0x17,0x18,0x19]);
 assert.equal(matchIntroCommands(commands.slice(0,-1)),null);
 assert.equal(matchIntroCommands([commands[2],commands[0],commands[3],commands[4]]),null);
 assert.equal(matchIntroCommands([commands[0],commands[2],{...commands[3],argShort:0},commands[4]]),null);
 assert.equal(matchIntroCommands([commands[0],commands[0],...commands.slice(1)]),null);
});
