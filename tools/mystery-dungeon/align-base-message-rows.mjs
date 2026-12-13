// Admit only pairs present in every optimal monotone exact alignment.
export function alignMessageRows(source,native,keyOf){
 const n=source.length,m=native.length;
 if(n>512||m>512)throw Error("Message alignment exceeds limit");
 const same=(a,b)=>a.op===b.op&&(a.arg===null||a.arg===b.arg);
 const a=source.map(x=>keyOf(x.text)),b=native.map(x=>keyOf(x.english));
 const exact=(i,j)=>same(source[i],native[j])&&!!a[i]&&a[i]===b[j];
 const pre=Array.from({length:n+1},()=>new Uint16Array(m+1)),post=Array.from({length:n+1},()=>new Uint16Array(m+1));
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)pre[i+1][j+1]=Math.max(pre[i][j+1],pre[i+1][j],exact(i,j)?pre[i][j]+1:0);
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)post[i][j]=Math.max(post[i+1][j],post[i][j+1],exact(i,j)?1+post[i+1][j+1]:0);
 const best=post[0][0],matches=new Map();
 for(let i=0;i<n;i++){
  if(Array.from({length:m+1},(_,j)=>pre[i][j]+post[i+1][j]).some(v=>v===best))continue;
  const options=[];
  for(let j=0;j<m;j++)if(exact(i,j)&&pre[i][j]+1+post[i+1][j+1]===best)options.push(j);
  if(options.length===1)matches.set(i,{record:native[options[0]],method:"ordered-exact"});
 }
 // The letter is a regional text block: use its native records if the entire
 // structure matches and all non-letter text plus five letter anchors agree.
 if(n===m&&source.every((x,i)=>same(x,native[i]))&&source.every((x,i)=>x.op===53||exact(i,i))&&source.filter((x,i)=>x.op===53&&exact(i,i)).length>=5){
  for(let i=0;i<n;i++)if(source[i].op===53&&!exact(i,i))matches.set(i,{record:native[i],method:"regional-letter-structure"});
 }
 return {matches,exactCount:best,sourceCount:n,nativeCount:m};
}
