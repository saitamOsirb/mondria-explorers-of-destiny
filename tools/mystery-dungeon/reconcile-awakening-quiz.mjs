// Only generated asset catalogs are eligible for three-way reconciliation.
// Remote wins on conflicting leaves; local additions survive unrelated changes.
export const ASSET_FIELDS=["wakeSprites","walkSprites","combatSprites","storyActorSprites","storyActorSources","storyNativeSprites","storyEffects","storySleepSprites","storyBurrowSprites","storyMapMissing","worldArt","worldArtMissing","audio","audioFormats","wakeMusic","troubleMusic"];
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function merge(base,local,remote){
 if(equal(local,base))return remote;
 if(equal(remote,base))return local===undefined?remote:local;
 if(object(local)&&object(remote)&&(object(base)||base===undefined)){
  const out={...remote};
  for(const k of Object.keys(local)){
   if(["__proto__","constructor","prototype"].includes(k))continue;
   const v=merge(base?.[k],local[k],remote[k]);
   if(v!==undefined)out[k]=v;
  }
  return out;
 }
 return remote;
}
export function reconcileQuiz(base,local,remote){
 const result={...remote};
 for(const key of ASSET_FIELDS){
  const v=merge(base[key],local[key],remote[key]);
  if(v!==undefined)result[key]=v;
 }
 return result;
}
