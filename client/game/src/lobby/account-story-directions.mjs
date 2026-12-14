// Canonical ground directions follow the GBA enum: S,SW,W,NW,N,NE,E,SE.
// SpriteCollab rows follow S,SE,E,NE,N,NW,W,SW (same as dungeonDirectionRow).
export function storyAtlasRow(direction,order,rows=8){
 if(rows===1)return 0;
 if(rows!==8||!Number.isInteger(direction)||direction<0||direction>7)throw Error("Invalid story direction");
 if(order==="gba")return direction;
 if(order==="pmd")return (8-direction)%8;
 throw Error("Unknown story atlas direction order");
}
export function groundDirection(dx,dy,fallback=0){
 if(!dx&&!dy)return fallback;
 return (Math.round(Math.atan2(-dx,dy)*4/Math.PI)+8)%8;
}
