package mechanics

// TrappingContact implements the original 12% reactive Arena Trap, Shadow Tag and
// Magnet Pull checks. Caller supplies eligible adjacent contact.
// Source: pret/pmd-red@69fd3c11 dungeon_damage.c, dungeon_config.c.
func TrappingContact(defender, attacker int, types []string, arenaRoll, magnetRoll, shadowRoll int) bool {
 flying, steel := false, false
 for _, typ := range types {
  flying = flying || typ == "TYPE_FLYING"
  steel = steel || typ == "TYPE_STEEL"
 }
 switch defender {
 case 50, 51, 353:
  return !flying && !BlocksGroundDamage(attacker,"TYPE_GROUND") && arenaRoll >= 0 && arenaRoll < 12
 case 227, 388:
  return shadowRoll >= 0 && shadowRoll < 12
 case 81, 82, 324:
  return steel && magnetRoll >= 0 && magnetRoll < 12
 }
 return false
}
