// Local-only discovery: never downloads, traverses arbitrary drives or modifies sources.
import {stat,readdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {homedir} from "node:os";
export async function isFile(path){try{return (await stat(path)).isFile();}catch(e){if(["ENOENT","ENOTDIR"].includes(e.code))return false;throw e;}}
async function isDirectory(path){try{return (await stat(path)).isDirectory();}catch(e){if(["ENOENT","ENOTDIR"].includes(e.code))return false;throw e;}}
export function pmdoSourceCandidates(repo,explicit){
 const base=resolve(repo);
 return [...new Set([explicit,join(base,"tools/mystery-dungeon/local-rom-assets/pmdo"),...[base,resolve(base,".."),resolve(base,"../public/dungeon"),resolve(base,"client/public/dungeon")].flatMap(p=>[join(p,"pmdo-recursos-completo"),join(p,"mistery_dungeon")])].filter(Boolean).map(p=>resolve(p)))];
}
export async function resolvePmdoActorSource(repo,id,explicit){
 const dex=String(id).padStart(4,"0"),checked=[];
 const queue=pmdoSourceCandidates(repo,explicit).map(root=>({root,depth:0}));
 const visited=new Set();
 while(queue.length&&visited.size<160){
  const {root,depth}=queue.shift();
  if(visited.has(root))continue;visited.add(root);
  const actor=join(root,"Sprite",dex);
  checked.push(actor);
  if(await isFile(join(actor,"AnimData.xml"))&&await isFile(join(actor,"Idle-Anim.png")))return root;
  if(depth>=2||!await isDirectory(root))continue;
  const dirs=(await readdir(root,{withFileTypes:true})).filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&!["sprite","portrait","tile","tiledtef","bg","item","object","node_modules",".git"].includes(e.name.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
  for(const e of dirs)queue.push({root:join(root,e.name),depth:depth+1});
 }
 throw Error("Original PMD actor "+id+" unavailable. Expected AnimData.xml and Idle-Anim.png. Checked: "+checked.join("; ")+". Specify --assets with the extracted PMDO folder.");
}
export async function resolvePmdAudioFolder(explicit,home=homedir()){
 if(explicit){if(!await isDirectory(explicit))throw Error("Audio source directory unavailable: "+explicit);return resolve(explicit);}
 const candidate=join(home,"Downloads","mistery_dungeon_song");
 return await isDirectory(candidate)?candidate:undefined;
}
