// Shared frame contract for the awakening renderer. PMD rows are S,SE,E,NE,N,NW,W,SW.
export function awakeningSpriteFrame(meta,image,row,elapsed,order="pmd"){
 if(!meta||!image?.complete||!Number.isInteger(meta.width)||meta.width<1||!Number.isInteger(meta.height)||meta.height<1||!Array.isArray(meta.durations)||!meta.durations.length||!meta.durations.every(n=>Number.isFinite(n)&&n>0)||meta.sheetWidth!==meta.width*meta.durations.length||image.naturalWidth!==meta.sheetWidth||image.naturalHeight!==meta.sheetHeight)return null;
 const rows=meta.sheetHeight/meta.height;
 if(![1,8].includes(rows))return null;
 const facing=rows===1?0:order==="gba"?(8-row)%8:row;
 if(!Number.isInteger(facing)||facing<0||facing>=rows)return null;
 const durations=meta.directionDurations?.[facing]??meta.durations;
 if(!Array.isArray(durations)||!durations.length||durations.length>meta.durations.length||!durations.every(n=>Number.isFinite(n)&&n>0))return null;
 let tick=Math.floor(Math.max(0,Number.isFinite(elapsed)?elapsed:0)*60/1000)%durations.reduce((a,b)=>a+b,0),frame=0;
 while(frame<durations.length-1&&tick>=durations[frame])tick-=durations[frame++];
 return {frame,facing,rows,columns:meta.durations.length,anchorX:Number.isFinite(meta.anchorX)?meta.anchorX:meta.width/2,anchorY:Number.isFinite(meta.anchorY)?meta.anchorY:meta.height/2};
}
