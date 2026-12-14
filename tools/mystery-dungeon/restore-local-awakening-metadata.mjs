// Reconcile generated local asset metadata after a tracked runtime update.
// Requires explicit backups; never changes ROM, extracted images or saves.
import {readFile,writeFile,rename,rm} from "node:fs/promises";
import {createHash,randomUUID} from "node:crypto";
import {resolve,join,relative,isAbsolute} from "node:path";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../../client/public/dungeon/awakening/",import.meta.url));
const args=process.argv.slice(2);
if(args.length!==2||args[0]!=="--backup")throw Error("Usage: node tools/mystery-dungeon/restore-local-awakening-metadata.mjs --backup <directory>");
const backup=resolve(args[1]);
const parse=async path=>{const m=JSON.parse((await readFile(path,"utf8")).replace(/^\uFEFF/,""));if(m.version!==1||!m.files||Array.isArray(m.files))throw Error("Invalid manifest "+path);return m;};
const base=await parse(join(backup,"base-manifest.json")),local=await parse(join(backup,"manifest.json")),remote=await parse(join(root,"manifest.json"));
const meta=bytes=>({bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")});
const same=(a,b)=>a===undefined&&b===undefined||!!a&&!!b&&a.bytes===b.bytes&&a.sha256===b.sha256;
const quiz=await readFile(join(backup,"quiz.json"));
if(!same(meta(quiz),local.files["quiz.json"]))throw Error("Backup quiz does not match backup manifest; preserved at "+backup);
const merged={version:1,files:{...remote.files}};
const remoteQuiz=await readFile(join(root,"quiz.json"));
if(!same(meta(remoteQuiz),remote.files["quiz.json"]))throw Error("Current quiz does not match current manifest");
let restoreQuiz=false;
for(const name of new Set([...Object.keys(base.files),...Object.keys(local.files)])){
 const old=base.files[name],entry=local.files[name],next=remote.files[name];
 if(same(old,entry))continue;
 // The updated tracked renderer deliberately wins over a local old copy.
 if(name==="tiny-woods.html")continue;
 if(!same(old,next)&&!same(entry,next))throw Error("Upstream wins for "+name+"; local backup preserved at "+backup+"; regenerate affected assets.");
 if(!entry)throw Error("Local removal requires review: "+name);
 const dest=resolve(root,name),rel=relative(root,dest);
 if(!rel||rel===".."||rel.startsWith("../")||rel.startsWith("..\\")||isAbsolute(rel))throw Error("Unsafe asset path "+name);
 const bytes=name==="quiz.json"?quiz:await readFile(dest);
 if(!same(meta(bytes),entry))throw Error("Local asset changed or missing: "+name);
 merged.files[name]=entry;
 if(name==="quiz.json")restoreQuiz=true;
}
if(!same(meta(await readFile(join(root,"tiny-woods.html"))),remote.files["tiny-woods.html"]))throw Error("Tracked dungeon renderer does not match updated manifest");
const manifestPath=join(root,"manifest.json"),quizPath=join(root,"quiz.json"),oldManifest=await readFile(manifestPath),nonce=randomUUID();
const tempManifest=manifestPath+"."+nonce+".tmp",tempQuiz=quizPath+"."+nonce+".tmp";
try{
 await writeFile(tempManifest,JSON.stringify(merged,null,2)+"\n",{flag:"wx"});
 if(restoreQuiz){await writeFile(tempQuiz,quiz,{flag:"wx"});await rename(tempQuiz,quizPath);}
 try{await rename(tempManifest,manifestPath);}catch(error){if(restoreQuiz)await writeFile(quizPath,remoteQuiz);await writeFile(manifestPath,oldManifest);throw error;}
}finally{await rm(tempQuiz,{force:true});await rm(tempManifest,{force:true});}
console.log("Local awakening metadata reconciled; updated tracked renderer retained. Backup: "+backup);
