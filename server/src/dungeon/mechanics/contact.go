package mechanics

// Contact flags from pret/pmd-red@69fd3c11 dungeon_damage.c and
// dungeon_config.c. The reducer applies them after the current move.
const (
 ContactParalysis = 1 << iota
 ContactPoison
 ContactSleep
 ContactBurn
)

func RoughSkinDamage(id,damage int,eligible bool) int {
 if !eligible||damage<=0||!HasRoughSkin(id){return 0}
 return damage/2
}

func ContactFlags(id int,eligible,physical bool,staticRoll,poisonRoll,sporeRoll,sporeKind,flameRoll int) int {
 if !eligible{return 0}
 succeeds:=func(n int)bool{return n>=0&&n<12}
 flags:=0
 if physical&&HasStatic(id)&&succeeds(staticRoll){flags|=ContactParalysis}
 if HasPoisonPoint(id)&&succeeds(poisonRoll){flags|=ContactPoison}
 if physical&&HasEffectSpore(id)&&succeeds(sporeRoll){
  switch sporeKind{case 0:flags|=ContactPoison;case 1:flags|=ContactParalysis;case 2:flags|=ContactSleep}
 }
 if HasFlameBody(id)&&succeeds(flameRoll){flags|=ContactBurn}
 return flags
}

 // ContactEligible is shared by basic strikes and techniques. A defeated,
 // sleeping, frozen or charging defender cannot retaliate.
 func ContactEligible(damage, defenderHP, dx, dy int, sleeping, frozen, charging bool) bool {
  return damage > 0 && defenderHP > 0 && !sleeping && !frozen && !charging &&
   dx >= -1 && dx <= 1 && dy >= -1 && dy <= 1 && (dx != 0 || dy != 0)
 }

 const ContactCharm = 1 << 4

 // ContactReactionFlags computes all supported contact reactions in one place.
 func ContactReactionFlags(id int, eligible, physical bool, staticRoll, poisonRoll, sporeRoll, sporeKind, flameRoll, charmRoll int) int {
  flags := ContactFlags(id, eligible, physical, staticRoll, poisonRoll, sporeRoll, sporeKind, flameRoll)
  if eligible && CuteCharmTriggers(id, physical, charmRoll) {
   flags |= ContactCharm
  }
  return flags
 }
