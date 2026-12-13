// Optional owner-local PMDO portrait pack; reuses existing asset conventions.
import {readFile,mkdir,writeFile,mkdtemp,rm} from "node:fs/promises";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {imageArgs,runConversion} from "../assets/media-profiles.mjs";
import {SPECIES} from "./reference-client/awakening/model.mjs";
const emotions=["Normal","Happy","Worried","Determined"];
export async function exportReunionPortraits(assets){
 const out=fileURLToPath(new URL("./local-rom-assets/ground-maps/navigation/reunion-portraits/",import.meta.url));
 const stage=await mkdtemp(join(tmpdir(),"mondria-reunion-portrait-"));
 const available=[],missing=[];
 try{
  await mkdir(out,{recursive:true});
  for(const id of new Set([...Object.keys(SPECIES).map(Number),10,12])){
   for(const emotion of emotions){
    const name=id+"-"+emotion+".webp";
    let png;
    try{png=await readFile(join(assets,"Portrait",String(id).padStart(4,"0"),emotion+".png"));}
    catch(e){if(e.code!=="ENOENT")throw e;missing.push({id,emotion});await rm(join(out,name),{force:true});continue;}
    if(png.length<24||png.toString("ascii",12,16)!=="IHDR"||png.readUInt32BE(16)!==40||png.readUInt32BE(20)!==40)
     throw Error("Unexpected portrait dimensions "+name);
    const input=join(stage,"input.png"),output=join(stage,"output.webp");
    await writeFile(input,png);runConversion(imageArgs(input,output),process.env.FFMPEG||"ffmpeg");
    await writeFile(join(out,name),await readFile(output));
    available.push({id,emotion,name});
   }
  }
  const report={version:1,source:"owner-local-PMDO",active:false,available,missing,
   note:"Semantic expression assets, not a native portrait archive. Missing entries are not invented."};
  await writeFile(join(out,"reunion-portrait-audit.json"),JSON.stringify(report,null,2)+"\n");
  return {output:out,available:available.length,missing:missing.length};
 }finally{await rm(stage,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const assets=process.argv[2]||process.env.MONDRIA_PMD_ASSETS;
 if(!assets)throw Error("Pass PMDO master asset folder or MONDRIA_PMD_ASSETS");
 console.log(JSON.stringify(await exportReunionPortraits(resolve(assets)),null,2));
}
