import type {PmdoGroundPlayer} from './pmdo-ground-world.js';
import {visiblePmdoNpcs} from './pmdo-ground-npc-policy.js';

/** Original Spanish placeholder dialogue; no third-party Lua or dialogue copied. */
const LINES:Readonly<Record<string,readonly string[]>>={
  'base_camp/Noctowl':['Bienvenido al campamento. Lee los carteles y conoce los caminos antes de salir de expedición.'],
  'base_camp/NPC_Entrance':['El sendero conecta el campamento con los edificios del gremio.'],
  'base_camp/NPC_Coast':['La costa es tranquila. Prepárate bien antes de ir más lejos.'],
  'base_camp/Lapras':['Los viajes por mar requieren una ruta disponible. Por ahora, explora la costa.'],
  'base_camp/NPC_Unlucky':['Hay encargos difíciles por aquí. Habla con los demás exploradores.'],
  'base_camp/NPC_Steel_1':['Un buen equipo se organiza antes de cada expedición.'],
  'base_camp/NPC_Steel_2':['Entrenar juntos ayuda a superar los desafíos.'],
  'base_camp/NPC_Catch_1':['Siempre hay algo nuevo que aprender en el campamento.'],
  'base_camp/NPC_Catch_2':['¿Ya revisaste los caminos cercanos?'],
  'guild_hut/Noctowl':['Este edificio pertenece al gremio. Respeta sus instalaciones.'],
  'guild_hut/Family_Sister':['¡Hola! Qué gusto recibir visitantes.'],
  'guild_hut/Family_Mother':['Aquí todos cuidamos de los viajeros.'],
  'guild_hut/Family_Father':['Es importante descansar entre expediciones.'],
  'guild_hut/Family_Brother':['¡Algún día también saldré a explorar!'],
  'guild_hut/Family_Pet':['¡Grr!'],
  'guild_hut/Family_Grandma':['El mundo guarda muchas historias para quien sabe escuchar.'],
  'base_camp_2/Shop_Owner':['Bienvenido a la tienda del pueblo. El intercambio de objetos estará disponible más adelante.'],
  'base_camp_2/Tutor_Owner':['La preparación de movimientos requiere un servicio que aún estamos habilitando.'],
  'base_camp_2/Swap_Owner':['Aquí podrás consultar las opciones de intercambio cuando estén disponibles.'],
  'base_camp_2/Appraisal_Owner':['La tasación de objetos todavía no está activada.'],
  'base_camp_2/Music_Owner':['La música acompaña cada nueva expedición.'],
  'base_camp_2/Juice_Owner':['La barra estará preparada para los visitantes próximamente.'],
  'base_camp_2/NPC_Interactive':['El pueblo tiene caminos que llevan a nuevas regiones.'],
  'post_office/Connect_Owner':['Bienvenido a la oficina Pelipper. Las conexiones entre equipos todavía están en preparación.'],
  'post_office/Rescue_Owner':['Las solicitudes de rescate se gestionarán desde este mostrador.'],

};

/** The server verifies map, unlock, and proximity before returning dialogue. */
export function pmdoNpcDialogue(player:PmdoGroundPlayer,npcId:string,
  storyFlags:ReadonlySet<string>):{action:'dialogue';npcId:string;lines:readonly string[]}|null{
  if(typeof npcId!=='string'||npcId.length>48)return null;
  const npc=visiblePmdoNpcs(player.mapId,storyFlags).find(entry=>entry.id===npcId);
  if(!npc||Math.max(Math.abs(player.x-npc.x),Math.abs(player.y-npc.y))>2)return null;
  const lines=LINES[`${player.mapId}/${npc.id}`];
  return lines?{action:'dialogue',npcId:npc.id,lines}:null;
}
