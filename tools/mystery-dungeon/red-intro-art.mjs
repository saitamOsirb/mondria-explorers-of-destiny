import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {decodeRedGroundBma} from "./extract-red-ground-maps.mjs";
import {decodeGroundPaletteAnimations,renderGroundPixels,encodeGroundPng} from "./ground-background-renderer.mjs";

/** Original assembly script order, read from the local reference, not rewritten. */
export function readWelcomeSequence(source){
  const thread=source.split("PersonalityTest1MainThread:")[1]?.split("closeTextBox")[0]??"";
  const labels=[...thread.matchAll(/^\s*floatingText\s+(\w+)\s*$/gm)].map(m=>m[1]);
  if(labels.length!==6)throw Error("Unexpected original welcome script");
  return labels.map(label=>{
    const block=source.split(label+":")[1]?.split(".align")[0]??"";
    const strings=[...block.matchAll(/\.string\s+"((?:\\.|[^"\\])*)"/g)].map(m=>JSON.parse('"'+m[1].replace(/\\0/g,"\\u0000")+'"'));
    const value=strings.join("").replace(/\0/g,"").replace(/\{CENTER_ALIGN\}/g,"").replace(/\{WAIT_PRESS\}/g,"\n").trim();
    if(!value)throw Error("Missing script label "+label);return value;
  });
}
/** Decode the actual US source files already in the reference checkout.
 * No RGB approximation or generated background. The 240x160 viewport is
 * centered at the authored preview anchor (30,19 in 8px tiles); exact camera
 * interpolation and palette-stage switching remain unverified.
 */
export async function loadOriginalQuizArt(reference){
  const root=join(reference,"data","map_bg");
  const [bpl,bpc,bma]=await Promise.all(["S01.bpl","A01P01c.bpc","A01P01m.bma"].map(n=>readFile(join(root,n))));
  const layout=decodeRedGroundBma(bma);
  const animation=decodeGroundPaletteAnimations(bpl).animations;
  if(animation.length!==1||animation[0].palette!==0||animation[0].frameCount!==63||animation[0].durationTicks!==8)
    throw Error("Unexpected S01 original palette animation");
  const width=240,height=160,x=120,y=72;
  const frames=[],fullFrames=[];
  const fullWidth=layout.widthTiles*8,fullHeight=layout.heightTiles*8;
  for(const palette of animation[0].framesRgbx){
    const colors=Buffer.from(bpl);
    for(let i=1;i<16;i++)Buffer.from(palette[i]).copy(colors,4+(i-1)*4);
    const rendered=renderGroundPixels(colors,bpc,bma,layout);
    if(rendered.width<x+width||rendered.height<y+height)throw Error("Original quiz map is too small");
    const pixels=Buffer.alloc(width*height*4);
    for(let row=0;row<height;row++){
      const start=((y+row)*rendered.width+x)*4;
      rendered.rgba.copy(pixels,row*width*4,start,start+width*4);
    }
    frames.push(encodeGroundPng(width,height,pixels));
    fullFrames.push(encodeGroundPng(rendered.width,rendered.height,rendered.rgba));
  }
  return {frames,fullFrames,fullWidth,fullHeight,anchorX:x+width/2,anchorY:y+height/2,durationTicks:animation[0].durationTicks,width,height};
}
