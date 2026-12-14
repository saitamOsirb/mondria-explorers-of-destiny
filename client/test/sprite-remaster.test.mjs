import test from "node:test";
import assert from "node:assert/strict";
import {scale2x,scale3x,edgeScale,preserveTileBorder,mapBlocks,resetFrameCache,frameCacheUsage,createPixelWorker,xbrScale,hqxPixels,sceneScale,normalizeFilter,readGraphicsFilter,writeGraphicsFilter} from "../public/dungeon/awakening/sprite-remaster.mjs";
test("original default and bounded render resolution",()=>{
 assert.equal(normalizeFilter(undefined),"original");assert.equal(normalizeFilter("unknown"),"original");
 assert.equal(sceneScale("scale4x",240,160),4);assert.equal(sceneScale("scale4x",800,600),2);assert.equal(sceneScale("scale2x",1500,1000),1);
});
test("Scale2x preserves isolated and uniform pixels",()=>{
 assert.deepEqual([...scale2x(Uint32Array.of(7),1,1)],[7,7,7,7]);
 assert.deepEqual([...scale2x(Uint32Array.of(1,1,1,1),2,2)],Array(16).fill(1));
});
test("Scale2x chooses matching neighbours without blending alpha",()=>{
 const src=Uint32Array.of(0,1,0,1,2,3,0,3,0);
 const out=scale2x(src,3,3);
 assert.deepEqual([out[14],out[15],out[20],out[21]],[1,2,2,3]);
 assert.deepEqual([...src],[0,1,0,1,2,3,0,3,0]);
});

test("Scale3x preserves flat colours and chooses diagonal edges",()=>{
 assert.deepEqual([...scale3x(Uint32Array.of(7),1,1)],Array(9).fill(7));
 const src=Uint32Array.of(0,1,0,1,2,3,0,3,0),out=scale3x(src,3,3);
 assert.deepEqual([out[30],out[31],out[32],out[39],out[40],out[41],out[48],out[49],out[50]],[1,1,2,1,2,3,2,3,3]);
 assert.equal(sceneScale("scale3x",240,160),3);
 assert.equal(sceneScale("scale3x",800,600),2);
});
test("filter persistence preserves other settings",()=>{
 let value=JSON.stringify({musicVolume:.3});const store={getItem:()=>value,setItem:(_,v)=>{value=v;}};
 writeGraphicsFilter("scale3x",store);assert.equal(readGraphicsFilter(store),"scale3x");assert.equal(JSON.parse(value).musicVolume,.3);
 writeGraphicsFilter("invalid",store);assert.equal(readGraphicsFilter(store),"original");
});

test("Mondria Edge interpolates supported colour corners, never alpha",()=>{
 const dark=0xff101010,light=0xffeeeeee;
 const src=Uint32Array.of(light,light,0,light,dark,dark,0,dark,dark);
 const out=edgeScale(src,3,3,2);
 assert.notEqual(out[14],dark);assert.notEqual(out[14],light);
 assert.equal(out[15],dark);assert.equal(out[0],light);
 const transparent=Uint32Array.of(0,0,0,0,dark,dark,0,dark,dark);
 assert.equal(edgeScale(transparent,3,3,2)[14],dark);
 assert.equal(sceneScale("edge3x",240,160),3);
});
test("terrain keeps its original boundary texels at every scale",()=>{
 const source=Uint32Array.from({length:9},(_,i)=>i+1);
 const out=new Uint32Array(81);preserveTileBorder(out,source,3,3,3);
 assert.equal(out[0],1);assert.equal(out[8],3);assert.equal(out[80],9);
 assert.equal(out[40],0);assert.equal(out[3],2);
});

test("overlapping blocks cover every map pixel exactly once",()=>{
 const w=137,h=71,blocks=mapBlocks(w,h),coverage=new Uint8Array(w*h);
 for(const b of blocks){
  assert.equal(b.sx<=b.x&&b.sy<=b.y,true);
  assert.equal(b.sx+b.sw>=b.x+b.bw&&b.sy+b.sh>=b.y+b.bh,true);
  for(let y=b.y;y<b.y+b.bh;y++)for(let x=b.x;x<b.x+b.bw;x++)coverage[y*w+x]++;
 }
 assert.equal(coverage.every(v=>v===1),true);
});

test("frame cache reset releases accounting for both resource categories",()=>{
 resetFrameCache();assert.deepEqual(frameCacheUsage(),{actor:0,world:0});
});

test("upstream xBR variants preserve flat colors and transparent inputs",()=>{
 for(const scale of [2,3,4]){
  const color=0xffaabbcc;
  assert.deepEqual([...xbrScale(Uint32Array.of(color),1,1,scale)],Array(scale*scale).fill(color));
  assert.deepEqual([...xbrScale(new Uint32Array(4),2,2,scale)],Array(4*scale*scale).fill(0));
  assert.equal(sceneScale("xbr"+scale+"x",240,160),scale);
 }
});

test("HQx variants preserve flat colors and native alpha boundaries",()=>{
 for(const scale of [2,3,4]){
  const color=0xffaabbcc;
  assert.deepEqual([...hqxPixels(Uint32Array.of(color),1,1,scale)],Array(scale*scale).fill(color));
  const input=Uint32Array.of(0,color,0x80102030,0xff112233),out=hqxPixels(input,2,2,scale);
  for(let y=0;y<2*scale;y++)for(let x=0;x<2*scale;x++)assert.equal(out[y*2*scale+x],input[Math.floor(y/scale)*2+Math.floor(x/scale)]);
  assert.equal(sceneScale("hq"+scale+"x",240,160),scale);
 }
});

test("worker transport validates result and disallows concurrent jobs",async()=>{
 class FakeWorker{
  postMessage(m){this.message=m;}
  terminate(){this.terminated=true;}
  constructor(){FakeWorker.instance=this;}
 }
 const worker=createPixelWorker(FakeWorker);
 const job=worker.run(Uint32Array.of(7),1,1,2,"scale2x","actor");
 await assert.rejects(worker.run(Uint32Array.of(7),1,1,2,"scale2x","actor"));
 const instance=FakeWorker.instance;
 instance.onmessage({data:{id:instance.message.id,buffer:Uint32Array.of(7,7,7,7).buffer}});
 assert.deepEqual([...await job],[7,7,7,7]);worker.dispose();assert.equal(instance.terminated,true);
});
