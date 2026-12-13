// Separate story reference revisions from older local extraction checkouts.
import {existsSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
export const PMD_RED_COMMIT="ce5a84a02e9bc5101977908da470fa85fc59e5ff";
const root=fileURLToPath(new URL("./reference/",import.meta.url));
function cleanAt(path,commit){
 const head=spawnSync("git",["-C",path,"rev-parse","HEAD"],{encoding:"utf8"});
 if(head.error||head.status!==0||head.stdout.trim()!==commit)return false;
 const status=spawnSync("git",["-C",path,"status","--porcelain","--untracked-files=no"],{encoding:"utf8"});
 return !status.error&&status.status===0&&!status.stdout.trim();
}
// Prefer an existing revision-specific checkout, even if invalid: the
// installer will diagnose it rather than overwrite or silently switch it.
export function storyReferencePath(dir=root,commit=PMD_RED_COMMIT,{exists=existsSync,matches=cleanAt}={}){
 const pinned=join(dir,"pmd-red-"+commit);
 const legacy=join(dir,"pmd-red");
 if(exists(pinned))return pinned;
 if(exists(legacy)&&matches(legacy,commit))return legacy;
 return pinned;
}
export function assertStoryReference(path,commit=PMD_RED_COMMIT){
 if(!cleanAt(path,commit))throw Error("Expected clean story reference "+commit+" at "+path+". Existing checkout preserved.");
}
