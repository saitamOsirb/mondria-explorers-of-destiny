// Refresh both installed HTML entrypoints; do not re-encode private assets.
import {readFile,writeFile,rename,rm} from "node:fs/promises";
import {assetMetadata} from "../assets/media-profiles.mjs";
import {fileURLToPath} from "node:url";
const root=new URL("../../client/public/dungeon/awakening/",import.meta.url);
const manifestPath=new URL("manifest.json",root);
const manifest=JSON.parse(await readFile(manifestPath,"utf8"));
if(manifest.version!==1||!manifest.files?.["tiny-woods-engine.mjs"])throw Error("Install awakening resources before syncing the UI.");
const sources=[["tiny-woods-presentation.mjs",new URL("./red-tiny-woods-presentation.mjs",import.meta.url)],["tiny-woods-combat.mjs",new URL("./red-tiny-woods-combat.mjs",import.meta.url)],["tiny-woods.html",new URL("./red-tiny-woods.html",import.meta.url)],["index.html",new URL("./reference-client/awakening/index.html",import.meta.url)]];
const entries=[];
for(const [name,source] of sources){
 const dest=new URL(name,root),old=await readFile(dest),meta=await assetMetadata(fileURLToPath(dest));
 if(meta.sha256!==manifest.files[name]?.sha256)throw Error("Local "+name+" differs from its manifest; reimport to avoid overwriting custom edits.");
 entries.push({name,dest,old,bytes:await readFile(source),temp:new URL(name+".sync-"+process.pid,root)});
}
const tempManifest=new URL("manifest.json.sync-"+process.pid,root),installed=[];
try{
 for(const e of entries){await writeFile(e.temp,e.bytes,{flag:"wx"});manifest.files[e.name]=await assetMetadata(fileURLToPath(e.temp));}
 await writeFile(tempManifest,JSON.stringify(manifest,null,2),{flag:"wx"});
 for(const e of entries){await rename(e.temp,e.dest);installed.push(e);}
 await rename(tempManifest,manifestPath);
 console.log("Explorers awakening and expedition UI updated; map, sprite and audio assets unchanged.");
}catch(error){for(const e of installed)await writeFile(e.dest,e.old);throw error;}
finally{for(const e of entries)await rm(e.temp,{force:true});await rm(tempManifest,{force:true});}
