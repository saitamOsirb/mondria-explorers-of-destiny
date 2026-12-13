#!/usr/bin/env node
import {mkdir,stat,rename,rm,writeFile} from "node:fs/promises";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {indexIntroAudio} from "./red-intro-audio.mjs";
const here=dirname(fileURLToPath(import.meta.url));
function exec(command,args){const p=spawnSync(command,args,{encoding:"utf8",windowsHide:true,maxBuffer:4*1024*1024});if(p.error)throw p.error;if(p.status!==0)throw Error(command+": "+p.stderr);return p.stdout;}
function probe(path){const json=JSON.parse(exec("ffprobe",["-v","error","-select_streams","a:0","-show_entries","stream=codec_name,channels:format=duration","-of","json",path]));const duration=Number(json.format?.duration),stream=json.streams?.[0];if(!Number.isFinite(duration)||duration<=0||!stream)throw Error("Invalid audio duration "+path);return {duration,channels:stream.channels,codec:stream.codec_name};}
async function main(){
 const args=process.argv.slice(2);let source=process.env.MONDRIA_PMD_AUDIO||"",replace=false;
 for(let i=0;i<args.length;i++){if(args[i]==="--audio")source=args[++i];else if(args[i]==="--replace")replace=true;else throw Error("Unknown option "+args[i]);}
 if(!source)throw Error("Pass --audio with the original numbered WAV directory");
 exec("ffmpeg",["-version"]);exec("ffprobe",["-version"]);
 const files=await indexIntroAudio(resolve(source)),out=join(here,"local-rom-assets","intro-audio-webm");await mkdir(out,{recursive:true});
 const report=[];
 for(const [id,file] of files){
  const dest=join(out,id+".webm"),tmp=join(out,id+".partial.webm");
  const input=probe(file.path);
  const exists=await stat(dest).then(()=>true,()=>false);
  if(!exists||replace){
   try{
    exec("ffmpeg",["-nostdin","-hide_banner","-loglevel","error","-y","-i",file.path,"-map","0:a:0","-vn","-c:a","libopus","-b:a",input.channels===1?"128k":"192k","-vbr","on","-compression_level","10",tmp]);
    const actual=probe(tmp);
    if(actual.codec!=="opus"||actual.channels!==input.channels||Math.abs(actual.duration-input.duration)>.03)throw Error("Converted duration/channel mismatch for "+id);
    await rename(tmp,dest);
   }finally{await rm(tmp,{force:true});}
  }
  const actual=probe(dest);
  if(actual.codec!=="opus"||actual.channels!==input.channels||Math.abs(actual.duration-input.duration)>.03)throw Error("Cached conversion mismatch for "+id+"; rerun --replace");
  const size=(await stat(dest)).size;
  report.push({id,sourceBytes:file.size,webmBytes:size,sourceSeconds:input.duration,webmSeconds:actual.duration,channels:input.channels});
  console.log(id+": "+file.size+" → "+size+" bytes · "+input.duration+" s");
 }
 await writeFile(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
