// GS180 g3 lives4/lives5/lives3, pret/pmd-red ce5a84a.
// Direction operands and smile lifetimes are script-derived. Each spin
// step is a projected four ticks until native ROTATE_TO is measured.
const spinRight=(cycles)=>Array.from({length:cycles*8+1},(_,i)=>(8-i%8)%8);
export function magnemiteReactions(page){
 if(!Number.isInteger(page)||page<0||page>4)throw RangeError("Invalid rescue page");
 const actors=[{slot:2,row:page<4?2:0},{slot:3,row:page<4?2:1},{slot:4,row:0},{slot:5,row:page<4?0:7}];
 const slot=[4,5,4,3,2][page];
 const actor=actors.find(a=>a.slot===slot);
 if(page<4)actor.effect=93;
 if(page<3)actor.turns=spinRight(page===0?2:1);
 return {actors,holdTicks:page===0?90:page===4?30:10,speakerSlot:slot};
}
export const MAGNEMITE_REWARD_PAGES=[
 {nativeId:3,es:"500 Poké",en:"500 Poké",pt:"500 Poké"},
 {nativeId:58,es:"Semilla Revivir",en:"Reviver Seed",pt:"Semente Reviver"},
 {nativeId:63,es:"Baya Safre",en:"Rawst Berry",pt:"Fruta Rawst"}
];
