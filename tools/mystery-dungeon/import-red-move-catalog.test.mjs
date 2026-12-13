import test from "node:test";
import assert from "node:assert/strict";
import {gitBlobHash,buildMoveCatalog} from "./import-red-move-catalog.mjs";
test("git blob integrity includes the length prefix and raw bytes",()=>{
 assert.equal(gitBlobHash(Buffer.from("hello\n")),"ce013625030ba8dba906f756967f9e9ca394464a");
 assert.notEqual(gitBlobHash(Buffer.from("hello\r\n")),gitBlobHash(Buffer.from("hello\n")));
});
test("incomplete source cannot silently generate a catalog",()=>{
 assert.throws(()=>buildMoveCatalog([],[],""),/413 original move records/);
});
