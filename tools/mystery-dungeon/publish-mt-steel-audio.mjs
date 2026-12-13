// Publish ONLY the already optimized, owner-authorized song 120.
// Never stage the owner's generated quiz/manifest or any ROM data.
import {spawnSync} from "node:child_process";
import {readFile,writeFile,mkdtemp,mkdir,copyFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {assetMetadata} from "../assets/media-profiles.mjs";
const root=resolve(fileURLToPath(new URL("../..",import.meta.url)));
const relative="client/public/dungeon/awakening";
const id=120,name="audio/"+id+".webm";
const args=process.argv.slice(2),publish=args.includes("--publish");
if(args.some(a=>a!=="--publish"))throw Error("Usage: node "+process.argv[1]+" [--publish]");
function run(command,params,cwd=root){
 const result=spawnSync(command,params,{cwd,encoding:"utf8",maxBuffer:4*1024*1024});
 if(result.error||result.status!==0)throw Error(command+" "+params.join(" ")+": "+(result.error?.message||result.stderr||result.stdout));
 return result.stdout.trim();
}
const git=(params,cwd=root)=>run("git",params,cwd);
const source=join(root,relative,name),local=JSON.parse(await readFile(join(root,relative,"manifest.json"),"utf8"));
const bytes=await assetMetadata(source),entry=local.files?.[name];
if(!entry||entry.sha256!==bytes.sha256||entry.bytes!==bytes.bytes)throw Error("Local song 120 does not match the verified manifest. Run the audio repair first.");
if(bytes.bytes<32||bytes.bytes>10*1024*1024)throw Error("Unexpected optimized audio size; refusing publication.");
const probe=JSON.parse(run(process.env.FFPROBE||"ffprobe",["-v","error","-show_streams","-show_format","-of","json",source]));
const streams=probe.streams??[],duration=Number(probe.format?.duration),rate=bytes.bytes*8/duration;
if(streams.length!==1||streams[0].codec_name!=="opus"||streams[0].codec_type!=="audio"||streams[0].channels!==2||!probe.format?.format_name?.split(",").includes("webm")||!Number.isFinite(duration)||duration<=0||!Number.isFinite(rate)||rate>145000)throw Error("Expected optimized WebM/Opus stereo, average bitrate <=145 kbps including overhead.");
console.log(JSON.stringify({song:id,format:"WebM/Opus",channels:2,bytes:bytes.bytes,durationSeconds:duration,averageKbps:Math.round(rate/1000),sha256:bytes.sha256},null,2));
if(publish){
 const remote=git(["remote","get-url","origin"]);
 if(!/github\.com[:/]saitamOsirb\/mondria-explorers-of-destiny(?:\.git)?$/i.test(remote))throw Error("Unexpected origin; refusing publication.");
 git(["fetch","origin","main"]);
 const base=git(["rev-parse","origin/main"]);
 const temp=await mkdtemp(join(tmpdir(),"mondria-publish-audio-")),work=join(temp,"checkout");
 let added=false,committed=false,pushed=false;
 try{
  git(["worktree","add","--detach",work,base]);added=true;
  const dest=join(work,relative);
  const manifestPath=join(dest,"manifest.json"),quizPath=join(dest,"quiz.json");
  const manifest=JSON.parse(await readFile(manifestPath,"utf8")),quiz=JSON.parse(await readFile(quizPath,"utf8"));
  if(manifest.version!==1||!manifest.files)throw Error("Unsupported remote manifest");
  const quizMetadata=await assetMetadata(quizPath);
  if(manifest.files["quiz.json"]?.sha256!==quizMetadata.sha256||manifest.files["quiz.json"]?.bytes!==quizMetadata.bytes)throw Error("Remote quiz manifest mismatch; refusing unrelated modifications.");
  await mkdir(join(dest,"audio"),{recursive:true});
  await copyFile(source,join(dest,name));
  quiz.audioFormats??={};
  quiz.audioFormats[id]=[...new Set(["webm",...(quiz.audioFormats[id]??[])])];
  await writeFile(quizPath,JSON.stringify(quiz));
  manifest.files[name]=await assetMetadata(join(dest,name));
  manifest.files["quiz.json"]=await assetMetadata(quizPath);
  await writeFile(manifestPath,JSON.stringify(manifest,null,2));
  const allowed=[relative+"/"+name,relative+"/quiz.json",relative+"/manifest.json"].sort();
  git(["add","-f","--",...allowed],work);
  const changed=git(["diff","--cached","--name-only"],work).split(/\r?\n/).filter(Boolean);
  if(changed.some(p=>!allowed.includes(p)))throw Error("Unexpected staged paths");
  if(changed.length){
   git(["commit","-m","assets: publish optimized Mt Steel BGM 120"],work);committed=true;
   // Normal fast-forward push; no force and no automatic conflict resolution.
   console.log(git(["push","origin","HEAD:refs/heads/main"],work));pushed=true;
   console.log("Published "+git(["rev-parse","HEAD"],work));
  }else console.log("The optimized audio and metadata are already published.");
 }finally{
  if(committed&&!pushed)console.error("Push failed. Isolated commit preserved at "+work);
  else {if(added)git(["worktree","remove","--force",work]);await rm(temp,{recursive:true,force:true});}
 }
}else console.log("Validation only. Use --publish only if you are authorized to redistribute this recording. No repository changes.");
