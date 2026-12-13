import {readFile,realpath,lstat} from "node:fs/promises";
import {join,relative,isAbsolute,sep} from "node:path";
import {WORLD_ART,validWorldArtPng} from "./red-tiny-woods-world-art.mjs";
export async function loadWorldArt(assets){
 const root=await realpath(assets),files=new Map(),missing=[];
 for(const [key,spec] of Object.entries(WORLD_ART)){
  try{
   const path=await realpath(join(root,...spec.file.split("/"))),rel=relative(root,path);
   if(!rel||isAbsolute(rel)||rel===".."||rel.startsWith(".."+sep))throw Error("Outside local asset root");
   const st=await lstat(path);if(!st.isFile()||st.size>2*1024*1024)throw Error("Invalid file size/type");
   const png=await readFile(path);if(!validWorldArtPng(png,spec))throw Error("Unexpected PNG dimensions");
   files.set(key,{png,...spec});
  }catch(e){missing.push({key,file:spec.file,reason:e.code??e.message});}
 }
 return {files,missing};
}
