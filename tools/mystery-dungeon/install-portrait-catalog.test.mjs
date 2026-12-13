import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,readFile,rm,rename} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {discoverPortraits,validatePortraitPng,installPortraitCatalog} from "./install-portrait-catalog.mjs";
const png=Buffer.alloc(24);Buffer.from("89504e470d0a1a0a","hex").copy(png);png.write("IHDR",12);png.writeUInt32BE(40,16);png.writeUInt32BE(40,20);
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),"portrait-test-"));t.after(()=>rm(root,{recursive:true,force:true}));
 const assets=join(root,"source"),destination=join(root,"published");
 for(const path of ["0001/Normal.png","0001/Happy.png","0001/Normal^.png","0001/0002/Angry.png","1025/Normal.png"]){const full=join(assets,"Portrait",path);await mkdir(join(full,".."),{recursive:true});await writeFile(full,png);}
 await writeFile(join(assets,"Portrait","0001","credits.txt"),"ignored");
 return {assets,destination};
}
test("discovers all species, nested variants and expressions",async t=>{
 const {assets}=await fixture(t);
 assert.deepEqual((await discoverPortraits(assets)).sort(),["0001/0002/Angry.png","0001/Happy.png","0001/Normal.png","0001/Normal^.png","1025/Normal.png"]);
 assert.throws(()=>validatePortraitPng(Buffer.alloc(24),"bad"),/40x40/);
});
test("conversion failure preserves existing publication",async t=>{
 const {assets,destination}=await fixture(t);await mkdir(destination);await writeFile(join(destination,"old"),"old");
 await assert.rejects(installPortraitCatalog(assets,{destination,convert(){throw Error("encoder unavailable");}}),/encoder unavailable/);
 assert.equal(await readFile(join(destination,"old"),"utf8"),"old");
});
test("rejects destination overlapping original assets",async t=>{
 const {assets}=await fixture(t);await assert.rejects(installPortraitCatalog(assets,{destination:assets}),/overlap/);
});

test("accepts a portrait-only library and lowercase upstream directory",async t=>{
 const {assets}=await fixture(t);
 assert.equal((await discoverPortraits(join(assets,"Portrait"))).length,5);
 const alternate=join(assets,"portrait-temp");await rename(join(assets,"Portrait"),alternate);await rename(alternate,join(assets,"portrait"));
 assert.equal((await discoverPortraits(assets)).length,5);
});
