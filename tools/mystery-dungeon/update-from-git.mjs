// Remote-first update of main; preserve owner-local generated metadata separately.
import {execFileSync} from "node:child_process";
import {mkdirSync,copyFileSync,writeFileSync,existsSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const cwd=fileURLToPath(new URL("../../",import.meta.url));
const git=(...args)=>execFileSync("git",args,{cwd,stdio:["inherit","pipe","inherit"]});
const run=(...args)=>execFileSync("git",args,{cwd,stdio:"inherit"});
const root="client/public/dungeon/awakening/";
if(git("branch","--show-current").toString().trim()!=="main")throw Error("Switch to main before updating");
run("fetch","origin","main");
const tracked=["manifest.json","quiz.json","tiny-woods.html"].filter(name=>{try{git("ls-files","--error-unmatch",root+name);return true;}catch{return false;}});
const modified=git("status","--porcelain","--untracked-files=no","--",...tracked.map(n=>root+n)).toString().trim();
let backup;
if(modified){
 backup=join(cwd,"tools","mystery-dungeon","reports","git-update-"+new Date().toISOString().replace(/[:.]/g,"-"));
 mkdirSync(backup,{recursive:true});
 for(const name of tracked)if(existsSync(join(cwd,root,name)))copyFileSync(join(cwd,root,name),join(backup,name));
 writeFileSync(join(backup,"base-manifest.json"),git("show","HEAD:"+root+"manifest.json"));
 writeFileSync(join(backup,"base-quiz.json"),git("show","HEAD:"+root+"quiz.json"));
 console.log("Local generated metadata backup: "+backup);
 run("restore","--source=HEAD","--staged","--worktree","--",...tracked.map(n=>root+n));
}
run("merge","--ff-only","origin/main");
if(backup){
 try{execFileSync(process.execPath,[join(cwd,"tools/mystery-dungeon/restore-local-awakening-metadata.mjs"),"--backup",backup],{cwd,stdio:"inherit"});}
 catch{console.error("Git update succeeded; remote metadata retained. Local backup: "+backup+". Reinstall affected local assets if necessary.");process.exitCode=1;}
}
console.log("HEAD: "+git("rev-parse","--short","HEAD").toString().trim());
