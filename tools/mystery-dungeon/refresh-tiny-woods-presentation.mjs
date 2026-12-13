// Refresh only the two changed presentation files in a previously imported package.
import {readFile,writeFile,rename,rm} from "node:fs/promises";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const here=dirname(fileURLToPath(import.meta.url)),dest=join(here,"../../client/public/dungeon/awakening");
const manifestPath=join(dest,"manifest.json");
const manifest=JSON.parse(await readFile(manifestPath,"utf8"));
const files=[["tiny-woods.html","red-tiny-woods.html"],["tiny-woods-presentation.mjs","red-tiny-woods-presentation.mjs"]];
if(manifest.version!==1||![...files.map(([name])=>name),"tiny-woods-engine.mjs","tiny-woods-atlas.webp","audio/125.webm"].every(name=>manifest.files?.[name]))throw Error("Run the full awakening importer first.");
const staged=[];
try{
 for(const [name,source] of files){
  const target=join(dest,name);
  await readFile(target);
  const bytes=await readFile(join(here,source));
  const temporary=target+".refresh-"+process.pid;
  staged.push([temporary,target]);
  await writeFile(temporary,bytes,{flag:"wx"});
  manifest.files[name]={bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")};
 }
 const temporary=manifestPath+".refresh-"+process.pid;
 staged.push([temporary,manifestPath]);
 await writeFile(temporary,JSON.stringify(manifest,null,2),{flag:"wx"});
 for(const [temp,target] of staged)await rename(temp,target);
 console.log("Updated Tiny Woods presentation; existing images and audio were not modified.");
}finally{for(const [temp] of staged)await rm(temp,{force:true});}
