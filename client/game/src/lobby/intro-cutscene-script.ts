import type { PostChoiceBeat } from "./intro-story-model.js";
import type { DungeonTownLocale } from "./town-model.js";

/** Authored cinematic storyboard. Dialogue is original to Mondria; these
 * frames cannot grant rewards, move the character or alter saved progress.
 * All actors are visual projections of the authenticated story state.
 */
export type IntroCinematicBeat =
  | "dream" | "awakening" | PostChoiceBeat
  | "rescue-celebration" | "rescue-base-arrival" | "magnemite-briefing" | "magnemite-return" | "diglett-briefing" | "diglett-assist" | "diglett-return" | "metapod-briefing" | "meanies-rivalry" | "metapod-return" | "jumpluff-briefing" | "shiftry-departure" | "jumpluff-return" | "shiftry-return" | "xatu-briefing" | "xatu-return" | "ninetales-legend" | "gengar-accusation" | "fugitive-departure" | "lapis-refuge" | "blaze-refuge" | "frosty-refuge" | "resume";
export type IntroCinematicPlace =
  | "dream" | "river" | "forest" | "fissure" | "trail" | "reunion" | "camp" | "square" | "refuge" | "volcano-refuge" | "snow-refuge";
export type IntroCinematicSpeaker =
  | "narrator" | "hero" | "guide" | "butterfree" | "caterpie" | "pelipper" | "magnemite" | "dugtrio" | "diglett" | "metapod" | "gengar" | "ekans" | "medicham" | "jumpluff" | "shiftry" | "alakazam" | "whiscash" | "absol";
export interface IntroCinematicShot {
  readonly place: IntroCinematicPlace;
  readonly speaker: IntroCinematicSpeaker;
  readonly line: string;
  /** A visual beat within the same place: camera changes and actor poses. */
  readonly take: number;
}

type Dialogue = Readonly<Record<IntroCinematicBeat,
  readonly (readonly [IntroCinematicPlace, IntroCinematicSpeaker, string])[]>>;

const DIALOGUE: Record<DungeonTownLocale, Dialogue> = {
  es: {
    dream: [
      ["dream", "narrator", "En medio de la oscuridad, una voz distante parece llamarte."],
      ["dream", "hero", "¿Dónde estoy? Apenas recuerdo quién era antes de llegar aquí…"],
    ],
    awakening: [
      ["dream", "narrator", "Una luz cálida atraviesa el sueño. Escuchas el agua de un río."],
      ["river", "narrator", "El sonido se vuelve más nítido. Alguien se acerca entre los árboles."],
    ],
    arrival: [
      ["river", "hero", "¿Qué es este lugar? No reconozco este bosque…"],
      ["river", "hero", "Un momento… ¿por qué siento que mi cuerpo es diferente?"],
    ],
    companion: [
      ["river", "guide", "¡Ah, ya despertaste! Te encontré tumbado junto al agua."],
      ["river", "guide", "Parecías muy cansado. ¿Puedes levantarte? ¿Cómo te llamas?"],
    ],
    "companion-story": [
      ["forest", "hero", "No sé cómo llegué aquí. Lo último que recuerdo es una luz."],
      ["forest", "guide", "Eso es extraño… Pero no te dejaré solo. Podemos buscar respuestas juntos."],
    ],
    butterfree: [
      ["forest", "butterfree", "¡Por favor, necesito ayuda! ¡Mi pequeño Caterpie ha desaparecido!"],
      ["fissure", "butterfree", "Cayó en una grieta del Bosque Menudo. Intenté buscarlo, pero los Pokémon salvajes me obligaron a salir."],
      ["forest", "guide", "¡No podemos abandonarlo! Iremos a buscar a Caterpie ahora mismo."],
    ],
    path: [
      ["trail", "guide", "El Bosque Menudo está más adelante. Mantente cerca de mí."],
      ["trail", "hero", "¡De acuerdo! No sé de dónde vengo, pero sí sé que quiero ayudar."],
    ],
    "rescue-celebration": [
      ["reunion", "caterpie", "¡Mamá! ¡Pensé que no encontraría la salida!"],
      ["reunion", "butterfree", "¡Caterpie! Gracias por traerlo de vuelta. Temía no volver a verlo."],
      ["reunion", "guide", "Lo logramos juntos. ¿Y si formamos nuestro propio equipo de rescate?"],
    ],
    "rescue-base-arrival": [
      ["camp", "guide", "Mira, ¡aquí podríamos tener nuestra base! Hay espacio para descansar y preparar misiones."],
      ["camp", "hero", "Nuestro primer hogar… Parece que una nueva aventura está empezando."],
      ["camp", "pelipper", "¡Correo para el nuevo equipo! Ha llegado una solicitud urgente desde Cueva Onda Trueno."],
    ],
    "magnemite-briefing": [
      ["camp", "pelipper", "¡Mensaje urgente! Magnemite está atrapado en Cueva Onda Trueno. Su señal se debilita."],
      ["camp", "guide", "Debemos recorrer los cinco pisos de la cueva y encontrarlo antes de regresar."],
      ["camp", "hero", "Prepararemos los suministros. ¡Vamos a rescatar a Magnemite!"],
    ],
    "magnemite-return": [
      ["camp", "magnemite", "¡Bzzzt! Gracias por encontrarme entre las descargas. Ya puedo regresar a salvo."],
      ["camp", "guide", "¡Nuestra segunda misión ha terminado! Cada rescate nos enseña a trabajar mejor juntos."],
      ["camp", "hero", "Volvamos al tablón. Estaremos preparados para el próximo aviso del Monte Acero."],
    ],
    "diglett-briefing": [
      ["camp", "dugtrio", "¡Necesito vuestro auxilio! Skarmory se llevó a mi hijo Diglett a la cima de Monte Acero."],
      ["camp", "guide", "Son nueve pisos. Debemos enfrentarnos a Skarmory para llegar hasta Diglett."],
      ["camp", "hero", "No dejaremos a nadie atrás. ¡Preparémonos para partir!"],
    ],
    "diglett-assist": [
      ["camp", "magnemite", "¡Bzzzt! Cuando supimos lo de Monte Acero, quisimos ayudaros. Diglett ya está a salvo."],
      ["camp", "diglett", "¡Gracias por ayudarme a volver! Tenía miedo de caer desde la cima."],
      ["camp", "guide", "Siempre podremos contar con nuestros amigos. Ahora llevemos a Diglett con su padre."],
    ],
    "diglett-return": [
      ["camp", "dugtrio", "¡Hijo mío! Gracias, equipo de rescate, por devolverlo sano y salvo."],
      ["camp", "diglett", "¡Papá! Quiero ser tan valiente como ellos."],
      ["camp", "hero", "Otra misión completada. Sigamos atentos a los nuevos avisos del tablón."],
    ],
    "metapod-briefing": [
      ["camp", "caterpie", "¡Ayuda! Mi amigo Metapod no ha regresado del Bosque Siniestro. ¿Podéis encontrarlo?"],
      ["camp", "guide", "El bosque tiene trece pisos. Iremos a buscarlo cuanto antes."],
      ["camp", "hero", "No te preocupes, Caterpie. Haremos todo lo posible por traerlo de vuelta."],
    ],
    "meanies-rivalry": [
      ["camp", "gengar", "Je, je, je. ¿Un nuevo rescate? El Equipo Meanies se adelantará a vosotros."],
      ["camp", "ekans", "¡Sssí! Nosotros nos llevaremos la recompensa."],
      ["camp", "medicham", "Demostrad que sois un verdadero equipo. Nos veremos en el bosque."],
    ],
    "metapod-return": [
      ["camp", "metapod", "¡Gracias por encontrarme! Pensé que no saldría del bosque."],
      ["camp", "caterpie", "¡Metapod! ¡Estás a salvo! Muchas gracias por ayudar a mi amigo."],
      ["camp", "guide", "El rescate ha terminado. Volvamos al tablón y preparemos la siguiente misión."],
    ],
    "jumpluff-briefing": [
      ["camp", "jumpluff", "¡Mi amigo Jumpluff está atrapado en Sima Silenciosa! Necesitamos ayuda."],
      ["camp", "guide", "La sima es profunda. Debemos encontrar un equipo que pueda ayudarle."],
      ["camp", "hero", "No podemos dejarlo allí. ¡Vamos a ayudar!"],
    ],
    "shiftry-departure": [
      ["camp", "shiftry", "Mi equipo se encargará de esta misión. Con mi viento podré sacar a tu amigo."],
      ["camp", "jumpluff", "¡Muchas gracias! Por favor, tened cuidado en la sima."],
      ["camp", "shiftry", "Nos adelantaremos. Si tardamos en volver, venid a buscarnos."],
    ],
    "jumpluff-return": [
      ["camp", "jumpluff", "¡Zapdos se llevó a Shiftry! Me habéis salvado, pero él sigue en peligro."],
      ["camp", "guide", "Zapdos se dirige a Monte Trueno. Tenemos que llegar a su cima."],
      ["camp", "hero", "Preparémonos. ¡Rescataremos a Shiftry!"],
    ],
    "shiftry-return": [
      ["camp", "shiftry", "Gracias por rescatarme. Jamás olvidaré vuestra ayuda en Monte Trueno."],
      ["camp", "guide", "¡Nos alegra que estés bien! Pero las catástrofes siguen ocurriendo."],
      ["camp", "alakazam", "Los desastres no parecen casuales. Conozco a alguien que quizá pueda explicarlos."],
    ],
    "xatu-briefing": [
      ["camp", "alakazam", "Xatu vive en el Gran Cañón. Su don le permite contemplar el pasado y el futuro."],
      ["camp", "guide", "Quizá sepa por qué ocurren estas catástrofes y por qué mi compañero se convirtió en Pokémon."],
      ["camp", "hero", "Vamos al Gran Cañón. Debemos encontrar a Xatu."],
    ],
    "xatu-return": [
      ["square", "guide", "Volvimos del Gran Cañón. Xatu dice que tu pasado humano está relacionado con las catástrofes."],
      ["square", "hero", "Necesito saber qué ocurrió antes de despertar en este mundo."],
      ["square", "whiscash", "Acercaos. Hay una antigua leyenda que quizá os interese."],
    ],
    "ninetales-legend": [
      ["square", "whiscash", "Cuentan que un humano tocó una de las colas de Ninetales y recibió una maldición."],
      ["square", "whiscash", "Gardevoir protegió a su compañero humano, pero él huyó. Ninetales predijo que un humano se convertiría en Pokémon."],
      ["square", "guide", "Es una leyenda, no una prueba de que mi compañero sea ese humano."],
    ],
    "gengar-accusation": [
      ["square", "gengar", "¡Escuchad! Ese Pokémon era humano. ¿Y si es el de la leyenda y por su culpa ocurren los desastres?"],
      ["square", "alakazam", "No sabemos si esa acusación es cierta. Marchaos y buscad a Ninetales. Demostrad la verdad."],
      ["square", "guide", "No voy a abandonar a mi compañero. Nos iremos juntos."],
    ],
    "fugitive-departure": [
      ["camp", "guide", "Partiremos antes de que nos persigan. La primera ruta pasa por Cueva Lapislázuli."],
      ["camp", "caterpie", "¡Creo en vosotros! Por favor, volved sanos y salvos."],
      ["camp", "hero", "Encontraremos a Ninetales y aclararemos lo sucedido. ¡En marcha!"],
    ],
    "lapis-refuge": [
      ["refuge", "guide", "Hemos cruzado los catorce pisos de la cueva. Aquí podemos descansar lejos del pueblo."],
      ["refuge", "hero", "No podemos volver hasta descubrir la verdad. Preparemos la siguiente expedición."],
      ["refuge", "guide", "El Monte Ígneo está más adelante. Debemos atravesarlo juntos."],
    ],
    "blaze-refuge": [
      ["volcano-refuge", "guide", "Moltres nos ha permitido continuar. Dejamos atrás el volcán."],
      ["volcano-refuge", "hero", "Prometimos descubrir la causa de los desastres. Debemos encontrar a Ninetales."],
      ["volcano-refuge", "guide", "El Bosque Helado está por delante. Descansemos y preparemos la expedición."],
    ],
    "frosty-refuge": [
      ["snow-refuge", "guide", "Articuno nos ha dejado pasar. Pero ¿quién está causando todos estos desastres?"],
      ["snow-refuge", "absol", "He visto cómo las catástrofes alteran el equilibrio de estas tierras. No creo que vosotros seáis los culpables."],
      ["snow-refuge", "absol", "Os acompañaré en vuestra búsqueda de la verdad. Descansad: nuestro próximo destino es el Monte Hielo."],
    ],
    resume: [
      ["camp", "narrator", "Amanece en el campamento. Un nuevo día trae nuevos avisos de rescate."],
      ["camp", "guide", "Nuestro equipo está listo. Revisemos el próximo encargo."],
    ],
  },
  en: {
    dream: [
      ["dream", "narrator", "Deep in the darkness, a distant voice seems to call to you."],
      ["dream", "hero", "Where am I? I can barely remember who I used to be…"],
    ],
    awakening: [
      ["dream", "narrator", "Warm light crosses your dream. You hear water flowing nearby."],
      ["river", "narrator", "The sound gets clearer. Someone is approaching through the trees."],
    ],
    arrival: [
      ["river", "hero", "Where am I? I don't recognize this forest…"],
      ["river", "hero", "Wait… why does my body feel so different?"],
    ],
    companion: [
      ["river", "guide", "You're awake! I found you lying beside the river."],
      ["river", "guide", "You looked exhausted. Can you stand up? What is your name?"],
    ],
    "companion-story": [
      ["forest", "hero", "I don't know how I got here. All I remember is a light."],
      ["forest", "guide", "That's strange… But you don't have to search for answers alone."],
    ],
    butterfree: [
      ["forest", "butterfree", "Please, help me! My little Caterpie has disappeared!"],
      ["fissure", "butterfree", "He fell into a crack in Tiny Woods. Wild Pokémon kept me from reaching him."],
      ["forest", "guide", "We can't leave him there! Let's find Caterpie right away."],
    ],
    path: [
      ["trail", "guide", "Tiny Woods lies just ahead. Stay close to me."],
      ["trail", "hero", "I may not know where I'm from, but I know I want to help!"],
    ],
    "rescue-celebration": [
      ["reunion", "caterpie", "Mom! I thought I'd never find my way out!"],
      ["reunion", "butterfree", "Caterpie! Thank you for bringing my child home."],
      ["reunion", "guide", "We did this together. How about forming a rescue team?"],
    ],
    "rescue-base-arrival": [
      ["camp", "guide", "Look! We could make this our base. There's room to rest and plan rescues."],
      ["camp", "hero", "Our first home… It feels like the start of something wonderful."],
      ["camp", "pelipper", "Mail for the new team! An urgent request has arrived from Thunderwave Cave."],
    ],
    "magnemite-briefing": [
      ["camp", "pelipper", "Urgent message! Magnemite is trapped in Thunderwave Cave. Its signal is fading."],
      ["camp", "guide", "We must explore all five floors of the cave and find it before returning."],
      ["camp", "hero", "We'll prepare our supplies. Let's rescue Magnemite!"],
    ],
    "magnemite-return": [
      ["camp", "magnemite", "Bzzzt! Thank you for finding me among the discharges. I can return safely now."],
      ["camp", "guide", "Our second mission is complete! Every rescue teaches us to work better together."],
      ["camp", "hero", "Let's return to the board. We'll be ready for the next notice from Mt. Steel."],
    ],
    "diglett-briefing": [
      ["camp", "dugtrio", "Please help! Skarmory took my son Diglett to the summit of Mt. Steel."],
      ["camp", "guide", "Nine floors. We must face Skarmory to reach Diglett."],
      ["camp", "hero", "We won't leave anyone behind. Let's get ready to go!"],
    ],
    "diglett-assist": [
      ["camp", "magnemite", "Bzzzt! When we heard about Mt. Steel, we wanted to help. Diglett is safe now."],
      ["camp", "diglett", "Thank you for helping me get back! I was afraid of falling from the summit."],
      ["camp", "guide", "We can always count on our friends. Let's take Diglett back to his father."],
    ],
    "diglett-return": [
      ["camp", "dugtrio", "My son! Thank you, rescue team, for bringing him home safely."],
      ["camp", "diglett", "Dad! I want to be as brave as they are."],
      ["camp", "hero", "Another mission complete. Let's watch the board for new requests."],
    ],
    "metapod-briefing": [
      ["camp", "caterpie", "Help! My friend Metapod hasn't returned from Sinister Woods. Can you find him?"],
      ["camp", "guide", "The forest has thirteen floors. We'll look for him right away."],
      ["camp", "hero", "Don't worry, Caterpie. We'll do everything we can to bring him home."],
    ],
    "meanies-rivalry": [
      ["camp", "gengar", "Heh, heh, heh. Another rescue? Team Meanies will beat you to it."],
      ["camp", "ekans", "Yesss! We'll take the reward."],
      ["camp", "medicham", "Show us you're a real team. See you in the woods."],
    ],
    "metapod-return": [
      ["camp", "metapod", "Thank you for finding me! I thought I'd never leave the woods."],
      ["camp", "caterpie", "Metapod! You're safe! Thank you for helping my friend."],
      ["camp", "guide", "The rescue is complete. Let's check the board and prepare for the next mission."],
    ],
    "jumpluff-briefing": [
      ["camp", "jumpluff", "My friend Jumpluff is trapped in Silent Chasm! We need help."],
      ["camp", "guide", "The chasm is deep. We must find a team that can help."],
      ["camp", "hero", "We can't leave them there. Let's help!"],
    ],
    "shiftry-departure": [
      ["camp", "shiftry", "My team will take this mission. My wind can lift your friend out."],
      ["camp", "jumpluff", "Thank you! Please be careful in the chasm."],
      ["camp", "shiftry", "We'll go ahead. If we don't return soon, come looking for us."],
    ],
    "jumpluff-return": [
      ["camp", "jumpluff", "Zapdos took Shiftry! You saved me, but he's still in danger."],
      ["camp", "guide", "Zapdos is headed to Mt. Thunder. We must reach its peak."],
      ["camp", "hero", "Let's get ready. We'll rescue Shiftry!"],
    ],
    "shiftry-return": [
      ["camp", "shiftry", "Thank you for rescuing me. I will never forget your help at Mt. Thunder."],
      ["camp", "guide", "We're glad you're safe! But the disasters are still happening."],
      ["camp", "alakazam", "These disasters do not seem random. I know someone who may be able to explain them."],
    ],
    "xatu-briefing": [
      ["camp", "alakazam", "Xatu lives in the Great Canyon. His gift lets him see the past and the future."],
      ["camp", "guide", "Perhaps he knows why these disasters happen and why my partner became a Pokémon."],
      ["camp", "hero", "Let's go to the Great Canyon. We must find Xatu."],
    ],
    "xatu-return": [
      ["square", "guide", "We're back from Great Canyon. Xatu says your human past is connected to the disasters."],
      ["square", "hero", "I need to know what happened before I woke up in this world."],
      ["square", "whiscash", "Come closer. There is an old legend that may interest you."],
    ],
    "ninetales-legend": [
      ["square", "whiscash", "They say a human touched one of Ninetales' tails and was cursed."],
      ["square", "whiscash", "Gardevoir protected her human partner, but he fled. Ninetales predicted a human would become a Pokémon."],
      ["square", "guide", "A legend isn't proof that my partner is that human."],
    ],
    "gengar-accusation": [
      ["square", "gengar", "Listen! That Pokémon was human. What if they're the one from the legend, causing all these disasters?"],
      ["square", "alakazam", "We do not know if that accusation is true. Leave and find Ninetales. Discover the truth."],
      ["square", "guide", "I won't abandon my partner. We'll leave together."],
    ],
    "fugitive-departure": [
      ["camp", "guide", "We'll depart before they pursue us. Our first route goes through Lapis Cave."],
      ["camp", "caterpie", "I believe in you! Please come back safely."],
      ["camp", "hero", "We'll find Ninetales and learn what happened. Let's go!"],
    ],
    "lapis-refuge": [
      ["refuge", "guide", "We crossed all fourteen floors of Lapis Cave. We can rest here, far from town."],
      ["refuge", "hero", "We cannot return until we discover the truth. Let's prepare for the next expedition."],
      ["refuge", "guide", "Mt. Blaze is ahead. We must cross it together."],
    ],
    "blaze-refuge": [
      ["volcano-refuge", "guide", "Moltres let us pass. The volcano is behind us."],
      ["volcano-refuge", "hero", "We promised to discover the cause of the disasters. We must find Ninetales."],
      ["volcano-refuge", "guide", "Frosty Forest is ahead. Let's rest and prepare for the expedition."],
    ],
    "frosty-refuge": [
      ["snow-refuge", "guide", "Articuno let us pass. But who is causing all these disasters?"],
      ["snow-refuge", "absol", "I've seen the disasters disrupt the balance of these lands. I don't believe you're responsible."],
      ["snow-refuge", "absol", "I'll accompany you in your search for the truth. Rest here: our next destination is Mt. Freeze."],
    ],
    resume: [
      ["camp", "narrator", "Morning returns to camp. New rescue requests await."],
      ["camp", "guide", "Our team is ready. Let's check our next assignment."],
    ],
  },
  "pt-BR": {
    dream: [
      ["dream", "narrator", "No meio da escuridão, uma voz distante parece chamar você."],
      ["dream", "hero", "Onde estou? Mal consigo lembrar quem eu era…"],
    ],
    awakening: [
      ["dream", "narrator", "Uma luz quente atravessa o sonho. Você ouve um rio correr."],
      ["river", "narrator", "O som fica mais claro. Alguém se aproxima entre as árvores."],
    ],
    arrival: [
      ["river", "hero", "Onde estou? Não conheço esta floresta…"],
      ["river", "hero", "Espere… por que meu corpo parece tão diferente?"],
    ],
    companion: [
      ["river", "guide", "Você acordou! Encontrei você deitado perto do rio."],
      ["river", "guide", "Parecia exausto. Consegue se levantar? Qual é seu nome?"],
    ],
    "companion-story": [
      ["forest", "hero", "Não sei como cheguei aqui. Só lembro de uma luz."],
      ["forest", "guide", "É estranho… Mas você não precisa procurar respostas sozinho."],
    ],
    butterfree: [
      ["forest", "butterfree", "Por favor, me ajudem! Meu pequeno Caterpie desapareceu!"],
      ["fissure", "butterfree", "Ele caiu numa fenda da Floresta Pequena. Pokémon selvagens me impediram de alcançá-lo."],
      ["forest", "guide", "Não podemos deixá-lo lá! Vamos encontrá-lo agora mesmo."],
    ],
    path: [
      ["trail", "guide", "A Floresta Pequena fica logo à frente. Fique perto de mim."],
      ["trail", "hero", "Não sei de onde vim, mas sei que quero ajudar!"],
    ],
    "rescue-celebration": [
      ["reunion", "caterpie", "Mamãe! Pensei que nunca encontraria a saída!"],
      ["reunion", "butterfree", "Caterpie! Obrigada por trazer meu filho de volta."],
      ["reunion", "guide", "Conseguimos juntos. Que tal formar uma equipe de resgate?"],
    ],
    "rescue-base-arrival": [
      ["camp", "guide", "Olha! Poderíamos fazer daqui nossa base e preparar os resgates."],
      ["camp", "hero", "Nosso primeiro lar… Parece o começo de uma grande aventura."],
      ["camp", "pelipper", "Correio para a nova equipe! Chegou um pedido urgente da Caverna Onda Trovoada."],
    ],
    "magnemite-briefing": [
      ["camp", "pelipper", "Mensagem urgente! Magnemite está preso na Caverna Onda Trovoada. Seu sinal está enfraquecendo."],
      ["camp", "guide", "Precisamos explorar os cinco andares da caverna e encontrá-lo antes de voltar."],
      ["camp", "hero", "Vamos preparar os suprimentos e resgatar Magnemite!"],
    ],
    "magnemite-return": [
      ["camp", "magnemite", "Bzzzt! Obrigado por me encontrar entre as descargas. Agora posso voltar em segurança."],
      ["camp", "guide", "Nossa segunda missão terminou! Cada resgate nos ensina a trabalhar melhor juntos."],
      ["camp", "hero", "Vamos voltar ao quadro. Estaremos prontos para o próximo aviso do Monte Aço."],
    ],
    "diglett-briefing": [
      ["camp", "dugtrio", "Preciso de ajuda! Skarmory levou meu filho Diglett ao topo do Monte Aço."],
      ["camp", "guide", "São nove andares. Precisamos enfrentar Skarmory para chegar até Diglett."],
      ["camp", "hero", "Não deixaremos ninguém para trás. Vamos nos preparar!"],
    ],
    "diglett-assist": [
      ["camp", "magnemite", "Bzzzt! Quando soubemos do Monte Aço, quisemos ajudar. Diglett está a salvo."],
      ["camp", "diglett", "Obrigado por me ajudarem a voltar! Tive medo de cair do topo."],
      ["camp", "guide", "Podemos contar com nossos amigos. Vamos levar Diglett de volta ao pai."],
    ],
    "diglett-return": [
      ["camp", "dugtrio", "Meu filho! Obrigado, equipe de resgate, por trazê-lo em segurança."],
      ["camp", "diglett", "Papai! Quero ser tão corajoso quanto eles."],
      ["camp", "hero", "Mais uma missão concluída. Vamos acompanhar os novos pedidos no quadro."],
    ],
    "metapod-briefing": [
      ["camp", "caterpie", "Socorro! Meu amigo Metapod não voltou da Floresta Sinistra. Podem encontrá-lo?"],
      ["camp", "guide", "A floresta tem treze andares. Vamos procurá-lo agora mesmo."],
      ["camp", "hero", "Não se preocupe, Caterpie. Faremos tudo para trazê-lo de volta."],
    ],
    "meanies-rivalry": [
      ["camp", "gengar", "He, he, he. Outro resgate? A Equipe Meanies chegará antes de vocês."],
      ["camp", "ekans", "Sssim! A recompensa será nossa."],
      ["camp", "medicham", "Mostrem que são uma equipe de verdade. Até a floresta."],
    ],
    "metapod-return": [
      ["camp", "metapod", "Obrigado por me encontrarem! Achei que nunca sairia da floresta."],
      ["camp", "caterpie", "Metapod! Você está a salvo! Obrigado por ajudarem meu amigo."],
      ["camp", "guide", "O resgate terminou. Vamos ver o quadro e preparar a próxima missão."],
    ],
    "jumpluff-briefing": [
      ["camp", "jumpluff", "Meu amigo Jumpluff está preso no Abismo Silencioso! Precisamos de ajuda."],
      ["camp", "guide", "O abismo é profundo. Precisamos encontrar uma equipe que possa ajudar."],
      ["camp", "hero", "Não podemos deixá-lo lá. Vamos ajudar!"],
    ],
    "shiftry-departure": [
      ["camp", "shiftry", "Minha equipe cuidará desta missão. Meu vento pode tirar seu amigo de lá."],
      ["camp", "jumpluff", "Muito obrigado! Por favor, tomem cuidado no abismo."],
      ["camp", "shiftry", "Vamos na frente. Se demorarmos a voltar, venham nos procurar."],
    ],
    "jumpluff-return": [
      ["camp", "jumpluff", "Zapdos levou Shiftry! Vocês me salvaram, mas ele ainda está em perigo."],
      ["camp", "guide", "Zapdos está indo para o Monte Trovão. Precisamos chegar ao topo."],
      ["camp", "hero", "Vamos nos preparar. Resgataremos Shiftry!"],
    ],
    "shiftry-return": [
      ["camp", "shiftry", "Obrigado por me resgatarem. Nunca esquecerei a ajuda de vocês no Monte Trovão."],
      ["camp", "guide", "Que bom que está a salvo! Mas as catástrofes continuam acontecendo."],
      ["camp", "alakazam", "Esses desastres não parecem aleatórios. Conheço alguém que talvez possa explicá-los."],
    ],
    "xatu-briefing": [
      ["camp", "alakazam", "Xatu vive no Grande Cânion. Seu dom permite contemplar o passado e o futuro."],
      ["camp", "guide", "Talvez ele saiba por que essas catástrofes acontecem e por que meu parceiro virou um Pokémon."],
      ["camp", "hero", "Vamos ao Grande Cânion. Precisamos encontrar Xatu."],
    ],
    "xatu-return": [
      ["square", "guide", "Voltamos do Grande Cânion. Xatu diz que seu passado humano está ligado às catástrofes."],
      ["square", "hero", "Preciso saber o que aconteceu antes de acordar neste mundo."],
      ["square", "whiscash", "Aproximem-se. Há uma lenda antiga que pode interessar a vocês."],
    ],
    "ninetales-legend": [
      ["square", "whiscash", "Dizem que um humano tocou uma das caudas de Ninetales e recebeu uma maldição."],
      ["square", "whiscash", "Gardevoir protegeu seu parceiro humano, mas ele fugiu. Ninetales previu que um humano viraria Pokémon."],
      ["square", "guide", "Uma lenda não prova que meu parceiro seja esse humano."],
    ],
    "gengar-accusation": [
      ["square", "gengar", "Escutem! Esse Pokémon era humano. E se for o da lenda, causando todos esses desastres?"],
      ["square", "alakazam", "Não sabemos se essa acusação é verdadeira. Partam e procurem Ninetales. Descubram a verdade."],
      ["square", "guide", "Não vou abandonar meu parceiro. Vamos partir juntos."],
    ],
    "fugitive-departure": [
      ["camp", "guide", "Partiremos antes que nos persigam. Nossa primeira rota passa pela Caverna Lápis-Lazúli."],
      ["camp", "caterpie", "Acredito em vocês! Por favor, voltem em segurança."],
      ["camp", "hero", "Encontraremos Ninetales e descobriremos o que aconteceu. Vamos!"],
    ],
    "lapis-refuge": [
      ["refuge", "guide", "Atravessamos os quatorze andares da caverna. Podemos descansar aqui, longe da vila."],
      ["refuge", "hero", "Não podemos voltar até descobrir a verdade. Vamos preparar a próxima expedição."],
      ["refuge", "guide", "O Monte Ígneo está adiante. Precisamos atravessá-lo juntos."],
    ],
    "blaze-refuge": [
      ["volcano-refuge", "guide", "Moltres nos deixou passar. O vulcão ficou para trás."],
      ["volcano-refuge", "hero", "Prometemos descobrir a causa dos desastres. Precisamos encontrar Ninetales."],
      ["volcano-refuge", "guide", "A Floresta Gelada está adiante. Vamos descansar e preparar a expedição."],
    ],
    "frosty-refuge": [
      ["snow-refuge", "guide", "Articuno nos deixou passar. Mas quem está causando todos esses desastres?"],
      ["snow-refuge", "absol", "Vi os desastres perturbarem o equilíbrio destas terras. Não acredito que vocês sejam os culpados."],
      ["snow-refuge", "absol", "Vou acompanhá-los na busca pela verdade. Descansem: nosso próximo destino é o Monte Gelo."],
    ],
    resume: [
      ["camp", "narrator", "O dia amanhece no acampamento. Novos pedidos de resgate aguardam."],
      ["camp", "guide", "Nossa equipe está pronta. Vamos consultar o próximo pedido."],
    ],
  },
};

export function introCinematicShots(beat: IntroCinematicBeat, locale: DungeonTownLocale,
  heroName: string, guideName: string): readonly IntroCinematicShot[] {
  const content = DIALOGUE[locale][beat];
  return content.map(([place, speaker, line], take) => ({
    place, speaker, take,
    line: line.replaceAll("{hero}", heroName).replaceAll("{guide}", guideName),
  }));
}
