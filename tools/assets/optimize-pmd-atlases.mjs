import { readdir, readFile, rename, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { imageArgs, runConversion, MAX_TEXTURE_SIZE } from "./media-profiles.mjs";

const root = fileURLToPath(new URL("../../client/public/dungeon/pmd", import.meta.url));
const apply = process.argv.includes("--apply");
const ffmpeg = process.env.FFMPEG || "ffmpeg";
async function* pngs(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* pngs(path);
    else if (entry.isFile() && /-Anim\.png$/i.test(entry.name)) yield path;
  }
}
function pixels(path, width, height) {
  const r = spawnSync(ffmpeg, ["-v","error","-nostdin","-i",path,"-frames:v","1","-f","rawvideo","-pix_fmt","rgba","-"], {maxBuffer: width*height*4+65536});
  if(r.error || r.status !== 0 || r.stdout.length !== width*height*4) throw Error("RGBA decode failed: "+path);
  // Invisible RGB has no visual meaning; alpha and every visible pixel must match.
  for(let i=0;i<r.stdout.length;i+=4) if(r.stdout[i+3]===0) r.stdout.fill(0,i,i+3);
  return r.stdout;
}
let count=0, before=0, after=0, skipped=0, failed=0;
for await(const path of pngs(root)) {
  const data=await readFile(path);
  const width=data.readUInt32BE(16),height=data.readUInt32BE(20);
  if(width<1||height<1||width>MAX_TEXTURE_SIZE||height>MAX_TEXTURE_SIZE){
    console.warn("Requires atlas split:",path,width,height); skipped++; continue;
  }
  count++; before+=data.length;
  if(!apply) continue;
  const target=path.replace(/\.png$/i,".webp"), temp=target+".tmp.webp";
  try {
    runConversion(imageArgs(path,temp,{pixelArt:true}),ffmpeg);
    if(!pixels(path,width,height).equals(pixels(temp,width,height))) throw Error("Lossless pixel verification failed");
    const size=(await stat(temp)).size;
    if(size>=data.length){await rm(temp);after+=data.length;skipped++;continue;}
    // Existing outputs are not silently overwritten.
    try{await stat(target);throw Error("Target already exists: "+target);}catch(e){if(e.code!=="ENOENT")throw e;}
    await rename(temp,target);
    await rm(path);
    after+=size;
  } catch(e){await rm(temp,{force:true});failed++;after+=data.length;console.error(path,e.message);}
}
console.log(JSON.stringify({mode:apply?"apply":"audit",eligible:count,beforeBytes:before,afterBytes:apply?after:null,skipped,failed},null,2));
if(failed)process.exitCode=1;
