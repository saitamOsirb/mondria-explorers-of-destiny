/** Local exploration only. The campaign server owns quest completion and team identity.
 * Conservative walkable paths shared by the five basic base designs; coordinates
 * are in native 8px cells. Do not treat this as the full GBA collision map. */
export type RefugePlace="outside"|"inside";
export type RefugePoint={x:number;y:number};
export type RefugeAction="door"|"mail"|"partner"|"bed"|"exit"|"route"|"town";
export const REFUGE_SPAWN:Readonly<Record<RefugePlace,RefugePoint>>={outside:{x:276,y:340},inside:{x:240,y:356}};
export const REFUGE_PARTNER={x:300,y:340};
const rect=(p:RefugePoint,l:number,t:number,r:number,b:number)=>p.x>=l&&p.x<=r&&p.y>=t&&p.y<=b;
export function refugeWalkable(place:RefugePlace,p:RefugePoint,partner:RefugePoint=REFUGE_PARTNER):boolean{
 if(!Number.isInteger(p.x)||!Number.isInteger(p.y))return false;
 if(place==="inside")return rect(p,232,260,248,372)||rect(p,208,284,272,340);
 if(Math.abs(p.x-partner.x)<12&&Math.abs(p.y-partner.y)<12)return false;
 if(rect(p,244,252,260,276))return false; // mailbox
 return rect(p,268,228,284,452)||rect(p,244,244,308,284)
  ||rect(p,252,284,300,316)||rect(p,188,316,364,372)
  ||rect(p,364,332,420,356);
}
export function refugeStep(place:RefugePlace,p:RefugePoint,dx:number,dy:number,partner:RefugePoint=REFUGE_PARTNER):RefugePoint{
 if(!Number.isInteger(dx)||!Number.isInteger(dy)||Math.abs(dx)+Math.abs(dy)!==1)return p;
 const next={x:p.x+dx*8,y:p.y+dy*8};return refugeWalkable(place,next,partner)?next:p;
}
export function refugeAction(place:RefugePlace,p:RefugePoint,partner:RefugePoint=REFUGE_PARTNER):RefugeAction|null{
 if(place==="inside"){if(p.y<=268&&Math.abs(p.x-240)<=8)return "bed";if(p.y>=364&&Math.abs(p.x-240)<=8)return "exit";return null;}
 if(p.y<=240&&Math.abs(p.x-276)<=8)return "door";
 if(Math.abs(p.x-252)+Math.abs(p.y-268)<=24)return "mail";
 if(Math.abs(p.x-partner.x)+Math.abs(p.y-partner.y)<=24)return "partner";
 if(p.y>=436&&Math.abs(p.x-276)<=8)return "route";
 if(rect(p,404,332,420,356))return "town";
 return null;
}

/** GS9 link 0: (31,36), both half-tile flags; direction north. */
export function isEmptyMailboxFront(p:RefugePoint,direction:number):boolean{return p.x===252&&p.y===292&&direction===4;}
