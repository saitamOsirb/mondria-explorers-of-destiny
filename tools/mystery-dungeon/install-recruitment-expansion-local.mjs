// Pinned SpriteCollab expansion; preserve the already installed first three species.
import {join,dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {readFile} from "node:fs/promises";
import {ensureSource,REVISION} from "./install-wigglytuff-local.mjs";
import {loadAwakeningSprite} from "./red-awakening.mjs";
export const XML_HASHES=Object.freeze({"21":"7d78475941a54384605749b8e60947397618207c","74":"953251496b4ed5474f7e574b07247029a54ad8d1","127":"495639d863dbb3ee7e4004c9ce11e27f7c48143f","236":"3e2c8f1b587f966bf62bc37d9bfaf955a2ac27da","239":"e1200991f50d745cac72f5f7859ef17d83698d01","261":"75578e026b655cc9bdc3e8e8a7463c3652eded1c","263":"e464551c4762d071c853d2434f3f24ce2abd17d8","304":"4729d55e2a56cd34a67fc2b603a3533e9c21deed","307":"923fc68bb33ceb831d9cbbed6b5df53bfd14ccee","311":"5de4dab6b825488b1fd93abbd52d13384eae17d8","312":"5de4dab6b825488b1fd93abbd52d13384eae17d8","343":"6e16e28e6e1ad7096afcc1fc18ecbb308256f569","374":"8fd7272c031a54f8d8ff77caf6f7cf0c6b49c3d2"});
export const PROFILES=Object.freeze({"21":[["Idle",24,40,6],["Walk",32,40,5],["Attack",64,80,14],["Hurt",40,56,2]],"74":[["Idle",32,24,4],["Walk",32,32,4],["Attack",72,80,14],["Hurt",40,48,2]],"127":[["Idle",32,48,5],["Walk",32,48,4],["Attack",64,80,10],["Hurt",40,64,2]],"236":[["Idle",24,48,7],["Walk",24,40,4],["Attack",72,80,10],["Hurt",48,64,2]],"239":[["Idle",32,56,4],["Walk",32,48,4],["Attack",72,88,10],["Hurt",56,64,2]],"261":[["Idle",24,40,6],["Walk",32,48,5],["Attack",64,80,11],["Hurt",48,64,2],["Faint",32,48,4]],"263":[["Idle",32,40,6],["Walk",40,40,7],["Attack",64,72,12],["Hurt",48,64,2]],"304":[["Idle",24,32,4],["Walk",24,24,4],["Attack",72,72,10],["Hurt",48,48,2],["Faint",32,24,4]],"307":[["Idle",24,32,4],["Walk",24,40,8],["Attack",64,72,10],["Hurt",56,64,2]],"311":[["Idle",24,32,4],["Walk",24,40,8],["Attack",72,80,11],["Hurt",48,56,2],["Faint",32,32,4]],"312":[["Idle",24,32,4],["Walk",24,40,8],["Attack",72,80,11],["Hurt",48,56,2],["Faint",32,32,4]],"343":[["Idle",32,40,6],["Walk",32,48,16],["Attack",72,72,17],["Hurt",40,56,2]],"374":[["Idle",32,40,8],["Walk",32,48,8],["Attack",72,72,17],["Hurt",56,72,2]]});
const license=["LICENSE.md","LICENSE.md","2d957ecc26984781602d44e0bb7b813e18370996"];
function expected(id){
 const dir=String(id).padStart(4,"0");
 return ["AnimData.xml",...PROFILES[id].flatMap(([motion])=>[motion+"-Anim.png",motion+"-Shadow.png"]),"credits.txt"].map(name=>["sprite/"+dir+"/"+name,"Sprite/"+dir+"/"+name]);
}
export function verifyManifest(files){
 const wanted=Object.keys(PROFILES).flatMap(expected);
 wanted.push(license.slice(0,2));
 if(!Array.isArray(files)||files.length!==wanted.length)throw Error("Incomplete pinned recruitment manifest");
 const byPath=new Map(files.map(row=>[row[0],row]));
 for(const [source,target] of wanted){
  const row=byPath.get(source);
  if(!row||row.length!==3||row[1]!==target||!/^[a-f0-9]{40}$/.test(row[2]))throw Error("Invalid pinned blob: "+source);
  if(source.endsWith("/AnimData.xml")&&row[2]!==XML_HASHES[Number(source.split("/")[1])])throw Error("Unexpected XML revision: "+source);
  if(source==="LICENSE.md"&&row[2]!==license[2])throw Error("Unexpected license revision");
 }
 return files;
}
export async function discoverFiles(download=fetch){
 const files=[];
 for(const id of Object.keys(PROFILES)){
  const dir=String(id).padStart(4,"0");
  const url="https://api.github.com/repos/PMDCollab/SpriteCollab/contents/sprite/"+dir+"?ref="+REVISION;
  const response=await download(url,{headers:{"Accept":"application/vnd.github+json"},signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error("Pinned SpriteCollab directory "+dir+": HTTP "+response.status);
  const rows=await response.json();
  if(!Array.isArray(rows))throw Error("Invalid directory listing "+dir);
  for(const [source,target] of expected(id)){
   const row=rows.find(x=>x.type==="file"&&x.path===source);
   if(!row||row.size>2*1024*1024)throw Error("Missing or oversized PMD resource: "+source);
   files.push([source,target,row.sha]);
  }
 }
 return verifyManifest([...files,license]);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const here=dirname(fileURLToPath(import.meta.url)),root=join(here,"local-rom-assets","spritecollab-recruitment-expanded-"+REVISION.slice(0,8));
 let files;
 try{
  const cached=JSON.parse(await readFile(join(root,"SOURCE.json"),"utf8"));
  if(cached.revision!==REVISION)throw Error("Unexpected local SpriteCollab revision");
  files=verifyManifest(cached.files);
 }catch(error){if(error.code!=="ENOENT")throw error;files=await discoverFiles();}
 await ensureSource(root,{files,check:async path=>{
  for(const [id,rows] of Object.entries(PROFILES))for(const [motion,w,h,n] of rows){
   const s=await loadAwakeningSprite(path,Number(id),motion);
   if(s.width!==w||s.height!==h||s.sheetWidth!==w*n||![1,8].includes(s.sheetHeight/h)||!s.hasShadow)throw Error("Invalid pinned PMD "+id+" "+motion);
  }
 }});
 const result=spawnSync(process.execPath,[join(here,"repair-explorers-story-assets.mjs"),"--repair-all-pmd","--species",Object.keys(PROFILES).join(","),"--assets",root],{stdio:"inherit"});
 if(result.error||result.status!==0)throw Error("Expanded recruitment sprite installation failed");
 console.log("Verified "+Object.keys(PROFILES).length+" additional species; existing three-species installation untouched.");
}
