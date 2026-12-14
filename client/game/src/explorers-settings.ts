/** Explorers client preferences. */
export const EXPLORERS_SETTINGS_KEY="mondria.explorers.settings.v1";
export type ExplorersRenderer="auto"|"webgpu"|"webgl"|"canvas2d";
export type ExplorersGraphicsFilter="original"|"scale2x"|"scale3x"|"scale4x"|"edge2x"|"edge3x"|"xbr2x"|"xbr3x"|"xbr4x"|"hq2x"|"hq3x"|"hq4x"|"smooth";
export interface ExplorersSettings {
 readonly graphicsFilter:ExplorersGraphicsFilter;
 readonly musicVolume:number;
 readonly effectsVolume:number;
 readonly renderer:ExplorersRenderer;
}
export const DEFAULT_EXPLORERS_SETTINGS:Readonly<ExplorersSettings>=Object.freeze({
 musicVolume:.7,effectsVolume:.85,renderer:"auto",graphicsFilter:"original",
});
export function normalizeExplorersSettings(value:unknown):ExplorersSettings{
 const input=value&&typeof value==="object"?value as Record<string,unknown>:{};
 const volume=(n:unknown,fallback:number)=>typeof n==="number"&&Number.isFinite(n)?Math.max(0,Math.min(1,n)):fallback;
 const renderer=input.renderer;
 const filter=input.graphicsFilter;
 return {graphicsFilter:filter==="scale2x"||filter==="scale3x"||filter==="scale4x"||filter==="edge2x"||filter==="edge3x"||filter==="xbr2x"||filter==="xbr3x"||filter==="xbr4x"||filter==="hq2x"||filter==="hq3x"||filter==="hq4x"||filter==="smooth"?filter:"original",musicVolume:volume(input.musicVolume,.7),effectsVolume:volume(input.effectsVolume,.85),
  renderer:renderer==="webgpu"||renderer==="webgl"||renderer==="canvas2d"?renderer:"auto"};
}
export function loadExplorersSettings(storage?:Pick<Storage,"getItem">):ExplorersSettings{
 try{return normalizeExplorersSettings(JSON.parse((storage??localStorage).getItem(EXPLORERS_SETTINGS_KEY)??"{}"));}
 catch{return {...DEFAULT_EXPLORERS_SETTINGS};}
}
export function saveExplorersSettings(settings:ExplorersSettings,storage?:Pick<Storage,"setItem">):void{
 try{(storage??localStorage).setItem(EXPLORERS_SETTINGS_KEY,JSON.stringify(normalizeExplorersSettings(settings)));}
 catch{/* Storage restrictions must not prevent settings in the current session. */}
}
