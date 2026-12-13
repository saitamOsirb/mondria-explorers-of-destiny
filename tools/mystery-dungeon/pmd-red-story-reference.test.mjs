import test from "node:test";
import assert from "node:assert/strict";
import {join} from "node:path";
import {PMD_RED_COMMIT,storyReferencePath} from "./pmd-red-story-reference.mjs";
const dir=join("local","reference"),legacy=join(dir,"pmd-red"),pinned=join(dir,"pmd-red-"+PMD_RED_COMMIT);
test("new story revision never overwrites a previous checkout",()=>{
 assert.equal(storyReferencePath(dir,PMD_RED_COMMIT,{exists:p=>p===legacy,matches:()=>false}),pinned);
 assert.equal(storyReferencePath(dir,PMD_RED_COMMIT,{exists:p=>p===legacy,matches:()=>true}),legacy);
 assert.equal(storyReferencePath(dir,PMD_RED_COMMIT,{exists:()=>false,matches:()=>{throw Error("must not inspect absent directory")}}),pinned);
 assert.equal(storyReferencePath(dir,PMD_RED_COMMIT,{exists:()=>true,matches:()=>{throw Error("must not silently switch from existing pinned directory")}}),pinned);
});
