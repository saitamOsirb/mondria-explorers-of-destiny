// Presentation diagnostics only. No telemetry leaves the browser.
export function createFrameMeter(capacity=240){
 if(!Number.isInteger(capacity)||capacity<2)throw RangeError("Invalid meter capacity");
 const samples=new Float64Array(capacity);let count=0,cursor=0,last=null;
 function reset(){count=0;cursor=0;last=null;}
 function tick(now,visible=true){
  if(!visible||!Number.isFinite(now)){reset();return;}
  if(last!==null){const dt=now-last;if(dt>0&&dt<=1000){samples[cursor]=dt;cursor=(cursor+1)%capacity;count=Math.min(count+1,capacity);}else{reset();}}
  last=now;
 }
 function snapshot(){
  if(!count)return {count:0,fps:0,mean:0,p95:0,p99:0,slow:0};
  const values=Array.from(samples.subarray(0,count)).sort((a,b)=>a-b);
  const mean=values.reduce((a,b)=>a+b,0)/count;
  return {count,fps:1000/mean,mean,p95:values[Math.ceil(count*.95)-1],p99:values[Math.ceil(count*.99)-1],slow:values.filter(v=>v>33.34).length};
 }
 return {tick,snapshot,reset};
}
export function createGraphicsMonitor({doc=document,interval=500}={}){
 const meter=createFrameMeter();let enabled=false,lastUpdate=-Infinity,overlay=null;
 try{enabled=new URLSearchParams(doc.defaultView.location.search).get("perf")==="1"||doc.defaultView.sessionStorage.getItem("mondria.graphics.monitor")==="1";}catch{}
 function mount(){
  if(overlay)return;
  overlay=doc.createElement("pre");overlay.setAttribute("aria-label","Graphics performance");
  overlay.style.cssText="position:fixed;top:8px;left:8px;z-index:2147483646;pointer-events:none;margin:0;padding:8px 10px;background:rgba(8,15,24,.88);color:#e4f4ff;font:12px/1.4 monospace;border:1px solid #8ba6bc;border-radius:4px;white-space:pre-wrap;max-width:95vw";
  (doc.fullscreenElement??doc.body).append(overlay);overlay.hidden=!enabled;
 }
 function toggle(){enabled=!enabled;meter.reset();lastUpdate=-Infinity;mount();overlay.hidden=!enabled;try{doc.defaultView.sessionStorage.setItem("mondria.graphics.monitor",enabled?"1":"0");}catch{}}
 function key(e){if(e.code==="F8"&&!e.repeat){e.preventDefault();toggle();}}
 function visibility(){meter.reset();}
 function fullscreen(){if(overlay)(doc.fullscreenElement??doc.body).append(overlay);}
 doc.addEventListener("keydown",key);doc.addEventListener("visibilitychange",visibility);doc.addEventListener("fullscreenchange",fullscreen);
 function tick(now,read){
  if(!enabled)return;
  meter.tick(now,!doc.hidden);if(doc.hidden||now-lastUpdate<interval)return;
  lastUpdate=now;mount();
  const s=meter.snapshot(),d=read(),mib=n=>((Number(n)||0)/1048576).toFixed(2);
  overlay.textContent=[
   "MONDRIA • PERF  [F8]",
   (s.count?s.fps.toFixed(1):"—")+" FPS | "+s.mean.toFixed(1)+" ms",
   "p95 "+s.p95.toFixed(1)+" / p99 "+s.p99.toFixed(1)+" ms",
   "Slow >33ms: "+s.slow+"/"+s.count,
   "Renderer: "+(d.renderer??"—")+" | "+(d.filter??"original"),
   "Scale: "+(d.scale??"—")+" | GPU est. "+mib(d.textureBytes)+" MiB",
   "Frames: "+mib(d.actorBytes)+" actor / "+mib(d.worldBytes)+" world MiB",
   "Maps: "+mib(d.mapBytes)+" MiB | Queue: "+(d.queued??0)+" + "+(d.busy?1:0)
  ].join("\n");
 }
 return {tick,toggle,dispose(){doc.removeEventListener("keydown",key);doc.removeEventListener("visibilitychange",visibility);doc.removeEventListener("fullscreenchange",fullscreen);overlay?.remove();meter.reset();}};
}
