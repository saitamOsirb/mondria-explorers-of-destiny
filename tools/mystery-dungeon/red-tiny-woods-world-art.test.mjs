import test from "node:test";
import assert from "node:assert/strict";
import {WORLD_ART,validWorldArtPng,worldArtQuad,impactFrame} from "./red-tiny-woods-world-art.mjs";
import {loadWorldArt} from "./red-tiny-woods-world-art-loader.mjs";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
function header(w,h){const b=Buffer.alloc(33);Buffer.from("89504e470d0a1a0a","hex").copy(b);b.writeUInt32BE(13,8);b.write("IHDR",12);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return b;}
test("stairs use one native tile and items retain native 16px",()=>{
 assert.deepEqual(worldArtQuad(WORLD_ART.stairs,0,12,12),{sx:0,sy:0,sw:24,sh:24,x:0,y:0,w:24,h:24});
 assert.deepEqual(worldArtQuad(WORLD_ART.ration,0,12,12),{sx:0,sy:0,sw:16,sh:16,x:4,y:4,w:16,h:16});
});
test("impact is 4 horizontal 64px frames, never stretched as a full sheet",()=>{
 assert.equal(impactFrame(.99),3);assert.equal(impactFrame(0),0);
 assert.equal(worldArtQuad(WORLD_ART.impact,3,12,12).sx,192);
 assert.ok(validWorldArtPng(header(256,64),WORLD_ART.impact));assert.ok(!validWorldArtPng(header(64,256),WORLD_ART.impact));
});
test("loader detects absent and wrong-sized local resources without failing the scene",async()=>{
 const root=await mkdtemp(join(tmpdir(),"mondria-world-art-"));
 try{await mkdir(join(root,"Object"));await mkdir(join(root,"Item"));await writeFile(join(root,WORLD_ART.stairs.file),header(24,24));await writeFile(join(root,WORLD_ART.ration.file),header(32,32));
 const result=await loadWorldArt(root);assert.deepEqual([...result.files.keys()],["stairs"]);assert.equal(result.missing.length,4);assert.ok(result.missing.some(x=>x.key==="ration"));
 }finally{await rm(root,{recursive:true,force:true});}
});
