// Explicit, targeted local acquisition from the same SpriteCollab revision
// used by the portrait catalog. No ROM fallback or tracked binary assets.
import {readFile,writeFile,mkdir,mkdtemp,rename,rm,stat} from "node:fs/promises";
import {join,dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {loadAwakeningSprite} from "./red-awakening.mjs";
export const REVISION="1ba5fbb107f61b1b099915313bea08bbf5a04957";
const BASE="https://raw.githubusercontent.com/PMDCollab/SpriteCollab/"+REVISION+"/";
export const FILES=Object.freeze([
 ["sprite/0040/AnimData.xml","Sprite/0040/AnimData.xml","64d16bdafab62c62d31c869948009bb7c22df8fb"],
 ["sprite/0040/Idle-Anim.png","Sprite/0040/Idle-Anim.png","1d99f9e09e1b17f23f70071074c2f4c96f3917cd"],
 ["sprite/0040/Walk-Anim.png","Sprite/0040/Walk-Anim.png","4c093f1eeed090787a302db981aa2d235453c623"],
 ["sprite/0040/Idle-Shadow.png","Sprite/0040/Idle-Shadow.png","72495a218ec0cafabe20ddbcb25d6e4b2c1a83c4"],
 ["sprite/0040/Walk-Shadow.png","Sprite/0040/Walk-Shadow.png","85569e84d5bc587bd00058b2062afdadde36371f"],
 ["sprite/0040/credits.txt","Sprite/0040/credits.txt","5f68ef77d2553d5f3e027fdbe7537cc529cc4baa"],
 ["LICENSE.md","LICENSE.md","2d957ecc26984781602d44e0bb7b813e18370996"]
].map(Object.freeze));
export function gitBlobHash(bytes){return createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");}
async function validate(root,files){
 for(const [source,target,hash] of files){
  const bytes=await readFile(join(root,target));
  if(gitBlobHash(bytes)!==hash)throw Error("SpriteCollab blob mismatch: "+source);
 }
}
async function exists(path){try{await stat(path);return true;}catch(e){if(e.code==="ENOENT")return false;throw e;}}
export async function ensureSource(root,{download=fetch,files=FILES,check=async path=>{
 for(const [motion,w,h] of [["Idle",32,48],["Walk",32,40]]){
  const s=await loadAwakeningSprite(path,40,motion);
  if(s.width!==w||s.height!==h||s.sheetWidth!==w*4||s.sheetHeight!==h*8||!s.hasShadow)throw Error("Unexpected Wigglytuff "+motion+" sheet");
 }
}}={}){
 if(await exists(root)){await validate(root,files);await check(root);return root;}
 await mkdir(dirname(root),{recursive:true});
 const stage=await mkdtemp(join(dirname(root),".wigglytuff-source-"));
 try{
  for(const [source,target,hash] of files){
   const response=await download(BASE+source,{signal:AbortSignal.timeout(30000)});
   if(!response.ok)throw Error("SpriteCollab download failed: "+source+" HTTP "+response.status);
   const bytes=Buffer.from(await response.arrayBuffer());
   if(bytes.length>2*1024*1024||gitBlobHash(bytes)!==hash)throw Error("SpriteCollab blob mismatch: "+source);
   const dest=join(stage,target);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,bytes,{flag:"wx"});
  }
  await validate(stage,files);await check(stage);
  await writeFile(join(stage,"SOURCE.json"),JSON.stringify({repository:"https://github.com/PMDCollab/SpriteCollab",revision:REVISION,files},null,2)+"\n");
  // Refuse to overwrite any existing local source.
  if(await exists(root))throw Error("Sprite source already exists: "+root);
  await rename(stage,root);return root;
 }finally{await rm(stage,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==2)throw Error("Usage: npm run gba:wigglytuff:install-local");
 const here=dirname(fileURLToPath(import.meta.url));
 const root=await ensureSource(join(here,"local-rom-assets","spritecollab-wigglytuff-"+REVISION.slice(0,8)));
 const result=spawnSync(process.execPath,[join(here,"repair-explorers-story-assets.mjs"),"--wigglytuff-intro","--assets",root],{stdio:"inherit"});
 if(result.error||result.status!==0)throw Error("Wigglytuff scene installation failed: "+(result.error?.message??result.status));
 console.log("Verified SpriteCollab 0040 source: "+root);
}
