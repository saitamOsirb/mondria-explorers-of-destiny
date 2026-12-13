import test from "node:test";
import assert from "node:assert/strict";
import {tokenizeGroundText} from "./ground-localized-text-reader.mjs";
test("documented Western and multibyte quote glyphs are decoded",()=>{
 const result=tokenizeGroundText(Buffer.from([0x81,0x67,0x41,0x81,0x68,0x92]));
 assert.equal(result.plainText,"“A”’");assert.equal(result.unknownTokenCount,0);
});
test("known alignment parameters are preserved, unknown parameters remain opaque",()=>{
 const result=tokenizeGroundText(Buffer.from("#>118.Hello","latin1"));
 assert.equal(result.tokens[0].kind,"alignment-parameter");assert.equal(result.tokens[0].parameter,118);
 assert.equal(result.plainText,"Hello");assert.equal(result.unknownTokenCount,0);
 assert.equal(tokenizeGroundText(Buffer.from("#>999.Hello","latin1")).unknownTokenCount,1);
});

test("B24P letter's single-byte quote forms match the documented Western font",()=>{
 const decoded=tokenizeGroundText(Buffer.from([0x93,0x41,0x94]));
 assert.equal(decoded.plainText,"“A”");
 assert.equal(decoded.unknownTokenCount,0);
});
