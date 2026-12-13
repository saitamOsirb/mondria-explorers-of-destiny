// Generate original dialogue projections from owner-local ROM/reference.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve,join} from "node:path";
import {readFile} from "node:fs/promises";
const args=process.argv.slice(2);
if(args.length!==2||args[0]!=="--rom")throw Error("Usage: npm run gba:story:install -- --rom <B24P ROM>");
const rom=resolve(args[1]),here=fileURLToPath(new URL("./",import.meta.url));
function run(script,params=[]){const p=spawnSync(process.execPath,[join(here,script),...params],{stdio:"inherit"});if(p.error||p.status!==0)throw Error(script+": "+(p.error?.message??p.status));}
run("fetch-pmd-red.mjs");
run("compile-base-runtime.mjs");
run("localize-base-runtime.mjs",[rom]);
const report=JSON.parse(await readFile(new URL("../../client/public/dungeon/story-local/base-localization-audit.json",import.meta.url),"utf8"));
const missing=Object.entries(report.languages.es).filter(([,v])=>!v.installed).map(([step])=>step);
if(missing.length){
 console.error(JSON.stringify({nativeExterior:report.nativeExterior,scopes:report.scopes,alignment:report.alignment?.es,spanish:Object.fromEntries(Object.entries(report.languages.es).map(([step,v])=>[step,{installed:v.installed,matched:v.matched,missing:v.missing.length,ambiguous:v.ambiguous.length}]))},null,2));
 throw Error("Original Spanish checkpoints incomplete: "+missing.join(", ")+". Share the compact diagnostic above; existing saves unchanged.");
}
console.log("Original Spanish base checkpoints 3–10 installed.");
run("compile-thunderwave-runtime.mjs");
run("localize-thunderwave-runtime.mjs",[rom]);
console.log("Original Spanish Thunderwave entry and checkpoints 11–15 installed. Run npm start to rebuild.");
