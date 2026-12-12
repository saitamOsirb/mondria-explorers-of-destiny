/** Shared Battle Arena skill schema consumed by its engine and catalogue. */
export type SkillKind = "projectile" | "melee" | "area" | "dash" | "guard" | "teleport" | "sketch";
export type CreatureId = string;
export type SkillId = "spark" | "quick" | "wave" | "volt" | "ember" | "claw" | "flame" | "flare" | "tackle" | "pound" | "watergun" | "vinewhip" | "gust" | "peck" | "razorleaf" | "bubble" | "thunderbolt" | "flamethrower" | "acid" | "confusion" | "bite" | "headbutt" | "swift" | "waterpulse" | "seedbomb" | "rockthrow" | "psybeam" | "iceshard" | "slam" | "poisonsting" | "twister" | "shadowball" | "karatechop" | "hornattack" | "xscissor" | "bodyslam" | "slash" | "bubblebeam" | "airslash" | "mudbomb" | "psychicmove" | "wingattack" | "crunch" | "discharge" | "absorb" | "megadrain" | "gigadrain" | "leechlife" | "aquatail" | "hydropump" | "earthquake" | "poisonjab" | "rockslide" | "dragonbreath" | "sludgebomb" | "flameburst" | "metalclaw" | "drillpeck" | "moonblast" | "signalbeam" | "icebeam" | "dragonclaw" | "harden" | "teleport" | "psywave" | "cut" | "megapunch" | "megakick" | "magicalleaf" | "powergem" | "dragonpulse" | "aerialace" | "waterfall" | "counter" | "mirrorcoat" | "sketch" | "growl" | "constrict" | "tailwhip" | "leer" | "astonish" | "aurorabeam" | "brickbreak" | "darkpulse" | "energyball" | "fireblast" | "icepunch" | "irontail" | "shadowclaw" | "nightslash" | "bugbite" | "aquajet" | "shadowpunch" | "vacuumwave" | "zenheadbutt" | "aircutter" | "extrasensory" | "flashcannon" | "lick" | "steelwing" | "hypervoice" | "ominouswind" | "powdersnow" | "smog" | "stomp" | "strength" | "vicegrip" | "shadowsneak" | "leafblade" | "psychocut" | "heatwave" | "lavaplume" | "shockwave" | "sludge" | "mirrorshot" | "mistball" | "lusterpurge" | "octazooka" | "bugbuzz" | "earthpower" | "icywind" | "needlearm" | "poisontail" | "rocksmash" | "thief" | "wakeupslap" | "brine" | "crabhammer" | "crosspoison" | "thunderpunch" | "ancientpower" | "assurance" | "covet" | "hyperfang" | "magnetbomb" | "meteormash" | "mudslap" | "payday" | "pluck" | "blazekick" | "bulletpunch" | "crosschop" | "dragonrush" | "firepunch" | "machpunch" | "rockclimb" | "skyuppercut" | "rollingkick" | "dizzypunch" | "facade" | "faintattack" | "feint" | "forcepalm" | "ironhead" | "pursuit" | "secretpower" | "boneclub" | "crushclaw" | "eggbomb" | "firefang" | "icefang" | "thunderfang" | "focusblast" | "powerwhip" | "gunkshot" | "mudshot" | "muddywater" | "triattack" | "spacialrend" | "blizzard" | "flamewheel" | "rocktomb" | "silverwind" | "surf" | "thunder" | "hammerarm" | "sacredfire" | "furycutter" | "poisonfang" | "chargebeam" | "attackorder" | "aurasphere" | "closecombat" | "drainpunch" | "dynamicpunch" | "leafstorm" | "overheat" | "psychoboost" | "petaldance" | "whirlpool" | "bravebird" | "flareblitz" | "volttackle" | "doubleedge" | "takedown" | "bulletseed" | "stoneedge" | "megahorn" | "aeroblast" | "chatter" | "extremespeed" | "fakeout" | "knockoff" | "payback" | "rapidspin" | "razorwind" | "revenge" | "seedflare" | "snore" | "spark" | "suckerpunch" | "uturn" | "uproar" | "vitalthrow" | "weatherball" | "zapcannon" | "smellingsalt" | "submission" | "sparkattack" | "acidarmor" | "barrier" | "defensecurl" | "irondefense" | "withdraw" | "howl" | "meditate" | "sharpen" | "swordsdance" | "bulkup" | "charm" | "featherdance" | "screech" | "tickle" | "recover" | "milkdrink" | "softboiled" | "slackoff" | "healorder" | "roost" | "moonlight" | "morningsun" | "synthesis" | "amnesia" | "calmmind" | "nastyplot" | "tailglow" | "cosmicpower" | "defendorder" | "agility" | "rockpolish" | "dragondance" | "scaryface" | "cottonspore" | "stringshot" | "faketears" | "metalsound" | "armthrust" | "barrage" | "bonerush" | "bonemerang" | "cometpunch" | "doublehit" | "doublekick" | "doubleslap" | "furyattack" | "furyswipes" | "iciclespear" | "pinmissile" | "rockblast" | "spikecannon" | "twineedle" | "haze" | "healbell" | "aromatherapy" | "refresh" | "mist" | "safeguard" | "protect" | "detect" | "endure" | "rest" | "poisongas" | "poisonpowder" | "toxic" | "willowisp" | "hypnosis" | "sleeppowder" | "spore" | "sing" | "grasswhistle" | "lovelykiss" | "darkvoid" | "stunspore" | "glare" | "splash" | "seismictoss" | "nightshade" | "sonicboom" | "dragonrage" | "aquaring" | "ingrain" | "leechseed" | "reflect" | "lightscreen" | "healblock" | "bellydrum" | "psychup" | "painsplit" | "growth" | "acupressure" | "raindance" | "sunnyday" | "sandstorm" | "hail";
export interface Skill {
  id: SkillId; name: string; kind: SkillKind; power: number; cooldown: number;
  pp: number; range: number; radius: number; speed?: number; color: string;
  /** Authoritative maximum for a partially depleted equipped move; omitted when equal to pp. */
  maxPp?: number;
  status?: "burn" | "slow" | "stun";
  /** Fraction of HP actually removed that is restored to the attacker (not pre-shield power). */
  drain?: number;
  /** Original attacking category; Harden modifies physical hits only. */
  damageClass?: "physical" | "special";
  /** Non-damaging guard: number of original Defense stat stages raised per cast. */
  defenseStages?: number;
  attackStages?: number;
  targetAttackStages?: number;
  targetDefenseStages?: number;
  /** Fraction of source max HP restored by a real non-damaging support cast. */
  healFraction?: number;
  /** A fixed two-hit attack or the canonical 2–5-hit distribution, sampled by the match. */
  multiHit?: 2 | "2-5";
  specialAttackStages?: number;
  specialDefenseStages?: number;
  speedStages?: number;
  targetSpecialAttackStages?: number;
  targetSpecialDefenseStages?: number;
  targetSpeedStages?: number;
  /** Target Attack stage debuff for an authenticated, in-range Status cast. */
  fixedDamage?: "psywave" | "level" | "twenty" | "forty";
  /** Armed source move category; reflects only matching real HP loss. */
  reflectClass?: "physical" | "special";
  moveType?: string;
  /** Accuracy belongs to source move metadata; target conditions resolve it on the server. */
  accuracy?: number;
  targetCondition?: "poison" | "toxic" | "sleep" | "burn" | "paralysis";
  cureSelf?: boolean;
  resetStatStages?: boolean;
  safeguardSeconds?: number;
  mistSeconds?: number;
  protectSeconds?: number;
  endureSeconds?: number;
  selfSleepSeconds?: number;
  noOp?: boolean;
  regenSeconds?: number; seedSeconds?: number;
  barrierClass?: "physical" | "special"; barrierSeconds?: number;
  healBlockSeconds?: number;
  bellyDrum?: boolean; copyStages?: boolean; painSplit?: boolean; acupressure?: boolean;
  weather?: "sun" | "rain" | "sand" | "hail"; weatherSeconds?: number;
}
