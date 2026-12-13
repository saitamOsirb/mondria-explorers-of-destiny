// B24P01 evidence from the owner's verified ROM, morning-hero row 35.
// US default covers partner kinds 2 and 3. EU splits that single
// message into D0(kind 2) and D1(default) in the same CF group.
// This is a scoped cartridge correspondence, not a text-based tie-breaker.
export function selectB24PMorningPartnerRow(source,native,variant,keyOf){
 if(![2,3].includes(variant)||source?.op!==209||source.arg!==null)return null;
 const key=keyOf(source.text);
 if(!key)return null;
 const group=native.filter(b=>b.branch?.offset===3755308);
 if(group.length!==3||group.some(b=>b.branch.op!==207||b.branch.variable!==40||b.branch.textType!==2||b.branch.speaker!==1))return null;
 const first=group.find(b=>b.offset===3755332&&b.op===208&&b.arg===1);
 const second=group.find(b=>b.offset===3755356&&b.op===208&&b.arg===2);
 const fallback=group.find(b=>b.offset===3755380&&b.op===209&&b.arg===0);
 if(!first||!second||!fallback||keyOf(second.english)!==key||keyOf(fallback.english)!==key)return null;
 return variant===2?second:fallback;
}
