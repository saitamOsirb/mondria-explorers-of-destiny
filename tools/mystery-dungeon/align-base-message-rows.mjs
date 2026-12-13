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

/**
 * European HERO_TALK_KIND (verified variable 39) wraps otherwise direct
 * dialogue in a conditional message group. Preserve the native default
 * branch as the explicit policy for saves without a hero talk-kind value.
 * Never treat PARTNER_TALK_KIND or another regional variable as hero kind.
 */
export function projectRegionalHeroDefaults(native){
 const projected=[],groups=[];
 for(let i=0;i<native.length;){
  const first=native[i],branch=first.branch;
  if(branch?.op!==0xcf||branch.variable!==39||![0,1,2].includes(branch.textType)||![0,1].includes(branch.speaker)||![0xd0,0xd1].includes(first.op)){
   projected.push(first);i++;continue;
  }
  let end=i+1;
  while(end<native.length&&native[end].branch?.offset===branch.offset&&[0xd0,0xd1].includes(native[end].op))end++;
  const all=native.slice(i,end),defaults=all.filter(b=>b.op===0xd1);
  if(!defaults.length){projected.push(...all);i=end;continue;}
  const op=0x32+branch.textType,arg=op===0x32?null:branch.speaker;
  for(const row of defaults)projected.push({...row,op,arg,regionalDefault:true,nativeOp:row.op,alternatives:all.map(b=>({offset:b.offset,op:b.op,arg:b.arg}))});
  groups.push({offset:branch.offset,variable:branch.variable,alternatives:all.length,defaultRows:defaults.length});
  i=end;
 }
 return {projected,groups};
}
// Context-qualified disambiguation for repeated exact text: a source row
// must occur in an unambiguously aligned interval and a single native
// branch group. A native default is the only eligible default branch.
// No first/last-offset tie breaker is permitted.
export function contextualMessageMatches(source,native,keyOf,initial){
 const result=new Map(initial),anchors=[...initial].sort((a,b)=>a[0]-b[0]);
 const positions=new Map(native.map((b,i)=>[b.offset,i]));
 for(let i=0;i<source.length;i++){
  if(result.has(i))continue;
  const left=anchors.filter(([j])=>j<i).at(-1),right=anchors.find(([j])=>j>i);
  if(!left||!right)continue;
  const low=positions.get(left[1].record.offset),high=positions.get(right[1].record.offset);
  if(low===undefined||high===undefined||low>=high)continue;
  const row=source[i],key=keyOf(row.text);
  if(!key)continue;
  const candidates=native.slice(low+1,high).filter(b=>keyOf(b.english)===key&&b.op===row.op&&(row.arg===null||b.arg===row.arg));
  // A one-to-one gap is structurally anchored. Otherwise require that no
  // other unresolved source row could claim the candidate.
  if(candidates.length!==1)continue;
  const other=source.slice(left[0]+1,right[0]).filter(x=>x===row||x.op===row.op&&x.arg===row.arg&&keyOf(x.text)===key);
  if(other.length!==1)continue;
  result.set(i,{record:candidates[0],method:"contextual-exact"});
 }
 // Reject crossings introduced by extra matches rather than guessing.
 let last=-1;
 for(const [i,{record}] of [...result].sort((a,b)=>a[0]-b[0])){
  const pos=positions.get(record.offset);
  if(pos===undefined||pos<=last)return initial;
  last=pos;
 }
 return result;
}

/** An entire conditional branch may align by branch-local ordinal even when
 * another branch repeats its English. Require exact branch-local text and
 * equal branch length, and a unique group established by existing anchors.
 */
export function branchLocalMessageMatches(source,native,keyOf,initial){
 const result=new Map(initial);
 const grouped=new Map();
 for(let i=0;i<source.length;i++){
  const row=source[i];
  if(row.group===null||row.group===undefined||![208,209].includes(row.op))continue;
  const list=grouped.get(row.group)??[];list.push(i);grouped.set(row.group,list);
 }
 for(const indices of grouped.values()){
  const known=indices.map(i=>initial.get(i)?.record).filter(Boolean);
  if(!known.length||known.some(b=>!b.branch||b.regionalDefault))continue;
  const offsets=new Set(known.map(b=>b.branch.offset));
  if(offsets.size!==1)continue;
  const offset=known[0].branch.offset;
  const candidates=native.filter(b=>b.branch?.offset===offset&&[208,209].includes(b.op));
  for(const i of indices){
   if(result.has(i))continue;
   const row=source[i],same=x=>x.op===row.op&&(row.op===209||x.arg===row.arg);
   const peers=indices.filter(j=>same(source[j])),actual=candidates.filter(same);
   if(peers.length!==actual.length||!peers.every((j,k)=>keyOf(source[j].text)&&keyOf(source[j].text)===keyOf(actual[k].english)))continue;
   if(peers.some((j,k)=>initial.has(j)&&initial.get(j).record.offset!==actual[k].offset))continue;
   result.set(i,{record:actual[peers.indexOf(i)],method:"branch-local-exact"});
  }
 }
 // A branch-local correction cannot cross an already matched record.
 let last=-1;for(const [,v] of [...result].sort((a,b)=>a[0]-b[0])){
  if(v.record.offset<=last)return initial;last=v.record.offset;
 }
 return result;
}
