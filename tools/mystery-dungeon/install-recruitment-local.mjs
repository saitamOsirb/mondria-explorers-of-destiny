// Download only native PMD artwork for the three ordinary recruitment pilot species.
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {ensureSource,REVISION} from "./install-wigglytuff-local.mjs";
import {loadAwakeningSprite} from "./red-awakening.mjs";
const names=["AnimData.xml","Idle-Anim.png","Idle-Shadow.png","Walk-Anim.png","Walk-Shadow.png","Attack-Anim.png","Attack-Shadow.png","Hurt-Anim.png","Hurt-Shadow.png","credits.txt"];
const hashes={
 "0019":["82e6c5a74b20b4eb0aeaa08c371fa8b0259ae358","d844f5aeff98bc3932166a4f65354d8b394c023e","5de7645d2fab8695c2e35069c0e307532b89afb4","0dc208a17d8852f99602954c7189c26c1a63ba2c","612527b5000d7f57ab10bbdbeb79717d89fef178","caaf0d047bc167a84df8e56598c3b810a31a941f","6088a133efecff245c8a5fc8dc998b4eb492f1e4","1519ef1f68bd64d91414d4699a4148e743e16c2e","54238475a28d9c400e39e969d2255f1263d93b23","a998ebf032e501cbf7c5e58325c08574925a69b1"],
 "0029":["43f668acae564262edfd6fe74f5e9dd6d2101490","b1185334b7bd768a79bc3b70feed3e054d0acc8b","8004420aa1a2c944c53dbb20e7c946576ad6796d","0c75e53c4c161f3323a201d4a9b04a0b263e137f","d8f609b4941aefc324ed57d9979b7551498699f9","a11a0a4140dc6efde6132e7509618682f712dab9","c266eef3088d3c080d330071da210faf2a646450","8f97385902e9f019d5653fdf92d360f3e2153362","1f6d1da08cd57134be305dddf0317ca02426bfd0","0f5f4a6906b0105252ca16526b0171387ef72452"],
 "0100":["21f41d20cdd77e6cbcf2215dc9eac6b0c19f32db","f2c077b4ff26b9ac3d2c643fff90979019a5b460","2beffba3e3f6e927943fd5933af1087af3a8ee08","53a83ee6122151d42c24fa7d3fc2e2cebcc37784","87eacd58ca5456e4dffbbfbf3cdf0930332f22d5","18f6e75a2cd233b83d72a6f62d70683a4355b39a","50320217c8baadd191ca32e7ce09cf027701afc4","acd7822f7f8fc851333008cf34de99219ee2f19a","8ca57876ffe241d53154203f00e5217fdff7d3af","e554bd2422e3f56cc4b3f9d071d656609720605c"]
};
const files=Object.entries(hashes).flatMap(([id,values])=>names.map((name,i)=>["sprite/"+id+"/"+name,"Sprite/"+id+"/"+name,values[i]]));
files.push(["sprite/0100/Faint-Anim.png","Sprite/0100/Faint-Anim.png","105aaaa496f3102220b41970dab7aaf837d4f82c"],["sprite/0100/Faint-Shadow.png","Sprite/0100/Faint-Shadow.png","cd843b8a79051116dbf1a567fdd6e1d3b8fdc0ce"],["LICENSE.md","LICENSE.md","2d957ecc26984781602d44e0bb7b813e18370996"]);
const profiles={19:[["Idle",32,32,8],["Walk",48,40,7],["Attack",64,72,10],["Hurt",56,56,2]],29:[["Idle",24,40,5],["Walk",40,48,7],["Attack",64,72,10],["Hurt",40,56,2]],100:[["Idle",24,32,5],["Walk",32,40,8],["Attack",72,72,14],["Hurt",48,48,2],["Faint",32,24,4]]};
const here=dirname(fileURLToPath(import.meta.url));
const root=await ensureSource(join(here,"local-rom-assets","spritecollab-recruitment-"+REVISION.slice(0,8)),{files,check:async path=>{
 for(const [id,rows] of Object.entries(profiles))for(const [motion,w,h,n] of rows){
  const s=await loadAwakeningSprite(path,Number(id),motion);
  if(s.width!==w||s.height!==h||s.sheetWidth!==w*n||![1,8].includes(s.sheetHeight/h)||!s.hasShadow)throw Error("Invalid pinned PMD "+id+" "+motion);
 }
}});
const result=spawnSync(process.execPath,[join(here,"repair-explorers-story-assets.mjs"),"--repair-all-pmd","--species","19,29,100","--assets",root],{stdio:"inherit"});
if(result.error||result.status!==0)throw Error("Recruitment sprite installation failed");
console.log("Verified PMD 0019, 0029, 0100; source credits retained. No Faint entry for 0019 or 0029.");
