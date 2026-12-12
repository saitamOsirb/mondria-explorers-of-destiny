// Exact filenames/dimensions verified against PMDCollab/RawAsset.
// Only these local files are served; no remote downloads or arbitrary paths.
export const WORLD_ART=Object.freeze({
 stairs:{file:"Object/Stairs_Down.None.png",width:24,height:24,frames:1},
 ration:{file:"Item/Apple_Red.None.png",width:16,height:16,frames:1},
 "healing-herb":{file:"Item/Berry_Oran.None.png",width:16,height:16,frames:1},
 "pp-tonic":{file:"Item/Bottle_LightBlue.None.png",width:16,height:16,frames:1},
 impact:{file:"Particle/Hit_Neutral.None.png",width:64,height:64,frames:4},
});
export function validWorldArtPng(bytes,spec){
 return bytes.length>=33&&bytes.length<=2*1024*1024&&bytes.subarray(0,8).toString("hex")==="89504e470d0a1a0a"&&bytes.toString("ascii",12,16)==="IHDR"&&bytes.readUInt32BE(16)===spec.width*spec.frames&&bytes.readUInt32BE(20)===spec.height;
}
export function worldArtQuad(spec,frame,centerX,centerY){
 const index=Math.max(0,Math.min(spec.frames-1,Math.floor(frame)));
 return {sx:index*spec.width,sy:0,sw:spec.width,sh:spec.height,x:Math.round(centerX-spec.width/2),y:Math.round(centerY-spec.height/2),w:spec.width,h:spec.height};
}
export function impactFrame(progress){return Math.max(0,Math.min(3,Math.floor(progress*4)));}
