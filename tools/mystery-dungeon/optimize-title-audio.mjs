import {spawnSync} from "node:child_process";
import {statSync,renameSync,rmSync} from "node:fs";
import {fileURLToPath} from "node:url";
const root=new URL("../../client/public/audio/mystery-dungeon/",import.meta.url);
const source=fileURLToPath(new URL("pixel-adventure.mp3",root));
const output=fileURLToPath(new URL("pixel-adventure.opus",root));
const temporary=output+".tmp.opus";
function run(command,args){
 const result=spawnSync(command,args,{encoding:"utf8",windowsHide:true});
 if(result.error||result.status!==0)throw Error(command+": "+(result.error?.message??result.stderr??"failed"));
 return result.stdout;
}
function probe(path){
 return JSON.parse(run("ffprobe",["-v","error","-select_streams","a:0","-show_entries","stream=codec_name,channels,sample_rate:format=duration","-of","json",path]));
}
try{
 const original=probe(source);
 const originalBytes=statSync(source).size;
 run("ffmpeg",["-hide_banner","-loglevel","error","-y","-i",source,"-map","0:a:0","-vn","-map_metadata","-1","-c:a","libopus","-b:a","64k","-vbr","on","-compression_level","10","-ar","48000","-ac","2","-f","ogg",temporary]);
 const encoded=probe(temporary);
 const stream=encoded.streams?.[0];
 const before=Number(original.format.duration),after=Number(encoded.format.duration);
 const bytes=statSync(temporary).size;
 if(stream?.codec_name!=="opus"||Number(stream.sample_rate)!==48000||stream.channels!==2||
    !Number.isFinite(before)||!Number.isFinite(after)||Math.abs(before-after)>0.1||bytes>=originalBytes)
   throw Error("Invalid or non-smaller title audio output");
 renameSync(temporary,output);
 console.log("Title audio verified:",{codec:stream.codec_name,seconds:after,originalBytes,optimizedBytes:bytes,savingsPercent:Math.round((1-bytes/originalBytes)*100)});
}catch(error){
 rmSync(temporary,{force:true});
 console.error(error);
 process.exitCode=1;
}
