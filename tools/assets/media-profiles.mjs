import {spawnSync} from "node:child_process";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
export const MAX_TEXTURE_SIZE=2048;
export function imageArgs(input,output,{pixelArt=true}={}){
 return ["-i",input,"-c:v","libwebp",...(pixelArt?["-lossless","1","-pix_fmt","bgra"]:["-quality","90"]),"-compression_level","6",output];
}
export function audioArgs(input,output,kind,{legacy=false}={}){
 const profiles={bgm:{channels:"2",bitrate:"128k"},sfx:{channels:"1",bitrate:"96k"},voice:{channels:"1",bitrate:"48k"}};
 if(!Object.hasOwn(profiles,kind))throw Error("Unknown audio profile: "+kind);
 const {channels,bitrate}=profiles[kind];
 return ["-i",input,"-vn","-c:a",legacy?"libmp3lame":"libopus","-b:a",legacy?(kind==="bgm"?"192k":"128k"):bitrate,"-ac",channels,output];
}
export function assertTextureSize(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>MAX_TEXTURE_SIZE||height>MAX_TEXTURE_SIZE)throw Error("Texture must fit 2048x2048");
}
export function runConversion(args,ffmpeg="ffmpeg"){
 const r=spawnSync(ffmpeg,["-hide_banner","-loglevel","error","-nostdin","-y",...args],{encoding:"utf8"});
 if(r.error||r.status!==0)throw Error(r.error?.message||r.stderr||"Asset conversion failed");
}
export async function assetMetadata(path){
 const data=await readFile(path);return {bytes:data.length,sha256:createHash("sha256").update(data).digest("hex")};
}
