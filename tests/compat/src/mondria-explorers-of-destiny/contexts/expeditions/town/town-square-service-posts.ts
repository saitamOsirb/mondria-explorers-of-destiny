/** Single source of truth for ambient keepers on Mondria's Pokémon Square.
 * Layout sectors follow original Red Rescue Team facilities, while 8px cells
 * are approximate, walkable locations on the user-supplied 120x90 rip.
 * Whiscash Pond, Makuhita Dojo and Pelipper Post Office are separate maps.
 */
export const TOWN_SQUARE_SERVICE_POSTS = [
  {id:-1,name:"Kecleon",species:352,x:37,y:35,service:"shops",npc:"kecleon"},
  {id:-7,name:"Kecleon (MT)",species:352,x:50,y:34,service:"wares",npc:"kecleon-wares"},
  {id:-6,name:"Persian",species:53,x:80,y:34,service:"bank",npc:"persian"},
  {id:-4,name:"Wigglytuff",species:40,x:97,y:34,service:"friend-areas",npc:"wigglytuff"},
  {id:-3,name:"Kangaskhan",species:115,x:42,y:65,service:"storage",npc:"kangaskhan"},
  {id:-5,name:"Gulpin",species:316,x:79,y:63,service:"moves",npc:"gulpin"},
] as const;

export type TownSquareServiceNpc = (typeof TOWN_SQUARE_SERVICE_POSTS)[number];
