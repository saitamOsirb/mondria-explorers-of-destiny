import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const read=p=>readFile(new URL(p,import.meta.url),"utf8");
test("campaign uses the tested Tiny Woods presentation and original song 125",async()=>{
 const [html,importer,client,visual,audio,server]=await Promise.all(["./red-tiny-woods.html","./import-explorers-awakening.mjs","../../client/game/src/lobby/account-campaigns.ts","./red-tiny-woods-visual.ts","./red-tiny-woods-combat.mjs","../../server/test/compat/src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.ts"].map(read));
 assert.ok(client.includes("tiny-woods.html?campaign=1"));
 assert.ok(!client.includes("new DungeonUiRuntime"));
 assert.ok(importer.includes("red-tiny-woods-visual.ts"));
 assert.ok(!visual.includes("stepSkyDungeon"));
 assert.ok(html.includes("if(campaign){"));
 assert.ok(html.includes('post("mondria-tiny-woods-turn"'));
 assert.ok(client.includes('event.source!==frame.contentWindow'));
 assert.ok(server.includes("events:result.accepted?result.events:[]"));
 assert.ok(audio.includes('"music":125'));
 assert.ok(client.includes("audio/125.webm"));
});
