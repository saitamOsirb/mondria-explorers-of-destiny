import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { organizePmdo } from "./organize-pmdo-local.mjs";

test("copies native paths, credits and metadata without modifying source; repeat is idempotent",async()=>{
  const root=await mkdtemp(join(tmpdir(),"mondria-library-"));
  try{
    const src=join(root,"raw"),dst=join(root,"mistery_dungeon");
    await mkdir(join(src,"Tile","24x24"),{recursive:true});
    await mkdir(join(src,"Sprite","0025"),{recursive:true});
    await writeFile(join(src,"Tile","24x24","BaseCamp.png"),"fixture");
    await writeFile(join(src,"Sprite","0025","AnimData.xml"),"<fixture/>");
    await writeFile(join(src,"spritebot_credits.txt"),"credits");
    await writeFile(join(src,"Sprite","0025","untrusted.exe"),"do not copy");
    const dry=await organizePmdo(src,dst,{dryRun:true});
    assert.equal(dry.total.planned,3);
    await assert.rejects(access(dst),{code:"ENOENT"});
    const first=await organizePmdo(src,dst);
    assert.equal(first.total.copied,3);
    assert.equal(await readFile(join(dst,"pmdo","metadata","spritebot_credits.txt"),"utf8"),"credits");
    assert.equal(await readFile(join(dst,"pmdo","Tile","24x24","BaseCamp.png"),"utf8"),"fixture");
    assert.equal(first.skipped.length,1);
    const repeat=await organizePmdo(src,dst);
    assert.equal(repeat.total.identical,3);
    assert.equal(repeat.total.copied,0);
    await writeFile(join(dst,"pmdo","Tile","24x24","BaseCamp.png"),"different");
    const conflict=await organizePmdo(src,dst);
    assert.deepEqual(conflict.conflicts,["Tile/24x24/BaseCamp.png"]);
    assert.equal(await readFile(join(dst,"pmdo","Tile","24x24","BaseCamp.png"),"utf8"),"different");
    assert.equal(await readFile(join(src,"Tile","24x24","BaseCamp.png"),"utf8"),"fixture");
    await assert.rejects(organizePmdo(src,join(src,"nested")),/must be separate/);
  }finally{await rm(root,{recursive:true,force:true});}
});
